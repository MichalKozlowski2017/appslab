// Usage: node scripts/words-page/build-data.ts <out-dir> (then publish index.html with the data/ files beside it).
// Builds per-category JSON for the words page from the game's dictionaries, through the game's own LetterIndex
// (the same names, rarity and tail the game uses).
import { readFileSync, writeFileSync } from 'node:fs';
import { ALL_CATEGORIES, type DictEntry, LetterIndex } from '../../src/sim/dictionary.ts';
import { DRUM_ALPHABET } from '../../src/sim/locales/keyboard-pl.ts';

const root = new URL('../..', import.meta.url).pathname;
const out = process.argv[2]!;
const letters = 'A Ą B C Ć D E Ę F G H I J K L Ł M N Ń O Ó P Q R S Ś T U V W X Y Z Ź Ż'.split(' ');
const summary: Record<string, Record<string, number>> = {};
for (const category of ALL_CATEGORIES) {
  const entries = JSON.parse(readFileSync(`${root}/public/dict/${category}.json`, 'utf8')) as DictEntry[];
  const byName = new Map(entries.map((e) => [e.n, e]));
  const perLetter: Record<string, unknown[]> = {};
  summary[category] = {};
  for (const letter of letters) {
    const idx = new LetterIndex(category, letter, entries);
    if (!idx.answers.length) continue;
    perLetter[letter] = idx.answers.map((a) => {
      // The shown name may be an alias of the entry (USA for U): find the entry to list its other spellings.
      const e = byName.get(a.name) ?? entries.find((x) => (x.a ?? []).includes(a.name));
      const others = e ? [e.n, ...(e.a ?? [])].filter((s) => s !== a.name) : [];
      return [a.name, a.rarity, a.tail ? 1 : 0, e?.p ?? 0, others];
    });
    summary[category][letter] = idx.answers.length;
  }
  writeFileSync(`${out}/${category}.json`, JSON.stringify(perLetter));
}
writeFileSync(`${out}/meta.json`, JSON.stringify({ built: new Date().toISOString().slice(0, 10), drum: DRUM_ALPHABET, counts: summary }));
console.log(JSON.stringify(summary.city), DRUM_ALPHABET.join(''));
