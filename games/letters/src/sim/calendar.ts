/**
 * The letter of the day: the same letter and columns on every phone with the same build, computed from the date
 * (no server). The day changes at local midnight.
 */
import { Rng } from '@appslab/core';
import { type CategoryId, type DictEntry, LetterIndex } from './dictionary.ts';

/** Columns per round. */
export const COLUMNS = 4;

/** Local calendar day as "YYYY-MM-DD". */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Week key "YYYY-Www" (ISO week, starts on Monday) for the weekly record. */
export function weekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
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
