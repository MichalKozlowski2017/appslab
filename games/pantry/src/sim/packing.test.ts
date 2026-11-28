import { Rng } from '@funfactory/core';
import { describe, expect, it } from 'vitest';
import { PRODUCTS } from './catalog.ts';
import { autoPack, Bag, makeLevel, stars } from './packing.ts';
import { bounds, orientations, rotated } from './shape.ts';

describe('shapes', () => {
  it('rotates a domino and an L', () => {
    expect(rotated([[0, 0], [1, 0]], 1)).toEqual([[0, 0], [0, 1]]);
    expect(bounds(rotated([[0, 0], [0, 1], [1, 1]], 1))).toEqual({ w: 2, h: 2 });
    expect(orientations([[0, 0], [1, 0], [0, 1], [1, 1]])).toEqual([0]);
    expect(orientations([[0, 0], [1, 0]])).toEqual([0, 1]);
    expect(orientations([[0, 0], [0, 1], [1, 1]])).toHaveLength(4);
  });
});

describe('bag', () => {
  it('drops items to the bottom and stacks them', () => {
    const bag = new Bag(4, 5);
    const a = bag.place(1, 'potatoes', 0, 0)!;
    expect(a.y).toBe(3);
    const b = bag.place(2, 'eggs', 0, 1)!;
    expect(b.y).toBe(2);
    expect(bag.canLift(1)).toBe(false);
    expect(bag.canLift(2)).toBe(true);
  });

  it('refuses items that stick out of the top or the sides', () => {
    const bag = new Bag(2, 2);
    expect(bag.place(1, 'potatoes', 0, 0)).not.toBeNull();
    expect(bag.place(2, 'butter', 0, 0)).toBeNull();
    expect(new Bag(2, 4).place(1, 'baguette', 0, 0)).toBeNull();
  });

  it('crushes fragile items under heavy ones', () => {
    const bag = new Bag(4, 6);
    bag.place(1, 'eggs', 0, 0);
    bag.place(2, 'flour', 0, 0);
    expect(bag.crushed()).toEqual([1]);
    const safe = new Bag(4, 6);
    safe.place(1, 'flour', 0, 0);
    safe.place(2, 'eggs', 0, 0);
    expect(safe.crushed()).toEqual([]);
  });

  it('counts weight through a stack', () => {
    const bag = new Bag(4, 6);
    bag.place(1, 'bread', 0, 0);
    bag.place(2, 'pasta', 0, 0);
    bag.place(3, 'rice', 0, 0);
    expect(bag.load(1)).toBe(3);
    expect(bag.crushed()).toEqual([1]);
  });

  it('frees cells when an item is taken out', () => {
    const bag = new Bag(4, 5);
    bag.place(1, 'milk', 0, 0);
    bag.remove(1);
    expect(bag.filled).toBe(0);
  });
});

describe('levels', () => {
  it('every generated bag can be packed perfectly', () => {
    for (let i = 0; i < 12; i++) {
      const level = makeLevel(i, new Rng(100 + i));
      const bag = autoPack(level);
      expect(bag).not.toBeNull();
      expect(stars(bag!, level.items.length)).toBe(3);
      expect(level.items.some((id) => PRODUCTS.find((p) => p.id === id)!.fragile)).toBe(true);
    }
  });

  it('bags get fuller with the level', () => {
    const fill = (i: number) => {
      const l = makeLevel(i, new Rng(7));
      return l.items.reduce((s, id) => s + PRODUCTS.find((p) => p.id === id)!.shape.length, 0) / (l.bagW * l.bagH);
    };
    expect(fill(10)).toBeGreaterThan(fill(0));
  });
});
