import { type BuyResult, buy, getProduct, ownedSince, owns, restore } from '@appslab/core/purchases';
import { entitle, PRODUCTS } from './sim/packs.ts';
import type { Life } from './sim/life.ts';

/** Test builds and screenshots buy without a store (`?debug`). */
const pretend = new URLSearchParams(location.search).has('debug') || Boolean(import.meta.env.VITE_TEST);

/** Prices as the store shows them, e.g. "$2.99". Empty without a store. */
export async function prices(): Promise<Map<string, string>> {
  const found = await Promise.all(PRODUCTS.map(async (id) => [id, (await getProduct(id))?.price] as const));
  return new Map(found.filter((entry): entry is readonly [string, string] => !!entry[1]));
}

/** What the store says the player owns, with the day of each purchase when it knows it. */
async function bought(): Promise<Map<string, string | null>> {
  const found = await Promise.all(PRODUCTS.map(async (id) => [id, (await owns(id)) ? ((await ownedSince(id)) ?? null) : undefined] as const));
  return new Map(found.filter((entry): entry is readonly [string, string | null] => entry[1] !== undefined));
}

/** At the start and after a purchase: brings the packs in the save in line with the store. Returns whether any is new. */
export async function checkPacks(life: Life): Promise<boolean> {
  return entitle(life, await bought());
}

/** Buys a product. In a test build it is bought at once. */
export async function purchase(life: Life, product: string): Promise<BuyResult> {
  if (pretend) {
    entitle(life, new Map([[product, null]]));
    return 'bought';
  }
  const result = await buy(product);
  if (result === 'bought') entitle(life, new Map([[product, (await ownedSince(product)) ?? null]]));
  return result;
}

/** "Restore purchases", which Apple asks for. Returns whether any pack came back. */
export async function restorePacks(life: Life): Promise<boolean> {
  await restore(PRODUCTS[0]!);
  return checkPacks(life);
}
