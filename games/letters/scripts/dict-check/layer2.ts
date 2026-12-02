/**
 * Dictionary check, layer 2: a local model (Bielik 11B v3.0 on Legion, through Ollama) reviews the hand-made lists.
 *
 *   ssh -N -L 11434:localhost:11434 legion &            # Ollama listens on Legion's localhost only
 *   node games/letters/scripts/dict-check/layer2.ts review|missing [--cat animal,dish]
 *
 * review: every entry of a list, in batches: does it name the category, is it spelled right, how well known (1-3),
 *   compared with our tier.
 * missing: per category and drum letter the model lists well-known words; those the dictionary does not accept are
 *   proposals to add.
 * Reports go to assets-raw/letters/dict-check/layer2-<mode>.json and .md; the lists are never edited. The model
 * errs: a flag is a lead for a person to check, not a verdict.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { type DictEntry, LetterIndex, letterKey, type CategoryId } from '../../src/sim/dictionary.ts';
import { DRUM_ALPHABET } from '../../src/sim/locales/keyboard-pl.ts';

const GAME = resolve(import.meta.dirname, '../..');
const OUT = resolve(GAME, '../../assets-raw/letters/dict-check');
const URL = process.env.OLLAMA_URL ?? 'http://localhost:11434';
const MODEL = process.env.OLLAMA_MODEL ?? 'SpeakLeash/bielik-11b-v3.0-instruct:Q4_K_M';
const BATCH = 30;

const LISTS: Record<string, { file: string; what: string }> = {
  animal: { file: 'animals.json', what: 'an animal (any species: mammals, birds, fish, insects, and so on)' },
  plant: { file: 'plants.json', what: 'a plant (trees, shrubs, flowers, herbs, grasses, mushrooms do not count)' },
  fruitveg: { file: 'fruit-veg.json', what: 'a fruit or a vegetable' },
  carbrand: { file: 'car-brands.json', what: 'a car brand (a make of cars, not a model)' },
  job: { file: 'jobs.json', what: 'a job or a profession' },
  sport: { file: 'sports.json', what: 'a sport or a sports discipline' },
  dish: { file: 'dishes.json', what: 'a dish, soup, cake or sweet made in a kitchen (not a raw ingredient)' },
};

const args = process.argv.slice(2);
const mode = args[0];
const catAt = args.indexOf('--cat');
const cats = catAt >= 0 ? args[catAt + 1]!.split(',') : Object.keys(LISTS);
if (mode !== 'review' && mode !== 'missing') throw new Error('usage: layer2.ts review|missing [--cat animal,dish]');

async function ask<T>(prompt: string, schema: object): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${URL}/api/chat`, {
      method: 'POST',
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'user', content: prompt }],
        stream: false,
        format: schema,
        options: { temperature: 0, num_ctx: 8192 },
        keep_alive: '30m',
      }),
    });
    const body = (await res.json()) as { message?: { content: string }; error?: string };
    try {
      if (!body.message) throw new Error(body.error ?? `HTTP ${res.status}`);
      return JSON.parse(body.message.content) as T;
    } catch (e) {
      if (attempt >= 2) throw e;
      console.warn(`retry: ${String(e)}`);
    }
  }
}

interface Line {
  name: string;
  aliases: string[];
  tier: number;
  line: string;
}

async function lines(category: string): Promise<Line[]> {
  const data = JSON.parse(await readFile(resolve(GAME, 'data', LISTS[category]!.file), 'utf8')) as Record<string, string[]>;
  return ['3', '2', '1'].flatMap((tier) =>
    (data[tier] ?? []).map((line) => {
      const [name, ...aliases] = line.split('|') as [string, ...string[]];
      return { name, aliases, tier: Number(tier), line };
    }),
  );
}

interface Verdict {
  n: number;
  fits: boolean;
  spelling: boolean;
  fix: string;
  fame: number;
}

const REVIEW_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          n: { type: 'integer' },
          fits: { type: 'boolean' },
          spelling: { type: 'boolean' },
          fix: { type: 'string' },
          fame: { type: 'integer', enum: [1, 2, 3] },
        },
        required: ['n', 'fits', 'spelling', 'fix', 'fame'],
      },
    },
  },
  required: ['items'],
};

async function review(category: string): Promise<object[]> {
  const all = await lines(category);
  const flags: object[] = [];
  for (let i = 0; i < all.length; i += BATCH) {
    const batch = all.slice(i, i + BATCH);
    const prompt = [
      `You check the dictionary of a Polish word game. The category is: ${LISTS[category]!.what}.`,
      'For every Polish word below answer:',
      '- fits: true when the word names such a thing (a Polish player would accept it in this category),',
      '- spelling: true when it is the correct Polish spelling,',
      '- fix: the correct spelling when spelling is false, otherwise an empty string,',
      '- fame: 3 = every Polish adult knows it, 2 = most know it, 1 = rare, many adults would not know it.',
      'Answer for every number. Words:',
      ...batch.map((l, k) => `${k + 1}. ${l.name}`),
    ].join('\n');
    const { items } = await ask<{ items: Verdict[] }>(prompt, REVIEW_SCHEMA);
    for (const [k, l] of batch.entries()) {
      const v = items.find((x) => x.n === k + 1);
      if (!v) {
        flags.push({ category, entry: l.line, tier: l.tier, kind: 'no-answer' });
        continue;
      }
      if (!v.fits) flags.push({ category, entry: l.line, tier: l.tier, kind: 'not-in-category' });
      if (!v.spelling && v.fix && v.fix.toLowerCase() !== l.name.toLowerCase())
        flags.push({ category, entry: l.line, tier: l.tier, kind: 'spelling', note: v.fix });
      if (Math.abs(v.fame - l.tier) >= 2) flags.push({ category, entry: l.line, tier: l.tier, kind: 'tier', note: `fame ${v.fame}` });
    }
    console.log(`${category}: ${Math.min(i + BATCH, all.length)}/${all.length}`);
  }
  return flags;
}

async function missing(category: string): Promise<object[]> {
  const entries = JSON.parse(await readFile(resolve(GAME, 'public/dict', `${category}.json`), 'utf8')) as DictEntry[];
  const found: object[] = [];
  for (const letter of DRUM_ALPHABET) {
    const index = new LetterIndex(category as CategoryId, letter, entries);
    const prompt = [
      `List up to 20 well-known Polish words that name ${LISTS[category]!.what} and start with the letter ${letter}.`,
      'Use the basic form (nominative singular, or plural when the thing is only plural) and correct Polish spelling.',
      'Only real words that a Polish adult would know. No words starting with another letter.',
    ].join('\n');
    const { words } = await ask<{ words: string[] }>(prompt, {
      type: 'object',
      properties: { words: { type: 'array', items: { type: 'string' } } },
      required: ['words'],
    });
    for (const raw of new Set(words.map((w) => w.trim()))) {
      if (!raw || letterKey(raw.charAt(0)) !== letterKey(letter)) continue;
      if (index.lookup(raw) || index.closest(raw)) continue;
      found.push({ category, letter, word: raw });
    }
    console.log(`${category} ${letter}: ${found.length} so far`);
  }
  return found;
}

await mkdir(OUT, { recursive: true });
const results: object[] = [];
for (const category of cats) results.push(...(mode === 'review' ? await review(category) : await missing(category)));
await writeFile(resolve(OUT, `layer2-${mode}.json`), JSON.stringify(results, null, 1));
const md = [`# Dictionary check, layer 2: ${mode} (${MODEL})`, '', ...results.map((r) => `- ${Object.values(r).join(' | ')}`)];
await writeFile(resolve(OUT, `layer2-${mode}.md`), md.join('\n'));
console.log(`${results.length} findings -> ${resolve(OUT, `layer2-${mode}.md`)}`);
