import type { Rng } from '@appslab/core';
import type { Life } from './life.ts';

/**
 * Themed packs bought once for real money (owner's decision 2026-12-05, "like Finch"): everything else stays free,
 * buttons, food and medicine are never sold, and a pack gives no head start, only looks and play.
 * `since` is the day the pack came out: the supporter pack holds every pack out by the day it was bought.
 */
export const PACKS = {
  winter: { product: 'kitten.winter', since: '2026-12-05', pieces: ['fireplace', 'pompom', 'sweater', 'snowflakes', 'frost', 'awning-lights', 'globe'] },
  japan: { product: 'kitten.japan', since: '2026-12-05', pieces: ['pagoda', 'tatami', 'screen', 'kimono', 'sakura', 'bonsai', 'bamboo', 'iris', 'maple'] },
} as const satisfies Record<string, { product: string; since: string; pieces: readonly string[] }>;
export type PackId = keyof typeof PACKS;
export const PACK_IDS = Object.keys(PACKS) as PackId[];

/** Every pack out on the day it is bought, and a few things only for those who support the kitten. */
export const SUPPORTER = { product: 'kitten.supporter', pieces: ['gold'] } as const;
export type Entitlement = PackId | 'supporter';

const OF = new Map<string, Entitlement>([
  ...PACK_IDS.flatMap((pack) => PACKS[pack].pieces.map((piece) => [piece, pack] as const)),
  ...SUPPORTER.pieces.map((piece) => [piece, 'supporter'] as const),
]);

/** The pack a piece comes from, or null when it is sold for buttons or free. */
export const packOf = (piece: string): Entitlement | null => OF.get(piece) ?? null;

export const has = (life: Life, entitlement: Entitlement): boolean => life.packs.includes(entitlement);

/** A piece from a pack is there once the pack is bought; everything else is not held back. */
export function unlocked(life: Life, piece: string): boolean {
  const pack = packOf(piece);
  return !pack || has(life, pack);
}

/** Packs that were out on the day the supporter pack was bought (a local date, `YYYY-MM-DD`, or an ISO time). */
export const covered = (boughtOn: string): PackId[] => PACK_IDS.filter((pack) => PACKS[pack].since <= boughtOn.slice(0, 10));

/**
 * What the store says the player owns. It only ever adds: a store that cannot be reached must not take a pack away.
 * `bought` holds the products that are owned, with the day each was bought when the store tells it.
 * Returns whether anything is new.
 */
export function entitle(life: Life, bought: ReadonlyMap<string, string | null>): boolean {
  const before = life.packs.length;
  const add = (entitlement: Entitlement) => {
    if (!life.packs.includes(entitlement)) life.packs.push(entitlement);
  };
  for (const pack of PACK_IDS) if (bought.has(PACKS[pack].product)) add(pack);
  if (bought.has(SUPPORTER.product)) {
    add('supporter');
    // Without a date it is the newest purchase: every pack out today.
    for (const pack of covered(bought.get(SUPPORTER.product) ?? '9999')) add(pack);
  }
  return life.packs.length > before;
}

/** Packs and how they are sold, by product. */
export const PRODUCTS: readonly string[] = [...PACK_IDS.map((pack) => PACKS[pack].product), SUPPORTER.product];

/** A question a grown-up answers at once and a small child cannot: a times table, four answers to tap. */
export interface Gate {
  a: number;
  b: number;
  answers: number[];
}

export function gate(rng: Rng): Gate {
  const a = rng.int(3, 9);
  const b = rng.int(3, 9);
  const right = a * b;
  // The right answer is as often the smallest as the largest or one in between: no simple way of tapping finds it.
  const below = rng.int(0, 3);
  const steps = rng.shuffle([1, 2, a, b, a + b, 10]);
  const wrong = new Set<number>();
  for (const step of steps) if (wrong.size < below && right - step > 0) wrong.add(right - step);
  for (const step of steps) if (wrong.size < 3) wrong.add(right + step);
  return { a, b, answers: rng.shuffle([right, ...wrong]) };
}

/** After each wrong answer in a row the question locks for longer (ms), so tapping at random does not get through. */
export const GATE_LOCKS = [15_000, 60_000, 300_000] as const;
export const gateLock = (fails: number): number => GATE_LOCKS[Math.min(Math.max(fails, 1), GATE_LOCKS.length) - 1]!;
