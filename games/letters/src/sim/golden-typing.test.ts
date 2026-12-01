/**
 * Golden checks on the real dictionaries with the answers every player types (data/must-know.json).
 * Retro 2026-12-01: two escapes and two review rounds came from matching rules tested only on words picked by hand
 * (Stasia -> Staś, Londek Zdrój -> Londyn, Porton -> Porta, Kot + Krzysztof -> "Kotrzysztof").
 * Every change of matching (closest, stamping at once, carry-on, held letters) runs through these automatically.
 * Not covered yet (review 2026-12-01): no pause between words, Done and a tap on a column between words, and a
 * pause inside a word where its prefix is an answer ("Daka|r", "Nan|tes"). Compare old and new on the whole
 * dictionary for those (code lessons).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { answerKey, CATEGORIES, type CategoryId, type DictEntry, LetterIndex, plainKey, withinOneEdit } from './dictionary.ts';
import { Round } from './round.ts';

const dict = (id: string): DictEntry[] =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../../public/dict', `${id}.json`), 'utf8')) as DictEntry[];
const must = JSON.parse(readFileSync(join(import.meta.dirname, '../../data/must-know.json'), 'utf8')) as Record<string, string[]>;
const entries = Object.fromEntries(CATEGORIES.map((c) => [c, dict(c)])) as Record<CategoryId, DictEntry[]>;
const indexes = new Map<string, LetterIndex>();
const indexOf = (category: CategoryId, letter: string) => {
  const key = `${category}:${letter}`;
  let idx = indexes.get(key);
  if (!idx) indexes.set(key, (idx = new LetterIndex(category, letter, entries[category])));
  return idx;
};

/** One-letter typos after the round letter: a letter dropped, two neighbours swapped. */
function typos(word: string): string[] {
  const out = new Set<string>();
  for (let i = 1; i < word.length; i++) {
    out.add(word.slice(0, i) + word.slice(i + 1));
    if (i + 1 < word.length) out.add(word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2));
  }
  out.delete(word);
  return [...out];
}

describe('must-know answers on the real dictionaries', () => {
  it('a one-letter typo of a must-know answer finds that answer or nothing, never another one', () => {
    const wrong: string[] = [];
    for (const category of CATEGORIES) {
      for (const word of must[category] ?? []) {
        const idx = indexOf(category, word.charAt(0));
        const meant = idx.lookup(word);
        if (!meant) continue;
        for (const typo of typos(word)) {
          // An exact hit of another answer is that answer, not a typo.
          if (idx.lookup(typo)) continue;
          const found = idx.closest(typo);
          // A typo exactly as close to another answer is a fair guess for the more popular one (Otrawa: Ottawa).
          if (found && withinOneEdit(plainKey(typo), plainKey(found.name))) continue;
          if (found && answerKey(found.name) !== answerKey(meant.name)) wrong.push(`${category}: ${typo} -> ${found.name} (meant ${meant.name})`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('typed fast with a short pause between words, a known must-know answer stays and the next word goes next', () => {
    const glued: string[] = [];
    for (const category of CATEGORIES) {
      for (const word of must[category] ?? []) {
        const letter = word.charAt(0);
        const idx = indexOf(category, letter);
        const meant = idx.lookup(word);
        // The tail of the sources waits for the pause by design (rare names, small towns).
        if (!meant || meant.tail) continue;
        // The next column: the most popular name on the same letter (the hardest neighbour: same first letter).
        const next = indexOf('name', letter).answers[0];
        if (!next) continue;
        const r = new Round(letter, [idx, indexOf('name', letter)]);
        r.start();
        // Letters 0.12 s apart; between the words a short thought, just over the prefix pause.
        const typeFast = (text: string) => {
          for (const ch of text) {
            r.type(ch);
            r.tick(0.12);
          }
        };
        typeFast(word.slice(1));
        r.tick(r.rules.prefixPause + 0.1);
        typeFast(next.name.slice(1));
        r.tick(1);
        const got = r.slots.map((s) => s.answer?.name ?? s.typed);
        if (r.slots[0]!.answer?.name !== meant.name || r.slots[1]!.answer?.name !== next.name) glued.push(`${category}: ${word} + ${next.name} -> ${got.join(' | ')}`);
      }
    }
    // Known and not fixed yet (retro 2026-12-01; a quick fix broke the pause inside a word and fast typing, review):
    // a doubled letter at the seam ("Maria" + "a...") still continues the word, a pause then letters of a longer
    // popular answer carry on by design ("Kangur" + "r": Kangur rudy), a plural alias spills ("Tulipany").
    // The list may only shrink: a new entry is a regression.
    expect(glued).toEqual([
      'city: Bonn + Barbara -> Bonnarbara | B',
      'city: Mińsk + Maria -> Mińskaria | M',
      'name: Maria + Maria -> Mariaaria | M',
      'name: Julia + Jan -> Julian | J',
      'animal: Kangur + Krzysztof -> Kangurrzysztof | K',
      'plant: Tulipany + Tomasz -> Tulipan | Ty',
      'fruitveg: Malina + Maria -> Malinaaria | M',
      'fruitveg: Śliwka + Światosław -> Śliwkawiatosław | Ś',
      'fruitveg: Kalafior + Krzysztof -> Kalafiorrzysztof | K',
      'fruitveg: Dynia + Danuta -> Dyniaanuta | D',
      'fruitveg: Szparagi + Stanisław -> Szparag | Si',
    ]);
  });
});
