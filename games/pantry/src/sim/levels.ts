/**
 * Bags that are fair with real physics: the grid planner proves a level fits, then the items are dropped in
 * the planner's order into the physical bag (with its spare row) and everything has to end up inside.
 * Grid plans can leave an L-shaped item hanging over a gap, which a rigid grid allows but gravity does not.
 */
import { Rng } from '@funfactory/core';
import { PhysicsBag } from './bag-physics.ts';
import { autoPack, BAG_SIZES, levelFor, makeLevel, type PackLevel } from './packing.ts';
import { bounds } from './shape.ts';

/** Spare rows above the planned height in the physical bag. */
export const SLACK_ROWS = 1;

export function fitsPhysically(level: PackLevel): boolean {
  const plan = autoPack(level);
  if (!plan) return false;
  const bag = new PhysicsBag(level.bagW, level.bagH + SLACK_ROWS);
  const steps = (s: number) => {
    for (let t = 0; t < s; t += 1 / 60) bag.step(1 / 60);
  };
  for (const p of [...plan.placed.values()].sort((a, b) => a.uid - b.uid)) {
    const b = bounds(p.shape);
    bag.add(p.uid, p.id, p.turns, p.x + b.w / 2, -b.h / 2 - 0.1);
    steps(1.2);
  }
  steps(1);
  return [...bag.items.values()].every((i) => bag.inside(i.uid));
}

/** A practice bag that fits on the grid and in physics. */
export function fairLevel(index: number, seed: number): PackLevel {
  const rng = new Rng(seed);
  let level = makeLevel(index, rng);
  for (let attempt = 0; attempt < 20 && !fitsPhysically(level); attempt++) level = makeLevel(index, rng);
  return level;
}

/** The smallest fair bag for what was bought. */
export function fairLevelFor(items: readonly string[]): PackLevel {
  for (let from = 0; from < BAG_SIZES.length; from++) {
    const level = levelFor(items, 0, from);
    if (fitsPhysically(level)) return level;
  }
  return levelFor(items, 0, BAG_SIZES.length - 1);
}
