/**
 * Factory memory bookkeeping: lesson inbox, lesson ids, usage and repeat counters.
 *
 *   pnpm lessons add --type proposal|owner|escape --role <role> --game <slug> [--from <who>] "text"
 *   pnpm lessons used <id...> --game <slug> --agent <name>
 *   pnpm lessons repeat <id> --game <slug> [--from <who>] "what happened"
 *   pnpm lessons ids                 assign ids to lessons that have none
 *   pnpm lessons status [--brief]    what waits for a retro
 *
 * Files live in docs/lessons/: inbox.md (unprocessed entries, emptied by a retro)
 * and usage.tsv (append-only log of lessons used and lessons that failed to prevent a repeat).
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const repo = resolve(import.meta.dirname, '../..');
const dir = join(repo, 'docs/lessons');
const inboxPath = join(dir, 'inbox.md');
const usagePath = join(dir, 'usage.tsv');
const retroLogPath = join(dir, 'retro-log.md');

const NOT_ROLE_FILES = new Set(['README.md', 'retro-log.md', 'inbox.md']);
const ENTRY_TYPES = ['proposal', 'owner', 'escape', 'repeat'] as const;
type EntryType = (typeof ENTRY_TYPES)[number];
const MAX_ROLE_FILE_LINES = 80;
const ID_AT_BULLET = /^- `([a-z]+)-(\d+)` /;

interface InboxEntry {
  date: string;
  type: EntryType;
  role: string;
  game: string;
  from: string;
  text: string;
}

interface UsageRow {
  date: string;
  kind: 'used' | 'repeat';
  id: string;
  game: string;
  who: string;
  note: string;
}

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

function today(): string {
  return new Date().toLocaleDateString('sv-SE');
}

function roles(): string[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md') && !NOT_ROLE_FILES.has(f))
    .map((f) => f.slice(0, -3))
    .sort();
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/\|/g, '/').trim();
}

function readInbox(): InboxEntry[] {
  if (!existsSync(inboxPath)) return [];
  const entries: InboxEntry[] = [];
  for (const line of readFileSync(inboxPath, 'utf8').split('\n')) {
    const m = /^- (\d{4}-\d{2}-\d{2}) \| (\w+) \| ([\w-]+) \| ([\w-]+) \| ([^|]+) \| (.+)$/.exec(line);
    if (!m) continue;
    const type = m[2] as EntryType;
    if (!ENTRY_TYPES.includes(type)) continue;
    entries.push({ date: m[1]!, type, role: m[3]!, game: m[4]!, from: m[5]!.trim(), text: m[6]! });
  }
  return entries;
}

function appendInbox(entry: InboxEntry): void {
  if (!existsSync(inboxPath)) fail(`Missing ${inboxPath}`);
  const current = readFileSync(inboxPath, 'utf8');
  const line = `- ${entry.date} | ${entry.type} | ${entry.role} | ${entry.game} | ${entry.from} | ${entry.text}\n`;
  appendFileSync(inboxPath, (current.endsWith('\n') ? '' : '\n') + line);
}

function readUsage(): UsageRow[] {
  if (!existsSync(usagePath)) return [];
  const rows: UsageRow[] = [];
  for (const line of readFileSync(usagePath, 'utf8').split('\n').slice(1)) {
    const [date, kind, id, game, who, note] = line.split('\t');
    if (!date || !id || (kind !== 'used' && kind !== 'repeat')) continue;
    rows.push({ date, kind, id, game: game ?? '', who: who ?? '', note: note ?? '' });
  }
  return rows;
}

function appendUsage(row: UsageRow): void {
  if (!existsSync(usagePath)) writeFileSync(usagePath, 'date\tkind\tid\tgame\twho\tnote\n');
  appendFileSync(usagePath, [row.date, row.kind, row.id, row.game, row.who, oneLine(row.note)].join('\t') + '\n');
}

/** Every lesson bullet with an id, across all role files. */
function lessonIds(): Map<string, { role: string; text: string }> {
  const ids = new Map<string, { role: string; text: string }>();
  for (const role of roles()) {
    for (const line of readFileSync(join(dir, `${role}.md`), 'utf8').split('\n')) {
      const m = ID_AT_BULLET.exec(line);
      if (m) ids.set(`${m[1]}-${m[2]}`, { role, text: line.slice(m[0].length) });
    }
  }
  return ids;
}

function requireKnownIds(ids: string[]): void {
  const known = lessonIds();
  const unknown = ids.filter((id) => !known.has(id));
  if (unknown.length) fail(`Unknown lesson id: ${unknown.join(', ')}. Ids are the \`role-NN\` marks in docs/lessons/*.md.`);
}

function cmdAdd(args: string[]): void {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { type: { type: 'string' }, role: { type: 'string' }, game: { type: 'string' }, from: { type: 'string' } },
  });
  const type = values.type as EntryType | undefined;
  const text = oneLine(positionals.join(' '));
  if (!type || !['proposal', 'owner', 'escape'].includes(type)) fail('--type must be proposal, owner or escape');
  if (!values.role || !roles().includes(values.role)) fail(`--role must be one of: ${roles().join(', ')}`);
  if (!values.game) fail('--game is required (a game slug, or "all")');
  if (text.length < 20) fail('Entry text is too short to be useful: say what happened, why, and what to do next time.');
  appendInbox({ date: today(), type, role: values.role, game: values.game, from: values.from ?? 'main', text });
  console.log(`Inbox: ${type} for ${values.role} recorded.`);
}

function cmdUsed(args: string[]): void {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { game: { type: 'string' }, agent: { type: 'string' } },
  });
  if (!positionals.length) fail('Usage: pnpm lessons used <id...> --game <slug> --agent <name>');
  if (!values.game || !values.agent) fail('--game and --agent are required');
  requireKnownIds(positionals);
  for (const id of positionals) appendUsage({ date: today(), kind: 'used', id, game: values.game, who: values.agent, note: '' });
  console.log(`Usage: ${positionals.length} lesson(s) recorded.`);
}

function cmdRepeat(args: string[]): void {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { game: { type: 'string' }, from: { type: 'string' } },
  });
  const [id, ...rest] = positionals;
  const text = oneLine(rest.join(' '));
  if (!id || !values.game || text.length < 20) fail('Usage: pnpm lessons repeat <id> --game <slug> [--from <who>] "what happened"');
  requireKnownIds([id]);
  const from = values.from ?? 'main';
  appendUsage({ date: today(), kind: 'repeat', id, game: values.game, who: from, note: text });
  appendInbox({ date: today(), type: 'repeat', role: lessonIds().get(id)!.role, game: values.game, from, text: `\`${id}\` ${text}` });
  console.log(`Repeat of ${id} recorded. A lesson that repeats is too weak as text: the next retro must automate or move it.`);
}

function cmdIds(): void {
  const usedNumbers = new Map<string, number>();
  const bump = (prefix: string, n: number) => usedNumbers.set(prefix, Math.max(usedNumbers.get(prefix) ?? 0, n));
  for (const row of readUsage()) {
    const m = /^([a-z]+)-(\d+)$/.exec(row.id);
    if (m) bump(m[1]!, Number(m[2]));
  }
  let assigned = 0;
  for (const role of roles()) {
    const path = join(dir, `${role}.md`);
    const lines = readFileSync(path, 'utf8').split('\n');
    for (const line of lines) {
      const m = ID_AT_BULLET.exec(line);
      if (m) bump(m[1]!, Number(m[2]));
    }
    let changed = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      if (!line.startsWith('- ') || ID_AT_BULLET.test(line)) continue;
      const n = (usedNumbers.get(role) ?? 0) + 1;
      usedNumbers.set(role, n);
      lines[i] = `- \`${role}-${String(n).padStart(2, '0')}\` ${line.slice(2)}`;
      changed = true;
      assigned++;
    }
    if (changed) writeFileSync(path, lines.join('\n'));
  }
  console.log(assigned ? `Assigned ${assigned} new lesson id(s).` : 'Every lesson already has an id.');
}

function lastRetro(): { date: string; commit: string; commitsSince: number | null } | null {
  if (!existsSync(retroLogPath)) return null;
  const rows = readFileSync(retroLogPath, 'utf8')
    .split('\n')
    .filter((l) => /^\| \d{4}-\d{2}-\d{2} /.test(l));
  const last = rows.at(-1);
  if (!last) return null;
  const cells = last.split('|').map((c) => c.trim());
  const date = cells[1] ?? '';
  const commit = (cells[4] ?? '').replace(/`/g, '');
  let commitsSince: number | null = null;
  try {
    commitsSince = Number(execFileSync('git', ['rev-list', '--count', `${commit}..HEAD`], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim());
  } catch {
    // The commit may be gone after a history rewrite; the date is still useful.
  }
  return { date, commit, commitsSince };
}

/** Backticked repo paths in role files that no longer exist. */
function deadReferences(): string[] {
  const dead: string[] = [];
  for (const role of roles()) {
    const text = readFileSync(join(dir, `${role}.md`), 'utf8');
    for (const m of text.matchAll(/`([^`\n]+)`/g)) {
      for (const token of m[1]!.split(/\s+/)) {
        const path = token.replace(/[.,;:)]+$/, '');
        if (!/^(games|packages|tools|docs|lab|templates|\.claude)\//.test(path)) continue;
        if (/[<>*{}$]/.test(path)) continue;
        if (!existsSync(join(repo, path))) dead.push(`${role}.md: ${path}`);
      }
    }
  }
  return [...new Set(dead)];
}

function countByType(entries: InboxEntry[]): string {
  return ENTRY_TYPES.map((t) => [t, entries.filter((e) => e.type === t).length] as const)
    .filter(([, n]) => n > 0)
    .map(([t, n]) => `${n} ${t}`)
    .join(', ');
}

function cmdStatus(args: string[]): void {
  const brief = args.includes('--brief');
  const inbox = readInbox();
  const retro = lastRetro();

  if (brief) {
    // Printed at session start: stay silent when nothing waits.
    if (!inbox.length) return;
    const since = retro ? ` Last retro: ${retro.date}.` : '';
    console.log(`Lessons inbox (docs/lessons/inbox.md): ${inbox.length} unprocessed (${countByType(inbox)}).${since}`);
    if (inbox.some((e) => e.type === 'escape' || e.type === 'repeat')) {
      console.log('Escapes and repeats mean a quality gate failed: propose a retro (/retro) to the owner before starting new work on that game.');
    }
    return;
  }

  console.log(`Inbox: ${inbox.length ? `${inbox.length} unprocessed (${countByType(inbox)})` : 'empty'}`);
  for (const e of inbox) console.log(`  ${e.date} ${e.type.padEnd(8)} ${e.role.padEnd(9)} ${e.game.padEnd(12)} ${e.text}`);

  if (retro) {
    const commits = retro.commitsSince === null ? '' : `, ${retro.commitsSince} commit(s) since`;
    console.log(`\nLast retro: ${retro.date} at ${retro.commit}${commits}`);
  } else {
    console.log('\nLast retro: none');
  }

  const ids = lessonIds();
  const usage = readUsage();
  const used = new Map<string, number>();
  const repeats = new Map<string, number>();
  for (const row of usage) {
    const target = row.kind === 'used' ? used : repeats;
    target.set(row.id, (target.get(row.id) ?? 0) + 1);
  }

  console.log(`\nLessons: ${ids.size} with ids`);
  let missing = 0;
  for (const role of roles()) {
    const lines = readFileSync(join(dir, `${role}.md`), 'utf8').split('\n');
    missing += lines.filter((l) => l.startsWith('- ') && !ID_AT_BULLET.test(l)).length;
    if (lines.length > MAX_ROLE_FILE_LINES) console.log(`  ${role}.md has ${lines.length} lines (limit ${MAX_ROLE_FILE_LINES}): shorten it at the next retro`);
  }
  if (missing) console.log(`  ${missing} lesson(s) without an id: run "pnpm lessons ids"`);

  if (repeats.size) {
    console.log('\nRepeated despite a lesson (automate, or move into a skill or agent definition):');
    for (const [id, n] of [...repeats].sort((a, b) => b[1] - a[1])) console.log(`  ${id} x${n}  ${ids.get(id)?.text.slice(0, 90) ?? '(lesson removed)'}`);
  }

  if (usage.length) {
    const top = [...used].sort((a, b) => b[1] - a[1]).slice(0, 10);
    console.log('\nMost used lessons:');
    for (const [id, n] of top) console.log(`  ${id} x${n}`);
    const never = [...ids.keys()].filter((id) => !used.has(id) && !repeats.has(id));
    // The full list is only readable once most lessons have been cited at least once.
    const list = never.length && never.length <= 40 ? ` (${never.join(' ')})` : '';
    console.log(`\nNever cited: ${never.length} of ${ids.size}${list}`);
  } else {
    console.log('\nNo usage recorded yet.');
  }

  const dead = deadReferences();
  if (dead.length) {
    console.log('\nReferences to files that no longer exist:');
    for (const d of dead) console.log(`  ${d}`);
  }
}

const [command, ...rest] = process.argv.slice(2);
switch (command) {
  case 'add':
    cmdAdd(rest);
    break;
  case 'used':
    cmdUsed(rest);
    break;
  case 'repeat':
    cmdRepeat(rest);
    break;
  case 'ids':
    cmdIds();
    break;
  case 'status':
    cmdStatus(rest);
    break;
  default:
    fail('Usage: pnpm lessons <add|used|repeat|ids|status> (see the header of tools/lessons/lessons.ts)');
}
