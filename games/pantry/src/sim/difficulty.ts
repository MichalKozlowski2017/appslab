/**
 * How hard a shop level is (spec v3.0, 05a). Values are starting points for playtests.
 */
import { product } from './catalog.ts';
import type { Trip } from './recipes.ts';

export interface Difficulty {
  /** Most kinds of products on a neighbour's list. */
  maxKinds: number;
  /** How full the shop is (0..1) and how much of it is props. */
  fill: number;
  decor: number;
  /** Share of look-alike products (same aisle). */
  similar: number;
  /** Space between neighbours (negative = overlapping). */
  gap: number;
  /** Smallest visible share of a target, and its smallest visible run at no zoom (scene units). */
  minVisible: number;
  minTouch: number;
  /** Products on sale in the shop. */
  promos: number;
}

/**
 * The shop is full from the start (a hidden object scene, owner's notes 2026-11-30); later levels add longer
 * lists, more look-alikes, more overlap and products hidden deeper. Time comes in a later phase.
 */
export function difficulty(level: number): Difficulty {
  if (level <= 2) return { maxKinds: 3, fill: 0.85, decor: 0.35, similar: 0.3, gap: -0.04, minVisible: 0.55, minTouch: 70, promos: 3 };
  if (level <= 5) return { maxKinds: 4, fill: 0.95, decor: 0.35, similar: 0.45, gap: -0.08, minVisible: 0.5, minTouch: 64, promos: 4 };
  if (level <= 10) return { maxKinds: 6, fill: 1, decor: 0.4, similar: 0.6, gap: -0.12, minVisible: 0.42, minTouch: 56, promos: 5 };
  return { maxKinds: 6, fill: 1, decor: 0.45, similar: 0.7, gap: -0.16, minVisible: 0.35, minTouch: 50, promos: 6 };
}

/** Basics a neighbour is likely to have at home: these leave the list first. */
const STAPLES = ['pantry', 'drinks'] as const;

/**
 * A neighbour's list cut to `maxKinds`: they already have the basics at home ("flour and sugar I have"),
 * so the story stays the same and early levels have short lists.
 */
export function trimTrip(trip: Trip, maxKinds: number): Trip {
  const ids = Object.keys(trip.list);
  if (trip.kind !== 'neighbor' || ids.length <= maxKinds) return trip;
  const staples = ids.filter((id) => (STAPLES as readonly string[]).includes(product(id).category));
  const rest = ids.filter((id) => !staples.includes(id)).reverse();
  const drop: string[] = [];
  for (const id of [...staples, ...rest]) {
    if (ids.length - drop.length <= maxKinds) break;
    drop.push(id);
  }
  const list = Object.fromEntries(Object.entries(trip.list).filter(([id]) => !drop.includes(id)));
  return { ...trip, list, has: [...(trip.has ?? []), ...drop] };
}
