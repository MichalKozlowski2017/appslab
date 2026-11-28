/**
 * Prices in grosze. The bundled catalog is the fallback; a price pack from our server overrides it, so prices
 * follow the real market without a new app release. The pack is cached on the phone (src/price-feed.ts),
 * so the game works offline on the last pack it saw.
 */
import { PRODUCTS } from './catalog.ts';

export interface PricePack {
  version: 1;
  /** ISO date of the data the pack was built from. */
  updated: string;
  /** Where the numbers come from (shown in the settings, e.g. "GUS"). */
  source: string;
  prices: Record<string, number>;
  /** Food price index against the month the catalog was priced in; scales products the pack does not list. */
  foodIndex?: number;
}

const BUNDLED: Record<string, number> = Object.fromEntries(PRODUCTS.map((p) => [p.id, p.price]));
let live: Record<string, number> = {};
let index = 1;
let info: { updated: string; source: string } | null = null;

export function price(id: string): number {
  const own = live[id];
  if (own !== undefined) return own;
  const base = BUNDLED[id];
  if (base === undefined) return 0;
  // Scaled prices keep the shelf look: x,x9.
  return index === 1 ? base : Math.max(9, Math.round((base * index) / 10) * 10 - 1);
}

/** Applies a pack: only known products with sane prices (1 grosz .. 1000 zl) are taken. */
export function applyPack(pack: PricePack): number {
  const next: Record<string, number> = {};
  for (const [id, value] of Object.entries(pack.prices)) {
    if (id in BUNDLED && Number.isInteger(value) && value > 0 && value <= 100_000) next[id] = value;
  }
  live = next;
  const f = pack.foodIndex;
  index = typeof f === 'number' && f >= 0.5 && f <= 2 ? f : 1;
  info = { updated: pack.updated, source: pack.source };
  return Object.keys(next).length;
}

export function resetPrices(): void {
  live = {};
  index = 1;
  info = null;
}

export const priceInfo = (): { updated: string; source: string } | null => info;

export function isPricePack(x: unknown): x is PricePack {
  if (!x || typeof x !== 'object') return false;
  const p = x as Partial<PricePack>;
  return p.version === 1 && typeof p.updated === 'string' && typeof p.source === 'string' && !!p.prices && typeof p.prices === 'object';
}

/** "4,29": the number part of a price, Polish style (the currency sign comes from the dictionary). */
export function formatAmount(grosze: number): string {
  const sign = grosze < 0 ? '-' : '';
  const abs = Math.abs(Math.round(grosze));
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}
