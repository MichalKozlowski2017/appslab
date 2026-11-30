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

/** The letter of the day for a local day key. */
export function dailyRound(
  key: string,
  pool: readonly CategoryId[],
  alphabet: readonly string[],
  dicts: Partial<Record<CategoryId, readonly DictEntry[]>>,
): RoundSetup {
  return pickRound(new Rng(seedOf(`letters-daily-${key}`)), pool, alphabet, dicts);
}
