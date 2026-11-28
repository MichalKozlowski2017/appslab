import { Rng } from '@funfactory/core';
import { describe, expect, it } from 'vitest';
import { PRODUCT_IDS } from './catalog.ts';
import { Hunt, TRIP_SECONDS } from './hunt.ts';
import { dictionaries } from './i18n.ts';
import { autoPack, levelFor, stars } from './packing.ts';
import { price } from './prices.ts';
import { listCost, listItems, MAX_RECIPES, NEIGHBORS, neighborOfDay, neighborTrip, RECIPES, recipe, selfTrip, shoppingList } from './recipes.ts';

const PL = dictionaries.pl!;

describe('recipes', () => {
  it('use only catalog products and have names', () => {
    for (const r of RECIPES) {
      expect(PL[`recipe_${r.id}`], r.id).toBeTruthy();
      for (const id of Object.keys(r.ingredients)) expect(PRODUCT_IDS).toContain(id);
    }
    for (const n of NEIGHBORS) {
      expect(PL[`neighbor_${n.id}`], n.id).toBeTruthy();
      expect(PL[`request_${n.id}`], n.id).toBeTruthy();
      expect(PL[`for_${n.id}`], n.id).toBeTruthy();
      expect(() => recipe(n.recipe)).not.toThrow();
    }
  });

  it('the apple pie list comes from the apple pie recipe', () => {
    const trip = neighborTrip(NEIGHBORS.find((n) => n.recipe === 'applePie')!);
    expect(trip.needs).toEqual(recipe('applePie').ingredients);
    expect(trip.list).toEqual({ apples: 2, flour: 1, butter: 1, sugar: 1, eggs: 1, cinnamon: 1 });
    expect(listCost(trip.list)).toBe(Object.entries(trip.list).reduce((s, [id, n]) => s + price(id) * n, 0));
  });

  it('portions of shared ingredients add up, packs round up', () => {
    const list = shoppingList(['applePie', 'brownie']);
    expect(list.eggs).toBe(1); // 3 + 3 of 10
    expect(list.butter).toBe(1); // 2 + 2 of 4
    expect(list.flour).toBe(1); // 2 + 1 of 4
    expect(list.apples).toBe(2); // 6 of 4
    expect(shoppingList(['applePie', 'scrambledEggs', 'pancakes']).eggs).toBe(1); // 8 of 10
  });

  it('neighbours take turns', () => {
    expect(neighborOfDay(0)).not.toBe(neighborOfDay(1));
    expect(neighborOfDay(NEIGHBORS.length)).toBe(neighborOfDay(0));
  });

  it('any pair of recipes fits a shelf and a bag', () => {
    for (const a of RECIPES) {
      for (const b of RECIPES) {
        if (a.id >= b.id) continue;
        const trip = selfTrip([a.id, b.id].slice(0, MAX_RECIPES));
        expect(Object.keys(trip.list).length).toBeLessThanOrEqual(12);
        const items = listItems(trip.list);
        const level = levelFor(items);
        expect(stars(autoPack(level)!, items.length), `${a.id}+${b.id}`).toBe(3);
      }
    }
  });
});

describe('shopping trip', () => {
  const list = shoppingList(['applePie']);

  it('puts every list item on the shelf', () => {
    const hunt = new Hunt(new Rng(1), { startLevel: 0, autoRamp: false, list });
    for (const id of Object.keys(list)) expect(hunt.slots.some((s) => s.product === id)).toBe(true);
    expect(hunt.slots).toHaveLength(9);
  });

  it('buys at the regular price without a promo and ends when the list is done', () => {
    const hunt = new Hunt(new Rng(2), { startLevel: 0, autoRamp: false, list });
    const apples = hunt.slots.find((s) => s.product === 'apples')!;
    expect(hunt.tap(apples.index).type).toBe('buy');
    expect(hunt.need.get('apples')).toBe(1);
    hunt.tap(apples.index);
    expect(hunt.tap(apples.index).type).toBe('alreadyHave');
    for (const id of Object.keys(list)) if (id !== 'apples') hunt.tap(hunt.slots.find((s) => s.product === id)!.index);
    expect(hunt.ended).toBe(true);
    const r = hunt.receipt();
    expect(r.lines).toHaveLength(Object.values(list).reduce((a, b) => a + b, 0));
    expect(r.saved).toBe(0);
    expect(r.lines.every((l) => !l.checkout)).toBe(true);
  });

  it('a promo buys cheaper', () => {
    const hunt = new Hunt(new Rng(3), { startLevel: 0, autoRamp: false, list });
    for (let i = 0; i < 1200; i++) {
      hunt.step(1 / 60);
      const slot = hunt.slots.find((s) => s.deal && hunt.list.includes(s.product));
      if (slot) {
        expect(hunt.tap(slot.index).type).toBe('grab');
        expect(hunt.receipt().saved).toBeGreaterThan(0);
        return;
      }
    }
    throw new Error('no promo for the list');
  });

  it('what is missing at the end is bought at the checkout', () => {
    const hunt = new Hunt(new Rng(4), { startLevel: 0, autoRamp: false, list });
    for (let t = 0; t < TRIP_SECONDS + 1; t += 1 / 60) hunt.step(1 / 60);
    expect(hunt.ended).toBe(true);
    const r = hunt.receipt();
    expect(r.lines).toHaveLength(Object.values(list).reduce((a, b) => a + b, 0));
    expect(r.lines.every((l) => l.checkout && l.paid === l.regular)).toBe(true);
  });

  it('temptations cannot be bought', () => {
    const hunt = new Hunt(new Rng(5), { startLevel: 0, autoRamp: false, list });
    const decoy = hunt.slots.find((s) => !(s.product in list))!;
    expect(hunt.tap(decoy.index).type).toBe('notOnList');
  });
});
