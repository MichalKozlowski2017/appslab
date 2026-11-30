/**
 * Today's errand in the save: after closing the app the player comes back where they were (the list, the
 * shop with the same shelves and basket, or the checkout before packing) instead of starting the day again.
 * It ends when the bought food is unpacked or the dish is ready, so nothing is counted twice.
 */
import type { Trip } from './recipes.ts';
import type { Basket } from './shop.ts';
import type { Promo } from './promos.ts';

export type RunStage = 'list' | 'shop' | 'pack';

export interface DayRun {
  day: number;
  trip: Trip;
  stage: RunStage;
  /** The shop scene: its level and seed (0 until the shop is entered), so a restart shows the same shop. */
  level: number;
  seed: number;
  /** Scene objects put in the basket, in order (the basket is derived from them). */
  taken: string[];
  basket: Basket;
  /** Today's promotions in the shop (kept for the receipt after a restart). */
  promos: Promo[];
}

export const startRun = (day: number, trip: Trip): DayRun => ({ day, trip, stage: 'list', level: 0, seed: 0, taken: [], basket: {}, promos: [] });

/** The run to continue: only today's (an old one is dropped). */
export const runToResume = (run: DayRun | null, day: number): DayRun | null => (run && run.day === day ? run : null);

/** Same errand: the same person and dishes (a changed mind starts a new run). */
export function sameTrip(a: Trip, b: Trip): boolean {
  return a.kind === b.kind && a.neighbor === b.neighbor && a.recipes.join() === b.recipes.join();
}
