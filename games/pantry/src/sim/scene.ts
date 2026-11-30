/**
 * The Hidden Object shop (spec v3.0, owner's notes 2026-11-30): a painted interior without goods, filled by a
 * seeded generator with many objects: products to find, look-alike products, and props that are not for sale.
 * Shelves have a back row (smaller, deeper) partly hidden by the front row; crates and baskets hide the lower
 * part of what is inside; herbs and pans hang from hooks. Targets are never fully hidden: every needed pack is
 * visible enough to be found and touched (with zoom on the hardest levels), so a level never needs a hint.
 *
 * Pure TS: the scene layer turns objects into sprites, tests check the guarantees over many seeds.
 */
import type { Rng } from '@appslab/core';
import { product, PRODUCT_IDS } from './catalog.ts';
import { DECOR, type Decor } from './decor.ts';

export type Zone = 'shelf' | 'crate' | 'basket' | 'counter' | 'hook' | 'floor';

/** A surface objects stand on (or hooks they hang from): a horizontal segment in scene units. */
export interface Surface {
  id: string;
  zone: Zone;
  x1: number;
  x2: number;
  /** Where objects stand (their bottom edge); for hooks, where they hang from (their top edge). */
  y: number;
  /** Object size here (1 = PRODUCT_SIZE). */
  scale: number;
  /** Drawing depth of the surface: higher is in front. */
  z: number;
  /** Two rows: a deeper back row, partly hidden by the front one. */
  rows?: 1 | 2;
}

/** A crate or basket standing in the scene: goods go inside, its front side hides their lower part. */
export interface Holder {
  id: string;
  art: string;
  zone: 'crate' | 'basket';
  /** Bottom centre and size of the picture (scene units). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Share of the picture height, from the bottom, drawn in front of the goods. */
  front: number;
  /** Where goods inside stand, above the holder's bottom edge. */
  inside: number;
  /** Space kept free on each side inside. */
  inset: number;
  scale: number;
  z: number;
}

/** A fixed prop of the layout (a bell on the counter): reacts to touch, never bought. */
export interface Fixture {
  id: string;
  art: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}

export interface SceneLayout {
  id: string;
  /** Background art (group/item in the art manifest). */
  background: string;
  width: number;
  height: number;
  surfaces: readonly Surface[];
  holders: readonly Holder[];
  fixtures: readonly Fixture[];
}

/** Box side of a product picture at scale 1 (scene units). */
export const PRODUCT_SIZE = 120;

export interface LevelParams {
  /** Products to find and how many packs of each. */
  targets: Record<string, number>;
  /** How full the shop is: share of the free room filled with other products and props, 0..1. */
  fill: number;
  /** Share of the filling that is props (not for sale). */
  decor: number;
  /** Share of other products from the targets' aisles (look-alikes), 0..1. */
  similar: number;
  /** Space between neighbours as a share of an object (negative = overlapping). */
  gap: number;
  /** Smallest visible share of each target, 0..1. */
  minVisible: number;
  /** Smallest visible run of a target each way, in scene units at no zoom. */
  minTouch: number;
}

export interface SceneObject {
  /** Unique in the level (`o3`), stable for the save. */
  id: string;
  role: 'target' | 'distractor' | 'decor';
  /** Product id (targets and distractors) or prop id (decor). */
  item: string;
  surface: string;
  /** Bottom centre in scene units (top centre for hanging props). */
  x: number;
  y: number;
  scale: number;
  rotation: number;
  /** Drawing depth: higher is in front. */
  z: number;
  hangs: boolean;
  /** In the back row of a shelf (drawn a little darker). */
  back: boolean;
}

/** A product's natural size: small jars and boxes are smaller than sacks and melons (from its packing shape). */
export function sizeOf(id: string): number {
  const cells = product(id).shape.length;
  return cells <= 1 ? 0.86 : cells === 2 ? 1 : 1.1;
}

const LOOSE = ['produce', 'bakery'];

function productFits(id: string, zone: Zone): boolean {
  if (zone === 'hook' || zone === 'floor') return false;
  const loose = LOOSE.includes(product(id).category);
  return zone === 'crate' || zone === 'basket' ? loose : true;
}

/** One row of goods on a surface (or inside a holder). */
interface Row {
  id: string;
  zone: Zone;
  x1: number;
  x2: number;
  y: number;
  scale: number;
  z: number;
  back: boolean;
  hooks: boolean;
  /** Extra space between neighbours here (the front row of a deep shelf leaves gaps to see through). */
  spread: number;
}

function rowsOf(layout: SceneLayout): Row[] {
  const rows: Row[] = [];
  for (const s of layout.surfaces) {
    const hooks = s.zone === 'hook';
    if (s.rows === 2) {
      // The back row stands a little deeper: smaller and higher, behind the front row.
      // The back row peeks out above and between the front row (which keeps gaps).
      rows.push({ id: `${s.id}:back`, zone: s.zone, x1: s.x1 + 6, x2: s.x2 - 6, y: s.y - 12, scale: s.scale * 0.86, z: s.z, back: true, hooks, spread: 0 });
      rows.push({ id: `${s.id}:front`, zone: s.zone, x1: s.x1, x2: s.x2, y: s.y + 4, scale: s.scale, z: s.z + 0.5, back: false, hooks, spread: 0.45 });
    } else rows.push({ id: s.id, zone: s.zone, x1: s.x1, x2: s.x2, y: s.y, scale: s.scale, z: s.z, back: false, hooks, spread: 0 });
  }
  for (const h of layout.holders) {
    rows.push({ id: h.id, zone: h.zone, x1: h.x - h.w / 2 + h.inset, x2: h.x + h.w / 2 - h.inset, y: h.y - h.inside, scale: h.scale, z: h.z + 0.1, back: false, hooks: false, spread: 0 });
  }
  return rows;
}

interface Item {
  item: string;
  role: SceneObject['role'];
  size: number;
  hangs: boolean;
}

/**
 * Places a level. Tries with fresh randomness until every target is visible enough; failed tries make the
 * shop a little emptier, and the last resort keeps only the targets, so the game never stops.
 */
export function placeLevel(layout: SceneLayout, params: LevelParams, rng: Rng): SceneObject[] {
  let fill = params.fill;
  let gap = params.gap;
  let last: SceneObject[] | null = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const objects = tryPlace(layout, { ...params, fill, gap }, rng);
    if (objects && solvable(layout, objects, params)) return objects;
    if (objects) last = objects;
    if (attempt % 5 === 4) {
      if (fill > 0.2) fill -= 0.1;
      else gap = Math.max(-0.3, gap - 0.1);
    }
  }
  return last ?? tryPlace(layout, { ...params, fill: 0, gap: -0.3 }, rng) ?? [];
}

function tryPlace(layout: SceneLayout, params: LevelParams, rng: Rng): SceneObject[] | null {
  const rows = rowsOf(layout);
  const width = (r: Row) => r.x2 - r.x1;
  const used = new Map<string, number>();
  const content = new Map<string, Item[]>();
  const step = (r: Row, it: Item) => PRODUCT_SIZE * r.scale * it.size * (1 + params.gap + r.spread);
  const fits = (r: Row, it: Item) => (used.get(r.id) ?? 0) + step(r, it) <= width(r) + 1;
  const put = (r: Row, it: Item) => {
    used.set(r.id, (used.get(r.id) ?? 0) + step(r, it));
    content.set(r.id, [...(content.get(r.id) ?? []), it]);
  };

  // 1. Targets first: every pack gets a place (two packs of one product side by side when possible).
  const targets = rng.shuffle(Object.entries(params.targets));
  for (const [id, n] of targets) {
    const it: Item = { item: id, role: 'target', size: sizeOf(id), hangs: false };
    // Deep in a shelf (back row) only on harder levels, where targets may be half hidden.
    const options = rng.shuffle(rows.filter((r) => productFits(id, r.zone) && (!r.back || params.minVisible < 0.5)));
    let first: Row | undefined;
    for (let k = 0; k < n; k++) {
      const r = first && fits(first, it) ? first : options.find((o) => fits(o, it));
      if (!r) return null;
      put(r, it);
      first ??= r;
    }
  }

  // 2. Fill the rest of the room with other products (look-alikes first) and props.
  const targetIds = Object.keys(params.targets);
  const cats = new Set(targetIds.map((id) => product(id).category));
  const others = PRODUCT_IDS.filter((id) => !targetIds.includes(id));
  const near = others.filter((id) => cats.has(product(id).category));
  const far = others.filter((id) => !cats.has(product(id).category));
  const decorCount = new Map<string, number>();
  const pickProduct = (zone: Zone): Item | null => {
    const pool = (rng.chance(params.similar) ? near : far).filter((id) => productFits(id, zone));
    const list = pool.length ? pool : others.filter((id) => productFits(id, zone));
    if (!list.length) return null;
    const id = list[rng.int(0, list.length - 1)]!;
    return { item: id, role: 'distractor', size: sizeOf(id), hangs: false };
  };
  const pickDecor = (zone: Zone): Item | null => {
    const list = DECOR.filter((d: Decor) => d.zones.includes(zone) && (decorCount.get(d.id) ?? 0) < (d.max ?? 99));
    if (!list.length) return null;
    const d = list[rng.int(0, list.length - 1)]!;
    decorCount.set(d.id, (decorCount.get(d.id) ?? 0) + 1);
    return { item: d.id, role: 'decor', size: d.size, hangs: !!d.hangs };
  };
  for (const r of rows) {
    const goal = width(r) * params.fill;
    for (let guard = 0; guard < 40 && (used.get(r.id) ?? 0) < goal; guard++) {
      const propOnly = r.hooks || r.zone === 'floor';
      const pick = propOnly ? pickDecor(r.zone) : ((rng.chance(params.decor) ? pickDecor(r.zone) : null) ?? pickProduct(r.zone));
      if (!pick || !fits(r, pick)) break;
      put(r, pick);
    }
  }

  // 3. Lay every row out: natural sizes, uneven spacing, packs of one product together, now and then a lean.
  const objects: SceneObject[] = [];
  let n = 0;
  for (const r of rows) {
    const list = content.get(r.id);
    if (!list) continue;
    const grouped = groupSame(rng.shuffle(list));
    const sizes = grouped.map((it) => r.scale * it.size * rng.range(0.92, 1.06));
    const gaps = grouped.map((it, i) => (i > 0 && grouped[i - 1]!.item === it.item ? -0.1 + r.spread : params.gap + r.spread + rng.range(-0.08, 0.1)));
    const widths = sizes.map((k, i) => PRODUCT_SIZE * k * (1 + gaps[i]!));
    const total = widths.reduce((a, b) => a + b, 0);
    const fit = Math.min(1, width(r) / total);
    let x = r.x1 + rng.range(0, Math.max(0, width(r) - total * fit));
    grouped.forEach((it, i) => {
      const w = widths[i]! * fit;
      const lean = it.hangs ? rng.range(-0.05, 0.05) : rng.chance(0.25) ? rng.range(-0.14, 0.14) : rng.range(-0.03, 0.03);
      objects.push({
        id: `o${n++}`,
        role: it.role,
        item: it.item,
        surface: r.id,
        x: x + w / 2,
        y: r.y + (it.hangs ? rng.range(-4, 10) : rng.range(-2, 3)),
        scale: sizes[i]! * Math.min(1, fit + 0.1),
        rotation: lean,
        // Within a row, alternate a little so neighbours overlap both ways.
        z: r.z * 1000 + i * 2 + (rng.chance(0.5) ? 1 : 0),
        hangs: it.hangs,
        back: r.back,
      });
      x += w;
    });
  }
  return objects;
}

function groupSame<T extends { item: string }>(list: T[]): T[] {
  const out: T[] = [];
  for (const it of list) {
    const at = out.findIndex((o) => o.item === it.item);
    if (at >= 0) out.splice(at + 1, 0, it);
    else out.push(it);
  }
  return out;
}

/** Box of an object in scene units (its picture fits in a square; hanging ones go down from their hook). */
export function boxOf(o: { x: number; y: number; scale: number; hangs?: boolean }): { x: number; y: number; w: number; h: number } {
  const s = PRODUCT_SIZE * o.scale;
  return { x: o.x - s / 2, y: o.hangs ? o.y : o.y - s, w: s, h: s };
}

/** Drawing depth: higher is in front. */
export const depth = (o: { z: number }): number => o.z;

/** The parts of the scene in front of an object: other objects, the fronts of holders, fixtures. */
function frontOf(obj: SceneObject, all: readonly SceneObject[], layout: SceneLayout, taken: ReadonlySet<string>): { x: number; y: number; w: number; h: number }[] {
  const front = all.filter((o) => o !== obj && !taken.has(o.id) && o.z > obj.z).map(boxOf);
  for (const h of layout.holders) if (h.z * 1000 + 900 > obj.z) front.push({ x: h.x - h.w / 2, y: h.y - h.h * h.front, w: h.w, h: h.h * h.front });
  for (const f of layout.fixtures) if (f.z * 1000 > obj.z) front.push({ x: f.x - f.w / 2, y: f.y - f.h, w: f.w, h: f.h });
  return front;
}

/**
 * Share of an object's box not hidden by what is in front of it, and the largest visible run across and down
 * (to check a finger fits). Estimated on a grid of points over the middle of the picture.
 */
export function visibility(obj: SceneObject, all: readonly SceneObject[], layout: SceneLayout, taken: ReadonlySet<string> = new Set()): { share: number; across: number; down: number } {
  const b = boxOf(obj);
  const front = frontOf(obj, all, layout, taken);
  const N = 12;
  const grid: boolean[][] = [];
  let free = 0;
  for (let j = 0; j < N; j++) {
    const row: boolean[] = [];
    for (let i = 0; i < N; i++) {
      const px = b.x + b.w * (0.1 + (0.8 * (i + 0.5)) / N);
      const py = b.y + b.h * (0.1 + (0.8 * (j + 0.5)) / N);
      const seen = !front.some((f) => px >= f.x && px <= f.x + f.w && py >= f.y && py <= f.y + f.h);
      row.push(seen);
      if (seen) free++;
    }
    grid.push(row);
  }
  const cell = (b.w * 0.8) / N;
  let across = 0;
  let down = 0;
  for (let j = 0; j < N; j++) {
    let run = 0;
    for (let i = 0; i < N; i++) {
      run = grid[j]![i] ? run + 1 : 0;
      across = Math.max(across, run);
    }
  }
  for (let i = 0; i < N; i++) {
    let run = 0;
    for (let j = 0; j < N; j++) {
      run = grid[j]![i] ? run + 1 : 0;
      down = Math.max(down, run);
    }
  }
  return { share: free / (N * N), across: across * cell, down: down * cell };
}

/** Every target can be seen and touched. */
export function solvable(layout: SceneLayout, objects: readonly SceneObject[], params: Pick<LevelParams, 'minVisible' | 'minTouch'>): boolean {
  return objects
    .filter((o) => o.role === 'target')
    .every((o) => {
      const v = visibility(o, objects, layout);
      const touch = Math.min(params.minTouch, PRODUCT_SIZE * o.scale * 0.6);
      return v.share >= params.minVisible && v.across >= touch && v.down >= touch * 0.75;
    });
}

/** The basket is what was taken off the scene: packs per product, in the order they were picked. */
export function basketOf(objects: readonly SceneObject[], taken: readonly string[]): Record<string, number> {
  const byId = new Map(objects.map((o) => [o.id, o]));
  const b: Record<string, number> = {};
  for (const id of taken) {
    const o = byId.get(id);
    if (o && o.role !== 'decor') b[o.item] = (b[o.item] ?? 0) + 1;
  }
  return b;
}

/** Putting one pack back: the last one taken of that product returns to its place. */
export function putBack(objects: readonly SceneObject[], taken: readonly string[], productId: string): string[] {
  const byId = new Map(objects.map((o) => [o.id, o]));
  for (let i = taken.length - 1; i >= 0; i--) {
    if (byId.get(taken[i]!)?.item === productId) return [...taken.slice(0, i), ...taken.slice(i + 1)];
  }
  return [...taken];
}

/** Progress shown at the top: packs from the list already in the basket, out of all the list needs. */
export function progress(basket: Record<string, number>, list: Record<string, number>): { found: number; total: number } {
  let found = 0;
  let total = 0;
  for (const [id, n] of Object.entries(list)) {
    total += n;
    found += Math.min(n, basket[id] ?? 0);
  }
  return { found, total };
}
