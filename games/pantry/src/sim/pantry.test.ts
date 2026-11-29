import { Rng } from '@funfactory/core';
import { describe, expect, it } from 'vitest';
import { product } from './catalog.ts';
import { Hunt, MAX_PACKS } from './hunt.ts';
import { addPacks, check, consume, cornerShop, have, soonest, spoil, starterPantry, wasteValue, type Stock } from './pantry.ts';
import { price } from './prices.ts';
import { needsOf } from './recipes.ts';

describe('pantry', () => {
  it('a bought pack gives its portions and a best-before day', () => {
    const stock = addPacks([], ['eggs', 'eggs'], 5);
    expect(have(stock, 'eggs')).toBe(20);
    expect(stock[0]!.expires).toBe(5 + 3); // no fridge yet: eggs keep a quarter as long
    expect(addPacks([], ['eggs'], 5, ['fridge'])[0]!.expires).toBe(5 + product('eggs').keeps);
  });

  it('cooking takes the oldest first and leaves the rest', () => {
    const stock: Stock[] = [
      { product: 'eggs', portions: 2, expires: 3 },
      { product: 'eggs', portions: 10, expires: 12 },
    ];
    const r = consume(stock, { eggs: 3 });
    expect(r.missing).toEqual({});
    expect(r.stock).toEqual([{ product: 'eggs', portions: 9, expires: 12 }]);
  });

  it('reports what is missing', () => {
    const r = consume([{ product: 'flour', portions: 1, expires: 50 }], { flour: 2, butter: 1 });
    expect(r.missing).toEqual({ flour: 1, butter: 1 });
    expect(check([{ product: 'flour', portions: 1, expires: 50 }], { flour: 2 })).toEqual([{ product: 'flour', need: 2, have: 1, missing: 1 }]);
  });

  it('fresh things spoil, the waste has a price', () => {
    const stock: Stock[] = [
      { product: 'milk', portions: 2, expires: 1 },
      { product: 'sugar', portions: 4, expires: 365 },
    ];
    const r = spoil(stock, 2);
    expect(r.spoiled.map((s) => s.product)).toEqual(['milk']);
    expect(r.stock.map((s) => s.product)).toEqual(['sugar']);
    expect(wasteValue(r.spoiled)).toBe(Math.round((price('milk') * 2) / product('milk').pack));
    expect(spoil(stock, 1).spoiled).toEqual([]);
  });

  it('the corner shop sells whole packs at the regular price', () => {
    const r = cornerShop({ eggs: 2, apples: 5 });
    expect(r.items).toEqual(['eggs', 'apples', 'apples']);
    expect(r.cost).toBe(price('eggs') + 2 * price('apples'));
  });

  it('the starter pantry covers part of an apple pie, so remembering matters', () => {
    const lines = check(starterPantry(), needsOf(['applePie']));
    expect(lines.some((l) => l.missing === 0)).toBe(true);
    expect(lines.some((l) => l.missing > 0)).toBe(true);
    expect(soonest(starterPantry(), 'milk', 0)).toBe(1);
  });
});

describe('shopping for yourself', () => {
  it('anything can be bought, up to a few packs, and the player decides when to pay', () => {
    const hunt = new Hunt(new Rng(1), { startLevel: 0, autoRamp: false, free: { wanted: ['apples', 'butter'] } });
    const apples = hunt.slots.find((s) => s.product === 'apples')!;
    const decoy = hunt.slots.find((s) => s.product !== 'apples' && s.product !== 'butter')!;
    for (let i = 0; i < MAX_PACKS; i++) expect(['buy', 'grab']).toContain(hunt.tap(apples.index).type);
    expect(hunt.tap(apples.index).type).toBe('alreadyHave');
    expect(['buy', 'grab']).toContain(hunt.tap(decoy.index).type);
    expect(hunt.ended).toBe(false);
    hunt.checkout();
    expect(hunt.ended).toBe(true);
    expect(hunt.receipt().lines).toHaveLength(MAX_PACKS + 1);
  });
});
