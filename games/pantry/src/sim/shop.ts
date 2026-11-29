/**
 * The calm shop (redesign v2.0, phase 1): no clock and no promos. The player remembers the list, picks
 * products off the shelves into a basket (one tap = one pack), can take things out again, and goes to the
 * checkout when ready. Before paying, a gentle check says what is missing; it never blocks the way.
 */
import type { Rng } from '@funfactory/core';
import { type Category, product, PRODUCT_IDS } from './catalog.ts';
import type { Receipt } from './hunt.ts';
import { price } from './prices.ts';
import type { Trip } from './recipes.ts';

/** Packs in the basket by product, in the order they went in. */
export type Basket = Record<string, number>;

export const SHELF_SIZE = 12;

/** Aisle order on the shelves, top to bottom. */
const AISLES: readonly Category[] = ['bakery', 'produce', 'dairy', 'meat', 'pantry', 'drinks', 'sweets'];

/** What the shelves hold for a trip: everything the recipes use, the rest filled with neighbours by category. */
export function shelfFor(trip: Trip, rng: Rng): string[] {
  const wanted = Object.keys(trip.kind === 'self' ? trip.needs : trip.list);
  const cats = new Set(wanted.map((id) => product(id).category));
  const others = PRODUCT_IDS.filter((id) => !wanted.includes(id));
  // Products from the same aisles first, so the shelf looks like a real one and the list stays a memory task.
  const near = rng.shuffle(others.filter((id) => cats.has(product(id).category)));
  const far = rng.shuffle(others.filter((id) => !cats.has(product(id).category)));
  const fill = [...near, ...far].slice(0, Math.max(0, SHELF_SIZE - wanted.length));
  return groupByAisle(rng.shuffle([...wanted, ...fill]));
}

/** Shelves sorted by aisle (dairy with dairy), random inside an aisle. */
function groupByAisle(ids: string[]): string[] {
  const order = (id: string) => AISLES.indexOf(product(id).category);
  return ids
    .map((id, i) => ({ id, i }))
    .sort((a, b) => order(a.id) - order(b.id) || a.i - b.i)
    .map((x) => x.id);
}

export function addToBasket(b: Basket, id: string, n = 1): Basket {
  return { ...b, [id]: (b[id] ?? 0) + n };
}

export function takeFromBasket(b: Basket, id: string): Basket {
  const n = (b[id] ?? 0) - 1;
  const next = { ...b };
  if (n > 0) next[id] = n;
  else delete next[id];
  return next;
}

export const basketCount = (b: Basket): number => Object.values(b).reduce((s, n) => s + n, 0);

export const basketCost = (b: Basket): number => Object.entries(b).reduce((s, [id, n]) => s + price(id) * n, 0);

/** One entry per pack (for packing and the pantry). */
export const basketItems = (b: Basket): string[] => Object.entries(b).flatMap(([id, n]) => Array.from({ length: n }, () => id));

export interface BasketCheck {
  /** Products on the list that are not in the basket at all. */
  missing: string[];
  /** Products in the basket, but fewer than the list says. */
  short: string[];
  /** Products in the basket that are not on the list. */
  extra: string[];
}

export function checkBasket(b: Basket, list: Record<string, number>): BasketCheck {
  const missing: string[] = [];
  const short: string[] = [];
  for (const [id, n] of Object.entries(list)) {
    const have = b[id] ?? 0;
    if (have === 0) missing.push(id);
    else if (have < n) short.push(id);
  }
  const extra = Object.keys(b).filter((id) => !(id in list));
  return { missing, short, extra };
}

/** The gentle note before paying (a locale key), or null when the basket matches the list. */
export type CheckoutNote = { key: 'missingOne' | 'missingMany' | 'shortSome' | 'extraSome'; n: number } | null;

export function checkoutNote(c: BasketCheck): CheckoutNote {
  if (c.missing.length === 1) return { key: 'missingOne', n: 1 };
  if (c.missing.length > 1) return { key: 'missingMany', n: c.missing.length };
  if (c.short.length) return { key: 'shortSome', n: c.short.length };
  if (c.extra.length) return { key: 'extraSome', n: c.extra.length };
  return null;
}

/** The receipt for a calm trip: regular prices (discounts come with the leaflet). */
export function basketReceipt(b: Basket): Receipt {
  const lines = basketItems(b).map((id) => ({ product: id, regular: price(id), paid: price(id), discount: 0, checkout: false }));
  return {
    lines,
    total: basketCost(b),
    saved: 0,
    grabbed: 0,
    wanted: 0,
    stolen: 0,
    bestCombo: 0,
    topLevel: 0,
    startLevel: 0,
    seconds: 0,
  };
}
