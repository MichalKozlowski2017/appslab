/**
 * Rarity probe: a local model on Legion (Ollama) plays many quick rounds of one category and letter, one answer
 * each, at temperature 1. How often each answer comes up is an estimate of what share of players would write it,
 * which is what rarity means. Compared later with the dictionary's own estimate (rarity-report.ts).
 *
 *   ssh -f -N -L 11434:localhost:11434 legion
 *   node games/letters/scripts/dict-check/rarity-probe.ts --models bielik,qwen --cats animal,job --letters K,M --n 200
 *
 * Answers go to assets-raw/letters/dict-check/probe/<model>/<category>-<letter>.json (raw answers and what each
 * matched in the dictionary); a file already there is kept, so a stopped run resumes.
 */
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { type CategoryId, type DictEntry, LetterIndex, letterKey } from '../../src/sim/dictionary.ts';
import { PL } from '../../src/sim/locales/pl.ts';

const GAME = resolve(import.meta.dirname, '../..');
export const PROBE_DIR = resolve(GAME, '../../assets-raw/letters/dict-check/probe');
const URL = process.env.OLLAMA_URL ?? 'http://localhost:11434';
export const MODELS: Record<string, string> = {
  bielik: 'SpeakLeash/bielik-11b-v3.0-instruct:Q4_K_M',
  qwen: 'qwen2.5:32b-instruct-q4_K_M',
};

/** Who plays in list mode: a spread of Polish adults, so the answers are not one stereotype repeated. */
const PERSONAS = [
  'a 19-year-old student from Warsaw',
  'a 34-year-old nurse from a small town near Rzeszów',
  'a 62-year-old retired miner from Silesia',
  'a 45-year-old farmer from Podlasie',
  'a 28-year-old programmer from Wrocław',
  'a 51-year-old primary school teacher from Poznań',
  'a 38-year-old truck driver from Łódź',
  'a 70-year-old grandmother from Kraków',
  'a 24-year-old shop assistant from Gdańsk',
  'a 43-year-old accountant from Lublin',
  'a 31-year-old mother of two from a village in Mazury',
  'a 56-year-old engineer from Szczecin',
];

/** List mode: how much an answer's place in a player's list counts (the first idea counts most). */
const PLACE_WEIGHT = 0.6;

export interface ProbeFile {
  model: string;
  category: string;
  letter: string;
  /** Every answer as given. */
  raw: string[];
  /** Answer name in the dictionary -> times; answers the dictionary does not know under `?word`. */
  counts: Record<string, number>;
}

const arg = (name: string, fallback: string) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1]! : fallback;
};

/** One answer, or '' when the model gives no readable one in a few tries (each with its own seed). */
async function ask(model: string, prompt: string, seed: number): Promise<string> {
  const reply = await askJson(model, prompt, seed, { type: 'object', properties: { answer: { type: 'string' } }, required: ['answer'] });
  return reply ? String((reply as { answer: unknown }).answer ?? '').trim() : '';
}

/** Several answers in the order they come to mind ([] when the model gives no readable reply). */
async function askList(model: string, prompt: string, seed: number): Promise<string[]> {
  const reply = await askJson(model, prompt, seed, { type: 'object', properties: { answers: { type: 'array', items: { type: 'string' } } }, required: ['answers'] }, 160);
  const list = reply ? (reply as { answers: unknown }).answers : [];
  return Array.isArray(list) ? list.map((x) => String(x).trim()).filter(Boolean) : [];
}

async function askJson(model: string, prompt: string, seed: number, format: object, tokens = 60): Promise<unknown> {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`${URL}/api/chat`, {
        method: 'POST',
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: prompt }],
          stream: false,
          format,
          options: { temperature: 1, seed: seed + attempt * 100000, num_predict: tokens },
          keep_alive: '30m',
        }),
      });
      const body = (await res.json()) as { message?: { content: string }; error?: string };
      if (!body.message) throw new Error(body.error ?? `HTTP ${res.status}`);
      return JSON.parse(body.message.content) as unknown;
    } catch {
      // A cut-off or malformed reply: try again with another seed.
    }
  }
  return null;
}

function listPrompt(category: string, letter: string, persona: string): string {
  return [
    `You are ${persona}, playing the word game "państwa-miasta" with a 60-second timer.`,
    `Category: ${PL[`cat_${category}`]}. Letter: ${letter}.`,
    'List up to 6 answers in the order they come to YOUR mind, as this person would: in Polish, basic form, each',
    'starting with that letter. Ordinary people think of ordinary words first.',
  ].join('\n');
}

function prompt(category: string, letter: string): string {
  return [
    'You are an ordinary Polish adult playing the word game "państwa-miasta" with a 60-second timer.',
    `Category: ${PL[`cat_${category}`]}. Letter: ${letter}.`,
    'Write the first answer that comes to your mind: in Polish, in its basic form, starting with that letter.',
    'Just one answer, no explanation.',
  ].join('\n');
}

async function probe(key: string, category: CategoryId, letter: string, n: number, parallel: number): Promise<void> {
  const out = resolve(PROBE_DIR, key, `${category}-${letter}.json`);
  if (await access(out).then(() => true, () => false)) return;
  const entries = JSON.parse(await readFile(resolve(GAME, 'public/dict', `${category}.json`), 'utf8')) as DictEntry[];
  const index = new LetterIndex(category, letter, entries);
  const raw: string[] = new Array(n);
  let next = 0;
  const started = Date.now();
  await Promise.all(
    Array.from({ length: parallel }, async () => {
      while (next < n) {
        const i = next++;
        raw[i] = await ask(MODELS[key]!, prompt(category, letter), 1000 + i);
      }
    }),
  );
  const counts: Record<string, number> = {};
  for (const r of raw) {
    if (!r) continue;
    const word = r.replace(/[."!]+$/, '').trim();
    const hit = letterKey(word.charAt(0)) === letterKey(letter) ? (index.lookup(word) ?? index.closest(word)) : null;
    const name = hit ? hit.name : `?${word.toLocaleLowerCase('pl')}`;
    counts[name] = (counts[name] ?? 0) + 1;
  }
  await mkdir(resolve(PROBE_DIR, key), { recursive: true });
  const file: ProbeFile = { model: MODELS[key]!, category, letter, raw: raw.filter(Boolean), counts };
  await writeFile(out, JSON.stringify(file, null, 1));
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([w, c]) => `${w} ${c}`).join(', ');
  console.log(`${key} ${category} ${letter}: ${((Date.now() - started) / 1000).toFixed(0)} s; ${top}`);
}

/** List mode: `n` players (personas in turn), each listing answers; weighted counts by place in the list. */
async function probeLists(key: string, category: CategoryId, letter: string, n: number, parallel: number): Promise<void> {
  const out = resolve(PROBE_DIR, `${key}-list`, `${category}-${letter}.json`);
  if (await access(out).then(() => true, () => false)) return;
  const entries = JSON.parse(await readFile(resolve(GAME, 'public/dict', `${category}.json`), 'utf8')) as DictEntry[];
  const index = new LetterIndex(category, letter, entries);
  const lists: string[][] = new Array(n);
  let next = 0;
  const started = Date.now();
  await Promise.all(
    Array.from({ length: parallel }, async () => {
      while (next < n) {
        const i = next++;
        lists[i] = await askList(MODELS[key]!, listPrompt(category, letter, PERSONAS[i % PERSONAS.length]!), 5000 + i);
      }
    }),
  );
  const counts: Record<string, number> = {};
  for (const list of lists) {
    const seen = new Set<string>();
    list.forEach((r, place) => {
      const word = r.replace(/[."!]+$/, '').trim();
      if (!word) return;
      const hit = letterKey(word.charAt(0)) === letterKey(letter) ? (index.lookup(word) ?? index.closest(word)) : null;
      const name = hit ? hit.name : `?${word.toLocaleLowerCase('pl')}`;
      if (seen.has(name)) return;
      seen.add(name);
      counts[name] = (counts[name] ?? 0) + PLACE_WEIGHT ** place;
    });
  }
  // Weighted counts as if each player had written one answer: the total weight plays the part of the answer count.
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const scaled = Object.fromEntries(Object.entries(counts).map(([w, c]) => [w, (c / total) * n]));
  await mkdir(resolve(PROBE_DIR, `${key}-list`), { recursive: true });
  const file: ProbeFile = { model: MODELS[key]!, category, letter, raw: lists.map((l) => l.join(' | ')), counts: scaled };
  await writeFile(out, JSON.stringify(file, null, 1));
  const top = Object.entries(scaled).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w, c]) => `${w} ${((c / n) * 100).toFixed(0)}%`).join(', ');
  console.log(`${key}-list ${category} ${letter}: ${((Date.now() - started) / 1000).toFixed(0)} s; ${top}`);
}

if (import.meta.main) {
  const models = arg('models', 'bielik').split(',');
  const cats = arg('cats', 'animal').split(',') as CategoryId[];
  const letters = arg('letters', 'K').split(',');
  const n = Number(arg('n', '200'));
  const parallel = Number(arg('parallel', '4'));
  // One model at a time: switching models reloads them on the GPU.
  const lists = process.argv.includes('--lists');
  for (const key of models)
    for (const category of cats)
      for (const letter of letters) await (lists ? probeLists : probe)(key, category, letter, n, parallel);
}
