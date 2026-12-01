/**
 * The letter of the day: the same letter and columns on every phone with the same build, computed from the date
 * (no server). The day changes at local midnight.
 */
import { Rng } from '@appslab/core';
import { CATEGORIES, type CategoryId, type DictEntry, LetterIndex, SPECIAL_CATEGORIES } from './dictionary.ts';

/** Columns per round. */
export const COLUMNS = 4;

/** Local calendar day as "YYYY-MM-DD". */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Week of the ranked record, the same as the weekly board of Play Games: it resets on Sunday 00:00 at a fixed
 * UTC-7, that is Sunday 07:00 UTC (8:00 or 9:00 in Poland). The Game Center recurring board must start at the
 * same moment. Key: "R-YYYY-MM-DD" of that Sunday (the prefix keeps old ISO-week keys from matching).
 */
export function weekKey(date: Date): string {
  const shifted = new Date(date.getTime() - 7 * 3_600_000);
  const sunday = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() - shifted.getUTCDay()));
  const m = String(sunday.getUTCMonth() + 1).padStart(2, '0');
  const d = String(sunday.getUTCDate()).padStart(2, '0');
  return `R-${sunday.getUTCFullYear()}-${m}-${d}`;
}

/** Whole days between two day keys (b - a). */
export function daysBetween(a: string, b: string): number {
  const toUtc = (k: string) => {
    const [y, m, d] = k.split('-').map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

/** Next calendar day key. */
export function nextDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return dayKey(new Date(y, m - 1, d + 1));
}

/** Stable 32-bit seed from a string (FNV-1a). */
export function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export interface RoundSetup {
  letter: string;
  categories: CategoryId[];
}

/**
 * Columns and a letter from a seeded RNG: `COLUMNS` categories from the pool (in pool order), then a letter on
 * which each of them has at least `min` answers.
 */
export function pickRound(
  rng: Rng,
  pool: readonly CategoryId[],
  alphabet: readonly string[],
  dicts: Partial<Record<CategoryId, readonly DictEntry[]>>,
  min = 3,
): RoundSetup {
  for (let attempt = 0; attempt < 20; attempt++) {
    const chosen = new Set<CategoryId>();
    while (chosen.size < Math.min(COLUMNS, pool.length)) chosen.add(rng.pick(pool));
    const categories = pool.filter((c) => chosen.has(c));
    const letters = alphabet.filter((letter) =>
      categories.every((c) => new LetterIndex(c, letter, dicts[c] ?? []).size >= min),
    );
    if (letters.length) return { letter: rng.pick(letters), categories };
  }
  throw new Error('pickRound: no playable letter');
}

/** How often a School round has a special column. */
export const SPECIAL_CHANCE = 0.25;
/**
 * A special column needs this many answers on the letter, and answers most players know: by the tier of the hand-made
 * list (3 everyone knows it, 2 known), not by rarity, which is relative to the letter (on a letter of only niche
 * brands each of them is "common"). Review 2026-12-01.
 */
export const SPECIAL_MIN = 6;

/** Whether a special column is fair on this letter: enough answers, one everyone knows and a few known ones. */
export function specialFits(index: LetterIndex): boolean {
  const tier = (t: number) => index.answers.filter((a) => index.popularityOf(a) === t).length;
  const everyone = tier(3);
  return index.size >= SPECIAL_MIN && everyone >= 1 && everyone + tier(2) / 2 >= 2;
}

/**
 * A School round: as `pickRound`, but now and then (`chance`) the last column is a special category on a letter
 * where it fits. `chance` 1 forces it (playtests: ?special=1), 0 never.
 */
export function pickSchoolRound(
  rng: Rng,
  alphabet: readonly string[],
  dicts: Partial<Record<CategoryId, readonly DictEntry[]>>,
  chance = SPECIAL_CHANCE,
  min = 3,
): RoundSetup {
  if (chance <= 0 || !rng.chance(chance)) return pickRound(rng, CATEGORIES, alphabet, dicts, min);
  const special = rng.pick(SPECIAL_CATEGORIES);
  const fits = alphabet.filter((letter) => specialFits(new LetterIndex(special, letter, dicts[special] ?? [])));
  if (!fits.length) return pickRound(rng, CATEGORIES, alphabet, dicts, min);
  // Four ordinary columns that fit the letter, one of them (any) gives its place to the special one, which goes last.
  const base = pickRound(rng, CATEGORIES, fits, dicts, min);
  const drop = rng.int(0, base.categories.length - 1);
  return { letter: base.letter, categories: [...base.categories.filter((_, i) => i !== drop), special] };
}

/**
 * Frozen inputs of the letter of the day. They never depend on the dictionaries, so a dictionary update can not
 * change the letter of a given day between app versions. Changing these lists changes every future day: do it
 * only together with the golden test in progress.test.ts.
 */
export const DAILY_POOL: readonly CategoryId[] = ['country', 'city', 'name', 'animal', 'plant', 'fruitveg'];
/** Letters with at least 5 answers in every set of 4 columns from DAILY_POOL (checked by a test). */
export const DAILY_LETTERS: readonly string[] = 'A B C D F G J K L M N P R S T W'.split(' ');

/** The letter of the day for a local day key: the same on every phone and every version. */
export function dailyRound(key: string): RoundSetup {
  const rng = new Rng(seedOf(`letters-daily-${key}`));
  const chosen = new Set<CategoryId>();
  while (chosen.size < COLUMNS) chosen.add(rng.pick(DAILY_POOL));
  return { categories: DAILY_POOL.filter((c) => chosen.has(c)), letter: rng.pick(DAILY_LETTERS) };
}

/**
 * Card 3 of the day ladder: the small columns with at least 14 answers on each daily letter (frozen on 2026-12-01;
 * a test keeps at least 12 so a dictionary trim does not break a day)
 * from the dictionaries of that day, so the ladder of a date never changes between versions). A letter with none
 * (F) lists the other big column instead. Checked by a test: every entry still has enough answers.
 */
export const LADDER_HARD: Readonly<Record<string, readonly CategoryId[]>> = {
  A: ['country'],
  B: ['country', 'animal', 'plant', 'fruitveg'],
  C: ['animal', 'plant', 'fruitveg'],
  D: ['animal'],
  F: [],
  G: ['country', 'animal', 'plant'],
  J: ['animal', 'plant'],
  K: ['country', 'animal', 'plant', 'fruitveg'],
  L: ['animal', 'plant'],
  M: ['country', 'animal', 'plant', 'fruitveg'],
  N: ['animal'],
  P: ['animal', 'plant', 'fruitveg'],
  R: ['animal', 'plant', 'fruitveg'],
  S: ['country', 'animal', 'plant', 'fruitveg'],
  T: ['animal', 'plant'],
  W: ['country', 'animal', 'plant'],
};

/** The letter of the day as a ladder: card 1 (four columns), then two lists (an easy column, then a harder one). */
export interface DayLadder extends RoundSetup {
  lists: [CategoryId, CategoryId];
}

export function dailyLadder(key: string): DayLadder {
  const base = dailyRound(key);
  const rng = new Rng(seedOf(`letters-ladder-${key}`));
  const easy: CategoryId = rng.pick(['city', 'name'] as const);
  const hard = LADDER_HARD[base.letter] ?? [];
  const third: CategoryId = hard.length ? rng.pick(hard) : easy === 'city' ? 'name' : 'city';
  return { ...base, lists: [easy, third] };
}
