/**
 * Promotions in the shop: a few products on sale, marked in the scene with stickers and shelf tags. They are
 * picked among everything on the shelves (not only the list), so a sticker never gives a target away. Offers
 * found in the leaflet are always on sale and marked as such.
 */
import type { Rng } from '@appslab/core';
import { promoPrice } from './hunt.ts';
import { price } from './prices.ts';

export interface Promo {
  product: string;
  /** 0.15 = 15% off. */
  discount: number;
  /** Found in the leaflet (marked differently in the shop). */
  leaflet: boolean;
}

/** Today's promotions among the products in the scene (seeded), leaflet finds first. */
export function shopPromos(rng: Rng, products: readonly string[], count: number, leaflet: readonly Promo[] = []): Promo[] {
  const out: Promo[] = leaflet.filter((p) => products.includes(p.product));
  for (const id of rng.shuffle([...products])) {
    if (out.length >= count + leaflet.length) break;
    if (out.some((p) => p.product === id)) continue;
    out.push({ product: id, discount: [0.15, 0.2, 0.25, 0.3, 0.35][rng.int(0, 4)]!, leaflet: false });
  }
  return out;
}

export const promoOf = (promos: readonly Promo[], id: string): Promo | undefined => promos.find((p) => p.product === id);

/** What one pack costs today (grosze). */
export function priceToday(promos: readonly Promo[], id: string): number {
  const p = promoOf(promos, id);
  return p ? promoPrice(price(id), p.discount) : price(id);
}
