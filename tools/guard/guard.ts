/**
 * Project rules that a machine can check. Part of `pnpm check`.
 *
 *   pnpm guard            fail on any violation that is not in the baseline
 *   pnpm guard --update   rewrite the baseline to the current state
 *   pnpm guard --all      list every violation, including baselined ones
 *
 * A lesson or CLAUDE.md rule that keeps being broken belongs here as a rule, not only as text.
 * Violations that existed when a rule was added sit in baseline.json and may only go down.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const repo = resolve(import.meta.dirname, '../..');
const baselinePath = join(import.meta.dirname, 'baseline.json');

interface Rule {
  id: string;
  /** Where the rule comes from: a CLAUDE.md rule or a lesson id. */
  source: string;
  fix: string;
  applies: (file: string) => boolean;
  /** Line rule: return true for a violating line. Comment lines are skipped unless `comments` is set. */
  line?: (line: string) => boolean;
  comments?: boolean;
  /** File rule: return true when the whole file violates. */
  file?: (text: string, file: string) => boolean;
}

const inGame = (f: string) => /^(games\/[^/]+|templates\/game)\/src\//.test(f);
const inPackage = (f: string) => /^packages\/[^/]+\/src\//.test(f);
const POLISH = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
/** Counted amounts written out in on-screen text, Polish and English. "One" is left out: it is mostly not a count. */
const NUMBER_WORDS =
  /(?<!\p{L})(dw(a|ie|óch|oma|om)|trz(y|ech|ema)|czter(y|ech|ema)|pię(ć|ciu)|sześ(ć|ciu)|siedem|siedmiu|osiem|ośmiu|dziewię(ć|ciu)|dziesię(ć|ciu)|\p{L}*naście|\p{L}*dzieści|two|three|four|five|six|seven|eight|nine|twelve|twenty)(?!\p{L})/iu;
/** The static parts of the string literals on a line; `${…}` in a template comes from logic and is dropped. */
const literals = (line: string): string[] =>
  [...line.matchAll(/'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"|`((?:\\.|[^`\\])*)`/g)].map((m) =>
    (m[1] ?? m[2] ?? m[3] ?? '').replace(/\$\{[^}]*\}/g, '').replace(/\\(u[\da-fA-F]{4}|x[\da-fA-F]{2}|.)/g, ' '),
  );

const rules: Rule[] = [
  {
    id: 'math-random',
    source: 'CLAUDE.md rule 5',
    fix: 'use game.rng so playtests stay repeatable',
    applies: inGame,
    line: (l) => /\bMath\.random\b/.test(l),
  },
  {
    id: 'raw-timer-in-scene',
    source: 'CLAUDE.md rule 4',
    fix: 'use this.tweens / this.timers so pause, slow motion and scene cleanup work',
    applies: (f) => inGame(f) && f.includes('/src/scenes/'),
    line: (l) => /\b(setTimeout|setInterval)\s*\(/.test(l),
  },
  {
    id: 'texture-from',
    source: 'CLAUDE.md, verification loop (transparent textures on iPhone)',
    fix: 'use pixelsToTexture or svgTexture instead of Texture.from',
    applies: inGame,
    // An ImageBitmap source is the safe path; only canvases and other sources are suspect.
    line: (l) => /\bTexture\.from\s*\(/.test(l) && !/createImageBitmap/.test(l),
  },
  {
    id: 'capacitor-in-game',
    source: 'CLAUDE.md rule 7',
    fix: 'go through SaveStore, haptics and the other @appslab/core wrappers',
    applies: inGame,
    line: (l) => /from\s+['"]@capacitor/.test(l),
  },
  {
    id: 'scene-mark-ready',
    source: 'CLAUDE.md rule 6',
    fix: 'call this.game.markReady() when the scene can be captured',
    applies: (f) => inGame(f),
    file: (text) => /\bextends Scene\b/.test(text) && !text.includes('markReady'),
  },
  {
    id: 'polish-in-code',
    source: 'CLAUDE.md, language',
    fix: 'identifiers, data values and comments in English; on-screen text in locales/',
    // Glut is the documented exception until it leaves store review.
    applies: (f) => inGame(f) && !f.startsWith('games/glut/') && !f.includes('/locales/'),
    line: (l) => POLISH.test(l),
    comments: true,
  },
  {
    id: 'share-photos-key',
    source: 'retro 2026-12-01 (Na Literę): the share sheet offers "Save Image" and iOS kills the app without the key',
    fix: 'add NSPhotoLibraryAddUsageDescription to ios/App/App/Info.plist of this game',
    applies: inGame,
    file: (text, file) => {
      if (!/from\s+['"]@appslab\/core\/share['"]|navigator\.share\(/.test(text)) return false;
      const plist = join(repo, file.split('/src/')[0]!, 'ios/App/App/Info.plist');
      return existsSync(plist) && !readFileSync(plist, 'utf8').includes('NSPhotoLibraryAddUsageDescription');
    },
  },
  {
    id: 'game-min-height',
    source: 'lesson code-05 (owner-25 repeated three times: screens cut on an iPad 720x960)',
    fix: "a portrait game passes minHeight (e.g. 1280) to new Game({...}); a landscape one passes designHeight",
    applies: (f) => inGame(f) && f.endsWith('/src/main.ts'),
    file: (text) => /new Game\(/.test(text) && !/minHeight|designHeight/.test(text),
  },
  {
    id: 'native-view-controller',
    source: 'lesson code-04 (repeated 2026-12-02: GameServices moved from Glut was set only in Main.storyboard, never registered)',
    fix: 'SceneDelegate.swift sets window?.rootViewController = <YourController>() (the storyboard alone is not used)',
    applies: (f) => inGame(f) && f.endsWith('/src/main.ts'),
    file: (_text, file) => {
      const dir = join(repo, file.split('/src/')[0]!, 'ios/App/App');
      if (!existsSync(dir)) return false;
      const swift = readdirSync(dir).filter((n) => n.endsWith('.swift')).map((n) => readFileSync(join(dir, n), 'utf8')).join('\n');
      const own = [...swift.matchAll(/class\s+(\w+)\s*:\s*CAPBridgeViewController\b/g)].map((m) => m[1]!);
      if (!own.length) return false;
      const scene = join(dir, 'SceneDelegate.swift');
      if (!existsSync(scene)) return false;
      const text = readFileSync(scene, 'utf8');
      return !own.some((c) => new RegExp(`rootViewController\\s*=\\s*${c}\\s*\\(`).test(text));
    },
  },
  {
    id: 'android-back',
    source: 'retro 2026-12-04 (Kotek lost 18 s of play; tried in the emulator: "back" destroys every game without its own handling)',
    fix: 'handle "back" in MainActivity.java with OnBackPressedCallback, see games/kitten/android',
    applies: (f) => /^games\/[^/]+\/src\/main\.ts$/.test(f),
    file: (_text, file) => {
      const java = join(repo, file.split('/src/')[0]!, 'android/app/src/main/java');
      if (!existsSync(java)) return false;
      const activity = readdirSync(java, { recursive: true, encoding: 'utf8' }).find((n) => n.endsWith('MainActivity.java'));
      return !!activity && !readFileSync(join(java, activity), 'utf8').includes('OnBackPressedCallback');
    },
  },
  {
    id: 'numbers-in-locales',
    source: 'lesson code-39 (two repeats in Kotek 2026-12-04: "three treats" in the garden, fish points in the guides)',
    fix: 'take the number from the constant the logic uses: a function with a parameter, e.g. (n: number) => `${n} ...`',
    applies: (f) => /^(games\/(?!glut\/)[^/]+|templates\/game)\/src\/(sim\/)?locales\/[^/]+\.ts$/.test(f),
    // A function with a parameter gets its numbers from the caller, so the logic owns them.
    line: (l) => !/\(\s*\w[^)]*\)\s*(:[^=]*)?=>/.test(l) && literals(l).some((s) => /\d/.test(s) || NUMBER_WORDS.test(s)),
  },
  {
    id: 'package-imports-game',
    source: 'CLAUDE.md rule 2',
    fix: 'packages must not import from games or lab',
    applies: inPackage,
    line: (l) => /from\s+['"][^'"]*(@appslab-game\/|@appslab\/lab|\/games\/|\/lab\/)/.test(l),
  },
];

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts') && !name.endsWith('.d.ts')) out.push(path);
  }
}

function sourceFiles(): string[] {
  const out: string[] = [];
  const roots: string[] = [];
  for (const group of ['games', 'packages']) {
    const base = join(repo, group);
    if (!existsSync(base)) continue;
    for (const name of readdirSync(base)) roots.push(join(base, name, 'src'));
  }
  roots.push(join(repo, 'templates/game/src'));
  for (const root of roots) if (existsSync(root)) walk(root, out);
  return out.map((p) => relative(repo, p)).sort();
}

interface Violation {
  rule: Rule;
  file: string;
  line: number;
  text: string;
}

function scan(): Violation[] {
  const found: Violation[] = [];
  for (const file of sourceFiles()) {
    const active = rules.filter((r) => r.applies(file));
    if (!active.length) continue;
    const text = readFileSync(join(repo, file), 'utf8');
    const lines = text.split('\n');
    for (const rule of active) {
      if (rule.file?.(text, file)) found.push({ rule, file, line: 1, text: '' });
      if (!rule.line) continue;
      lines.forEach((line, i) => {
        const trimmed = line.trim();
        const isComment = trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*');
        if (isComment && !rule.comments) return;
        if (rule.line!(line)) found.push({ rule, file, line: i + 1, text: trimmed.slice(0, 110) });
      });
    }
  }
  return found;
}

const key = (v: Violation) => `${v.rule.id} ${v.file}`;

function counts(violations: Violation[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const v of violations) out[key(v)] = (out[key(v)] ?? 0) + 1;
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

const args = process.argv.slice(2);
const violations = scan();
const current = counts(violations);

if (args.includes('--update')) {
  writeFileSync(baselinePath, JSON.stringify(current, null, 2) + '\n');
  console.log(`guard: baseline rewritten, ${violations.length} known violation(s) in ${Object.keys(current).length} file(s).`);
  process.exit(0);
}

const baseline: Record<string, number> = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')) : {};
const showAll = args.includes('--all');
let failed = 0;

for (const [k, n] of Object.entries(current)) {
  const allowed = baseline[k] ?? 0;
  if (n <= allowed && !showAll) continue;
  const group = violations.filter((v) => key(v) === k);
  const rule = group[0]!.rule;
  if (n > allowed) failed++;
  const state = n > allowed ? (allowed ? `${n} found, ${allowed} allowed by baseline` : `${n} found`) : `${n} baselined`;
  console.log(`\n${rule.id} (${rule.source}) in ${group[0]!.file}: ${state}`);
  for (const v of group) console.log(`  ${v.file}:${v.line}  ${v.text}`);
  console.log(`  fix: ${rule.fix}`);
}

const shrunk = Object.entries(baseline).filter(([k, n]) => (current[k] ?? 0) < n).length;
if (shrunk && !failed) console.log(`guard: ${shrunk} baseline entr${shrunk === 1 ? 'y' : 'ies'} can be tightened: run "pnpm guard --update".`);

if (failed) {
  console.error(`\nguard: ${failed} file(s) break project rules. Fix them; do not raise the baseline for new code.`);
  process.exit(1);
}
console.log(`guard: ok (${rules.length} rules, ${Object.values(baseline).reduce((a, b) => a + b, 0)} baselined violation(s) in old code).`);
