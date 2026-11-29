import { describe, expect, it } from 'vitest';
import { Rng } from '@funfactory/core';
import { neighborTrip, NEIGHBORS, selfTrip } from './recipes.ts';
import { price } from './prices.ts';
import { addToBasket, basketCost, basketCount, basketItems, basketReceipt, checkBasket, checkoutNote, SHELF_SIZE, shelfFor, takeFromBasket } from './shop.ts';

describe('shop', () => {
  it('the shelf holds everything a neighbour needs, plus other products, without repeats', () => {
    for (const n of NEIGHBORS) {
      const trip = neighborTrip(n);
      const shelf = shelfFor(trip, new Rng(7));
      expect(shelf).toHaveLength(SHELF_SIZE);
      expect(new Set(shelf).size).toBe(SHELF_SIZE);
      for (const id of Object.keys(trip.list)) expect(shelf).toContain(id);
    }
  });

  it('shopping for yourself puts every recipe product on the shelf', () => {
    const trip = selfTrip(['pancakes', 'tomatoSoup']);
    const shelf = shelfFor(trip, new Rng(3));
    for (const id of Object.keys(trip.needs)) expect(shelf).toContain(id);
  });

  it('one tap is one pack, and packs can be taken out again', () => {
    let b = addToBasket({}, 'milk');
    b = addToBasket(b, 'milk');
    b = addToBasket(b, 'eggs');
    expect(basketCount(b)).toBe(3);
    b = takeFromBasket(b, 'milk');
    b = takeFromBasket(b, 'eggs');
    expect(b).toEqual({ milk: 1 });
    expect(takeFromBasket(b, 'flour')).toEqual({ milk: 1 });
    expect(basketItems(addToBasket(b, 'flour', 2))).toEqual(['milk', 'flour', 'flour']);
    expect(basketCost(b)).toBe(price('milk'));
  });

  it('the check before paying is gentle and specific', () => {
    const list = { flour: 1, eggs: 1, apples: 2 };
    expect(checkoutNote(checkBasket({ flour: 1, eggs: 1, apples: 2 }, list))).toBeNull();
    expect(checkoutNote(checkBasket({ flour: 1, eggs: 1 }, list))).toEqual({ key: 'missingOne', n: 1 });
    expect(checkoutNote(checkBasket({ flour: 1 }, list))).toEqual({ key: 'missingMany', n: 2 });
    expect(checkoutNote(checkBasket({ flour: 1, eggs: 1, apples: 1 }, list))).toEqual({ key: 'shortSome', n: 1 });
    expect(checkoutNote(checkBasket({ flour: 1, eggs: 1, apples: 2, milk: 1 }, list))).toEqual({ key: 'extraSome', n: 1 });
  });

  it('the receipt has one line per pack at regular prices', () => {
    const r = basketReceipt({ milk: 2, eggs: 1 });
    expect(r.lines.map((l) => l.product)).toEqual(['milk', 'milk', 'eggs']);
    expect(r.total).toBe(price('milk') * 2 + price('eggs'));
    expect(r.saved).toBe(0);
  });
});
