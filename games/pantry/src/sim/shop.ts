/**
 * The basket and the checkout of the calm shop: one tap = one pack, packs can be taken out again, and before
 * paying a gentle check says what is missing; it never blocks the way. The scene itself is in scene.ts.
 */
import type { Receipt } from './hunt.ts';
import { price } from './prices.ts';
import { priceToday, promoOf, type Promo } from './promos.ts';

/** Packs in the basket by product, in the order they went in. */
export type Basket = Record<string, number>;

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

/** The receipt: shelf promotions (and leaflet offers) are taken off at the checkout. */
export function basketReceipt(b: Basket, promos: readonly Promo[] = []): Receipt {
  const lines = basketItems(b).map((id) => {
    const paid = priceToday(promos, id);
    return { product: id, regular: price(id), paid, discount: promoOf(promos, id)?.discount ?? 0, checkout: false };
  });
  const total = lines.reduce((s, l) => s + l.paid, 0);
  return {
    lines,
    total,
    saved: lines.reduce((s, l) => s + l.regular - l.paid, 0),
    grabbed: 0,
    wanted: 0,
    stolen: 0,
    bestCombo: 0,
    topLevel: 0,
    startLevel: 0,
    seconds: 0,
  };
}
