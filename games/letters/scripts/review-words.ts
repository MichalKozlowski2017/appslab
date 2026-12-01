/**
 * Review of words players typed and the game did not know (letters-stats).
 *
 *   REVIEW_TOKEN=... node games/letters/scripts/review-words.ts                 list words waiting for review
 *   REVIEW_TOKEN=... node games/letters/scripts/review-words.ts --accept name:Penelopa,city:Lodz=Łódź --reject city:Xyz
 *   (reported=Correct marks the reported spelling and adds the corrected one)
 *
 * Accepted words go to data/extra-words.json (then: pnpm --filter @appslab-game/letters dict) and are marked
 * on the server, so they do not come back; rejected ones are only marked.
 */
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

const URL_WORDS = 'https://letters-stats.vercel.app/api/words';
const FILE = resolve(import.meta.dirname, '../data/extra-words.json');
const token = process.env.REVIEW_TOKEN;
if (!token) throw new Error('REVIEW_TOKEN is not set');

const { values } = parseArgs({ options: { accept: { type: 'string' }, reject: { type: 'string' } } });
const parse = (list?: string) =>
  (list ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const [c, ...rest] = x.split(':');
      const [reported, fixed] = rest.join(':').split('=');
      return { c: c!, w: reported!, add: fixed ?? reported! };
    });

const accept = parse(values.accept);
const reject = parse(values.reject);
if (accept.length || reject.length) {
  const extra: Record<string, string[]> = existsSync(FILE) ? JSON.parse(await readFile(FILE, 'utf8')) : {};
  for (const { c, add } of accept) extra[c] = [...new Set([...(extra[c] ?? []), add])].sort((a, b) => a.localeCompare(b, 'pl'));
  await writeFile(FILE, JSON.stringify(extra, null, 1) + '\n');
  const res = await fetch(`${URL_WORDS}?review`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-review-token': token },
    body: JSON.stringify({ verdicts: [...accept.map((x) => ({ c: x.c, w: x.w, v: 'accept' })), ...reject.map((x) => ({ c: x.c, w: x.w, v: 'reject' }))] }),
  });
  console.log(`saved ${accept.length} accepted, ${reject.length} rejected (server: ${res.status}); now run the dict build`);
} else {
  const res = await fetch(URL_WORDS, { headers: { 'x-review-token': token } });
  if (!res.ok) throw new Error(`letters-stats: ${res.status} (wrong REVIEW_TOKEN?)`);
  const { words } = (await res.json()) as { words: { category: string; spelling: string; letter: string; n: number; players: number }[] };
  for (const w of words) console.log(`${String(w.n).padStart(4)}  ${w.category.padEnd(9)} ${w.letter}  ${w.spelling}${w.players < w.n ? `  (dev ${w.n - w.players})` : ''}`);
  console.log(`${words.length} words waiting`);
}
