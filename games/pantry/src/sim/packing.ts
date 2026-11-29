/**
 * Packing a shopping bag: a grid seen from the side. A dropped item falls straight down until it rests
 * on the bottom or on another item (like a real bag, nothing floats). Fragile items get crushed when
 * too much weight lies above them, so heavy things go in first and eggs on top.
 */
import type { Rng } from '@funfactory/core';
import { PRODUCTS, product } from './catalog.ts';
import { bounds, orientations, rotated, type Shape } from './shape.ts';

/** Weight above a fragile item (sum of the items stacked over it) that crushes it. */
export const CRUSH_LOAD = 3;

export interface Placed {
  uid: number;
  id: string;
  turns: number;
  shape: Shape;
  x: number;
  y: number;
}

export class Bag {
  readonly w: number;
  readonly h: number;
  /** uid per cell, 0 = empty. Index y * w + x. */
  private readonly grid: number[];
  readonly placed = new Map<number, Placed>();

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.grid = new Array<number>(w * h).fill(0);
  }

  at(x: number, y: number): number {
    if (x < 0 || x >= this.w || y >= this.h) return -1;
    if (y < 0) return 0;
    return this.grid[y * this.w + x] ?? -1;
  }

  /**
   * Resting row for a shape dropped at column `x` from above the bag, or null when it does not fit
   * (out of the sides, or it would stick out of the top).
   */
  dropRow(shape: Shape, x: number): number | null {
    const { w, h } = bounds(shape);
    if (x < 0 || x + w > this.w) return null;
    const free = (y: number) => shape.every(([cx, cy]) => this.at(x + cx, y + cy) === 0);
    let y = -h;
    while (free(y + 1) && y + 1 + h <= this.h) y++;
    if (y < 0) return null;
    return y;
  }

  place(uid: number, id: string, turns: number, x: number): Placed | null {
    const shape = rotated(product(id).shape, turns);
    const y = this.dropRow(shape, x);
    if (y === null) return null;
    const p: Placed = { uid, id, turns, shape, x, y };
    for (const [cx, cy] of shape) this.grid[(y + cy) * this.w + x + cx] = uid;
    this.placed.set(uid, p);
    return p;
  }

  /** An item can be taken out only when nothing rests directly on it. */
  canLift(uid: number): boolean {
    const p = this.placed.get(uid);
    if (!p) return false;
    return p.shape.every(([cx, cy]) => {
      const above = this.at(p.x + cx, p.y + cy - 1);
      return above === 0 || above === uid;
    });
  }

  remove(uid: number): void {
    const p = this.placed.get(uid);
    if (!p) return;
    for (const [cx, cy] of p.shape) this.grid[(p.y + cy) * this.w + p.x + cx] = 0;
    this.placed.delete(uid);
  }

  /** Items resting on top of this one, directly or through others. */
  above(uid: number): Set<number> {
    const out = new Set<number>();
    const visit = (u: number) => {
      const p = this.placed.get(u);
      if (!p) return;
      for (const [cx, cy] of p.shape) {
        const a = this.at(p.x + cx, p.y + cy - 1);
        if (a > 0 && a !== u && !out.has(a)) {
          out.add(a);
          visit(a);
        }
      }
    };
    visit(uid);
    return out;
  }

  load(uid: number): number {
    let sum = 0;
    for (const a of this.above(uid)) sum += product(this.placed.get(a)!.id).weight;
    return sum;
  }

  /** Fragile items under too much weight. */
  crushed(): number[] {
    return [...this.placed.values()].filter((p) => product(p.id).fragile && this.load(p.uid) >= CRUSH_LOAD).map((p) => p.uid);
  }

  get filled(): number {
    return this.grid.filter((c) => c > 0).length;
  }
}

export interface PackLevel {
  index: number;
  bagW: number;
  bagH: number;
  items: string[];
}

/** Stars: 3 = all packed and nothing crushed, 2 = one crushed, 1 = more. */
export function stars(bag: Bag, total: number): number {
  if (bag.placed.size < total) return 0;
  const crushed = bag.crushed().length;
  return crushed === 0 ? 3 : crushed === 1 ? 2 : 1;
}

/**
 * Greedy packer (the bot and the level check): heavy items first, fragile ones last, each in the
 * orientation and column that keeps the pile lowest. Returns the bag or null when something did not fit.
 */
export function autoPack(level: PackLevel): Bag | null {
  const bag = new Bag(level.bagW, level.bagH);
  const order = level.items
    .map((id, i) => ({ id, i, p: product(id) }))
    .sort((a, b) => Number(a.p.fragile) - Number(b.p.fragile) || b.p.weight - a.p.weight || b.p.shape.length - a.p.shape.length);
  let uid = 1;
  for (const { id } of order) {
    let best: { turns: number; x: number; score: number } | null = null;
    for (const turns of orientations(product(id).shape)) {
      const shape = rotated(product(id).shape, turns);
      for (let x = 0; x < bag.w; x++) {
        const y = bag.dropRow(shape, x);
        if (y === null) continue;
        // Prefer deep, flat placements: the top row of the item as low as possible, then fewer gaps under it.
        const holes = shape.filter(([cx, cy]) => !shape.some(([ox, oy]) => ox === cx && oy === cy + 1) && y + cy + 1 < bag.h && bag.at(x + cx, y + cy + 1) === 0).length;
        const score = -y * 10 + holes * 4;
        if (!best || score < best.score) best = { turns, x, score };
      }
    }
    if (!best) return null;
    bag.place(uid++, id, best.turns, best.x);
  }
  return bag;
}

/** Bag size and how full it should get, growing with the level. */
function levelSpec(index: number): { w: number; h: number; fill: number; fragile: number; big: number } {
  if (index < 2) return { w: 4, h: 5, fill: 0.7, fragile: 1, big: 1 };
  if (index < 5) return { w: 5, h: 5, fill: 0.76, fragile: 2, big: 1 };
  if (index < 9) return { w: 5, h: 6, fill: 0.8, fragile: 3, big: 2 };
  return { w: 5, h: 6, fill: 0.86, fragile: 3, big: 2 };
}

/** Items of four cells or more. */
const isBig = (id: string) => product(id).shape.length >= 4;

/** A level the greedy packer can finish with three stars, so every bag is solvable. */
export function makeLevel(index: number, rng: Rng): PackLevel {
  const spec = levelSpec(index);
  const fragile = PRODUCTS.filter((p) => p.fragile);
  const sturdy = PRODUCTS.filter((p) => !p.fragile);
  for (let attempt = 0; attempt < 200; attempt++) {
    const target = Math.round(spec.w * spec.h * (spec.fill - Math.min(attempt, 60) * 0.004));
    const items: string[] = [];
    let cells = 0;
    // Every product at most once and only a few big ones, so a bag is a varied little puzzle.
    const fits = (id: string) => !items.includes(id) && (!isBig(id) || items.filter(isBig).length < spec.big);
    let guard = 0;
    while (items.length < spec.fragile && guard++ < 100) {
      const p = rng.pick(fragile);
      if (!fits(p.id)) continue;
      items.push(p.id);
      cells += p.shape.length;
    }
    guard = 0;
    while (cells < target && guard++ < 200) {
      const p = rng.pick(sturdy);
      if (cells + p.shape.length > target + 1 || !fits(p.id)) continue;
      items.push(p.id);
      cells += p.shape.length;
    }
    const level: PackLevel = { index, bagW: spec.w, bagH: spec.h, items: rng.shuffle(items) };
    const bag = autoPack(level);
    if (bag && stars(bag, items.length) === 3) return level;
  }
  // Practically unreachable: a tiny safe level.
  return { index, bagW: spec.w, bagH: spec.h, items: ['potatoes', 'milk', 'eggs'] };
}

/** Bag sizes from small to large, for packing what was actually bought. */
export const BAG_SIZES: readonly [number, number][] = [
  [4, 4],
  [4, 5],
  [5, 5],
  [5, 6],
  [5, 7],
  [6, 7],
  [6, 8],
];

/**
 * The smallest bag that the greedy packer fills perfectly with these items, so the player's own shopping is
 * always a fair puzzle. Never fuller than 90%, so there is room to breathe.
 */
export function levelFor(items: readonly string[], index = 0, from = 0): PackLevel {
  const cells = items.reduce((s, id) => s + product(id).shape.length, 0);
  for (const [w, h] of BAG_SIZES.slice(from)) {
    if (cells > w * h * 0.9) continue;
    const level: PackLevel = { index, bagW: w, bagH: h, items: [...items] };
    const bag = autoPack(level);
    if (bag && stars(bag, items.length) === 3) return level;
  }
  const [w, h] = BAG_SIZES[BAG_SIZES.length - 1]!;
  return { index, bagW: w, bagH: h, items: [...items] };
}
