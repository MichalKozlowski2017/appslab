/**
 * Golden checks on the real dictionaries with the answers every player types (data/must-know.json).
 * Retro 2026-12-01: two escapes and two review rounds came from matching rules tested only on words picked by hand
 * (Stasia -> Staś, Londek Zdrój -> Londyn, Porton -> Porta, Kot + Krzysztof -> "Kotrzysztof").
 * Every change of matching (closest, stamping at once, carry-on, held letters) runs through these automatically.
 * Each must-know answer is ended every way a player ends a word: a short pause, Done, a tap on the next column, no
 * pause at all, and a pause in its middle ("Daka|r", "Nan|tes"). This is a sample, not proof: a change of the typing
 * rules still needs the old/new comparison on the whole dictionary (code-35).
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

/**
 * Must-know answers that wait for the pause when typed fast (a longer answer starts with them: Maria / Marianna), so
 * the test without a pause skips them. Pinned: a word that stops stamping at once must show up here, not vanish.
 */
const WAITS_FOR_PAUSE: string[] = [
  'Irlandia', 'Bonn', 'Berno', 'Porto', 'Mińsk', 'Kaliningrad', 'Lima', 'Tel Awiw', 'Szczecin', 'Koło', 'Marrakech',
  'Bern', 'Berno', 'Milano', 'Munchen', 'Lisbona', 'Maria', 'Jan', 'Kamil', 'Julia', 'Bruno', 'Koń', 'Niedźwiedź',
  'Lew', 'Wąż', 'Kangur', 'Jeż', 'Kret', 'Foka', 'Mysz', 'Sosna', 'Buk', 'Fiołek', 'Lilia', 'Goździk', 'Bluszcz',
  'Gruszka', 'Malina', 'Śliwka', 'Mango', 'Cebula', 'Czosnek', 'Kapusta', 'Kalafior', 'Sałata', 'Dynia', 'Fasola',
  'Seler', 'Por', 'Orzech',
];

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

  /**
   * Types a must-know answer fast (letters 0.12 s apart), then ends it one way, then types the most popular name on
   * the same letter into the next column (the hardest neighbour: same first letter). Returns what the columns hold
   * when the word or the next one went wrong, otherwise null.
   */
  type Between = 'pause' | 'done' | 'tap' | 'none' | 'mid-pause';
  const between: Between[] = ['pause', 'done', 'tap', 'none', 'mid-pause'];
  function typeTwo(category: CategoryId, word: string, how: Between): string | null {
    const letter = word.charAt(0);
    const idx = indexOf(category, letter);
    const meant = idx.lookup(word)!;
    const next = indexOf('name', letter).answers[0]!;
    const r = new Round(letter, [idx, indexOf('name', letter)]);
    r.start();
    const typeFast = (text: string, pauseBefore = -1) => {
      [...text].forEach((ch, i) => {
        // A long thought in the middle of the word ("Daka|r", "Nan|tes"), longer than the prefix pause.
        if (i === pauseBefore) r.tick(r.rules.prefixPause + 0.1);
        r.type(ch);
        r.tick(0.12);
      });
    };
    const rest = word.slice(1);
    typeFast(rest, how === 'mid-pause' ? Math.ceil(rest.length / 2) : -1);
    // Without a pause or Done a prefix of a longer answer cannot be told from its start ("Kolo|brzeg"): by design.
    // Such words are listed (pinned below), so a word that stops stamping at once fails the test instead of leaving it.
    if (how === 'none' && r.slots[0]!.status !== 'stamped') {
      waitsForPause.push(word);
      return null;
    }
    if (how === 'pause' || how === 'mid-pause') r.tick(r.rules.prefixPause + 0.1);
    if (how === 'done') r.done();
    if (how === 'tap') r.select(1);
    typeFast(next.name.slice(1));
    r.tick(1);
    if (r.slots[0]!.answer?.name === meant.name && r.slots[1]!.answer?.name === next.name) return null;
    return `${category}: ${word} + ${next.name} -> ${r.slots.map((s) => s.answer?.name ?? s.typed).join(' | ')}`;
  }

  const waitsForPause: string[] = [];
  const glued = Object.fromEntries(between.map((how) => [how, [] as string[]])) as Record<Between, string[]>;
  for (const category of CATEGORIES) {
    for (const word of must[category] ?? []) {
      const meant = indexOf(category, word.charAt(0)).lookup(word);
      // The tail of the sources waits for the pause by design (rare names, small towns).
      if (!meant || meant.tail || !indexOf('name', word.charAt(0)).answers[0]) continue;
      for (const how of between) {
        const wrong = typeTwo(category, word, how);
        if (wrong) glued[how].push(wrong);
      }
    }
  }

  // Known and not fixed (the lists may only shrink: a new entry is a regression). A pause then letters of a longer
  // popular answer carry on by design ("Kangur" + "r": Kangur rudy; "Bonn" + "a": a longer town). Fixed in the
  // retro follow-up 2026-12-01: a doubled letter at the seam ("Maria" + "a...") and a plural alias ("Tulipany").
  it('typed fast with a short pause between words, a known must-know answer stays and the next word goes next', () => {
    expect(glued.pause).toEqual([
      'city: Bonn + Barbara -> Bonnarbara | B',
      'city: Mińsk + Maria -> Mińskaria | M',
      'animal: Kangur + Krzysztof -> Kangurrzysztof | K',
      'fruitveg: Śliwka + Światosław -> Śliwkawiatosław | Ś',
      'fruitveg: Kalafior + Krzysztof -> Kalafiorrzysztof | K',
    ]);
  });

  it('Done after a word: it stays and the next word goes next', () => {
    // Before the retro follow-up: Koty, Tulipany and Szparagi spilled their plural ending into the next column.
    expect(glued.done).toEqual([]);
  });

  it('a tap on the next column after a word: it stays and the next word goes there', () => {
    expect(glued.tap).toEqual([]);
  });

  it('no pause between words: a word stamped at once stays and the next word goes next', () => {
    expect(glued.none).toEqual([]);
    // Words that wait for the pause (a longer answer starts with them): they are not tested without a pause.
    expect(waitsForPause).toEqual(WAITS_FOR_PAUSE);
  });

  it('a pause in the middle of a word, then a short pause after it: the word and the next one are right', () => {
    // The half typed before the pause is an answer of its own ("Kai" for Kair, "Igo" for Igor) and the rest does not
    // spell a longer one; or the carry-on by design as above.
    expect(glued['mid-pause']).toEqual([
      'city: Bonn + Barbara -> Bonarbara | B',
      'city: Ateny + Anna -> Ath | Anny',
      'city: Mińsk + Maria -> Mińskaria | M',
      'city: Kair + Krzysztof -> Kai | Krzysztof',
      'city: Milano + Maria -> Mila | Mnoaria',
      'name: Anna + Anna -> Ann | Anna',
      'name: Lena + Leszek -> Leen | Leszek',
      'name: Igor + Irena -> Igo | Irena',
      'animal: Kangur + Krzysztof -> Kangurrzysztof | K',
      'fruitveg: Śliwka + Światosław -> Śliwkawiatosław | Ś',
      'fruitveg: Kalafior + Krzysztof -> Kalafiorrzysztof | K',
    ]);
  });
});
