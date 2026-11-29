/**
 * The pantry at home (shopping for yourself). Recipes use portions, shops sell whole packs, so leftovers
 * pile up: 10 eggs bought, 3 used, 7 wait for the next recipe. Fresh things spoil after a few days.
 *
 * The game around it: before leaving you look into the pantry; in the shop you cannot see it (only a short
 * call home that costs time), so you have to remember what you have. At the stove it shows whether you
 * remembered well: missing things are fetched from the corner shop, doubles may spoil before you use them.
 * Nothing here costs savings (redesign v2.0: no penalties); remembering well is its own reward.
 */
import { product } from './catalog.ts';
import { price } from './prices.ts';
import { keepsFor, type Owned } from './upgrades.ts';

/** One pack (or what is left of it) on a pantry shelf. */
export interface Stock {
  product: string;
  portions: number;
  /** Last day it is still good (inclusive). */
  expires: number;
}

/** Corner shop price factor for what turns out to be missing at the stove: the regular price (no penalty). */
export const CORNER_SHOP_MARKUP = 1;

/**
 * What is at home when cooking for yourself starts (on `day`, no fridge yet): enough to make remembering
 * matter from the first trip.
 */
export function starterPantry(day = 0): Stock[] {
  const s = (id: string, portions: number, keeps: number): Stock => ({ product: id, portions, expires: day + keeps });
  return [
    s('flour', 3, 60),
    s('sugar', 2, 365),
    s('oil', 4, 120),
    s('eggs', 4, 2),
    s('milk', 2, 1),
    s('butter', 1, 2),
    s('onions', 3, 15),
    s('cinnamon', 6, 365),
    s('pasta', 2, 120),
    s('cannedTomatoes', 1, 365),
  ];
}

/** Portions of a product at home. */
export function have(stock: readonly Stock[], id: string): number {
  return stock.filter((s) => s.product === id).reduce((n, s) => n + s.portions, 0);
}

/** Bought packs go on the shelf, each with its own best-before day (depends on the fridge and co.). */
export function addPacks(stock: readonly Stock[], items: readonly string[], day: number, owned: Owned = []): Stock[] {
  return [...stock, ...items.map((id) => ({ product: id, portions: product(id).pack, expires: day + keepsFor(id, owned) }))];
}

/** Morning check: what went off overnight is thrown away. */
export function spoil(stock: readonly Stock[], day: number): { stock: Stock[]; spoiled: Stock[] } {
  return { stock: stock.filter((s) => s.expires >= day), spoiled: stock.filter((s) => s.expires < day) };
}

/** Money thrown away with spoiled stock (grosze): the share of the pack price that was left. */
export function wasteValue(spoiled: readonly Stock[]): number {
  return Math.round(spoiled.reduce((sum, s) => sum + (price(s.product) * s.portions) / product(s.product).pack, 0));
}

/** Days until a product runs out of date, for its soonest pack (null when there is none). */
export function soonest(stock: readonly Stock[], id: string, day: number): number | null {
  const own = stock.filter((s) => s.product === id && s.portions > 0);
  return own.length ? Math.min(...own.map((s) => s.expires)) - day : null;
}

export interface CheckLine {
  product: string;
  need: number;
  have: number;
  missing: number;
}

export function check(stock: readonly Stock[], needs: Record<string, number>): CheckLine[] {
  return Object.entries(needs).map(([id, need]) => {
    const h = have(stock, id);
    return { product: id, need, have: h, missing: Math.max(0, need - h) };
  });
}

/** Cooking takes portions, soonest best-before first. Missing portions are reported, not taken. */
export function consume(stock: readonly Stock[], needs: Record<string, number>): { stock: Stock[]; missing: Record<string, number> } {
  const next = stock.map((s) => ({ ...s })).sort((a, b) => a.expires - b.expires);
  const missing: Record<string, number> = {};
  for (const [id, need] of Object.entries(needs)) {
    let left = need;
    for (const s of next) {
      if (left <= 0) break;
      if (s.product !== id || s.portions <= 0) continue;
      const take = Math.min(left, s.portions);
      s.portions -= take;
      left -= take;
    }
    if (left > 0) missing[id] = left;
  }
  return { stock: next.filter((s) => s.portions > 0), missing };
}

/** Packs to cover missing portions and what they cost at the corner shop (grosze). */
export function cornerShop(missing: Record<string, number>): { items: string[]; cost: number } {
  const items = Object.entries(missing).flatMap(([id, n]) => Array.from({ length: Math.ceil(n / product(id).pack) }, () => id));
  return { items, cost: Math.round(items.reduce((s, id) => s + price(id) * CORNER_SHOP_MARKUP, 0)) };
}
