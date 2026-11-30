import { describe, expect, it } from 'vitest';
import { Rng } from '@appslab/core';
import { difficulty, trimTrip } from './difficulty.ts';
import { neighborTrip, NEIGHBORS, selfTrip } from './recipes.ts';
import { LAYOUTS } from './layouts.ts';
import { shopPromos } from './promos.ts';
import { basketReceipt } from './shop.ts';
import { price } from './prices.ts';
import { basketOf, placeLevel, progress, putBack, type SceneLayout, solvable, visibility } from './scene.ts';

/** A plain test shop: two double shelves, a crate with a front side, hooks. */
const TEST: SceneLayout = {
  id: 'test',
  background: 'bg/shop',
  width: 720,
  height: 1260,
  surfaces: [
    { id: 'hooks', zone: 'hook', x1: 60, x2: 660, y: 200, scale: 0.8, z: 0 },
    { id: 'shelf1', zone: 'shelf', x1: 40, x2: 680, y: 450, scale: 0.8, z: 1, rows: 2 },
    { id: 'shelf2', zone: 'shelf', x1: 40, x2: 680, y: 600, scale: 0.8, z: 2, rows: 2 },
    { id: 'counter', zone: 'counter', x1: 40, x2: 680, y: 760, scale: 0.85, z: 3 },
  ],
  holders: [{ id: 'crate', art: 'ho/crate', zone: 'crate', x: 360, y: 960, w: 300, h: 150, front: 0.5, inside: 30, inset: 20, scale: 0.85, z: 4 }],
  fixtures: [],
};

const paramsFor = (level: number, targets: Record<string, number>) => {
  const d = difficulty(level);
  return { targets, fill: d.fill, decor: d.decor, similar: d.similar, gap: d.gap, minVisible: d.minVisible, minTouch: d.minTouch };
};

describe('hidden object scene', () => {
  for (const layout of [TEST, ...LAYOUTS]) {
    it(`${layout.id}: every level is solvable without hints, over many seeds`, () => {
      for (let seed = 1; seed <= 200; seed++) {
        const level = 1 + (seed % 12);
        const trip = trimTrip(neighborTrip(NEIGHBORS[seed % NEIGHBORS.length]!), difficulty(level).maxKinds);
        const params = paramsFor(level, trip.list);
        const objects = placeLevel(layout, params, new Rng(seed));
        for (const [id, k] of Object.entries(trip.list)) expect(objects.filter((o) => o.item === id && o.role === 'target')).toHaveLength(k);
        expect(solvable(layout, objects, params)).toBe(true);
        expect(new Set(objects.map((o) => o.id)).size).toBe(objects.length);
      }
    });

    it(`${layout.id}: the shop is full, not a display of a few products`, () => {
      const objects = placeLevel(layout, paramsFor(1, { apples: 2, eggs: 1, butter: 1 }), new Rng(3));
      expect(objects.length).toBeGreaterThanOrEqual(layout === TEST ? 30 : 28);
      expect(objects.some((o) => o.role === 'decor')).toBe(true);
      expect(objects.some((o) => o.back)).toBe(true);
    });

    it(`${layout.id}: shopping for yourself with two recipes still fits every pack`, () => {
      const ids = ['applePie', 'tomatoSoup', 'potatoPancakes', 'spaghetti', 'pancakes'];
      for (let i = 0; i < ids.length; i++)
        for (let j = i + 1; j < ids.length; j++) {
          const trip = selfTrip([ids[i]!, ids[j]!]);
          const objects = placeLevel(layout, paramsFor(3, trip.list), new Rng(i * 10 + j));
          for (const [id, k] of Object.entries(trip.list)) expect(objects.filter((o) => o.item === id && o.role === 'target')).toHaveLength(k);
        }
    });
  }

  it('some targets are partly hidden on harder levels, but never fully', () => {
    let partly = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const params = paramsFor(8, { apples: 2, eggs: 1, butter: 1, milk: 1, flour: 1 });
      const objects = placeLevel(TEST, params, new Rng(seed));
      for (const o of objects.filter((x) => x.role === 'target')) {
        const v = visibility(o, objects, TEST);
        expect(v.share).toBeGreaterThanOrEqual(params.minVisible);
        if (v.share < 0.95) partly++;
      }
    }
    expect(partly).toBeGreaterThan(30);
  });

  it('early levels have short lists, the neighbour has the basics at home', () => {
    const pie = neighborTrip(NEIGHBORS.find((n) => n.recipe === 'applePie')!);
    const short = trimTrip(pie, difficulty(1).maxKinds);
    expect(Object.keys(short.list)).toEqual(['apples', 'butter', 'eggs']);
    expect(short.has).toEqual(['flour', 'sugar', 'cinnamon']);
    const self = selfTrip(['applePie']);
    expect(trimTrip(self, 3)).toBe(self);
  });

  it('the basket is what was taken; putting back returns the last pack of that product', () => {
    const objects = placeLevel(TEST, paramsFor(1, { apples: 2, eggs: 1 }), new Rng(9));
    const apples = objects.filter((o) => o.item === 'apples' && o.role === 'target').map((o) => o.id);
    const egg = objects.find((o) => o.item === 'eggs' && o.role === 'target')!.id;
    let taken = [apples[0]!, egg, apples[1]!];
    expect(basketOf(objects, taken)).toEqual({ apples: 2, eggs: 1 });
    expect(progress(basketOf(objects, taken), { apples: 2, eggs: 1 })).toEqual({ found: 3, total: 3 });
    taken = putBack(objects, taken, 'apples');
    expect(taken).toEqual([apples[0], egg]);
    expect(putBack(objects, taken, 'milk')).toEqual(taken);
  });

  it('the same seed gives the same scene (a restart shows the same shop)', () => {
    const p = paramsFor(3, { apples: 1, milk: 1, bread: 1 });
    expect(placeLevel(TEST, p, new Rng(42))).toEqual(placeLevel(TEST, p, new Rng(42)));
  });

  it('promotions come from the whole shop and show on the receipt', () => {
    const promos = shopPromos(new Rng(1), ['milk', 'eggs', 'flour', 'apples', 'tea'], 3);
    expect(promos).toHaveLength(3);
    const leaflet = [{ product: 'tea', discount: 0.3, leaflet: true }];
    expect(shopPromos(new Rng(1), ['milk', 'tea'], 1, leaflet).find((p) => p.product === 'tea')?.leaflet).toBe(true);
    const r = basketReceipt({ milk: 2, eggs: 1 }, [{ product: 'milk', discount: 0.2, leaflet: false }]);
    expect(r.saved).toBe(2 * (price('milk') - Math.round(price('milk') * 0.8)));
    expect(r.total).toBe(2 * Math.round(price('milk') * 0.8) + price('eggs'));
  });
});
