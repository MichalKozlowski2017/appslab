/**
 * Live prices: the game starts on the last pack it saved (or the one bundled in public/prices.json),
 * then quietly asks our server for a newer one. No network is ever required to play.
 */
import { SaveStore } from '@funfactory/core';
import { applyPack, isPricePack, type PricePack } from './sim/prices.ts';

const cache = new SaveStore<{ pack: PricePack | null }>('pantry.prices.v1', { pack: null });
/** Our price service (services/pantry-prices); VITE_PRICES_URL overrides it. */
const REMOTE = (import.meta.env.VITE_PRICES_URL as string | undefined) ?? 'https://pantry-prices.vercel.app/api/prices';

async function fetchJson(url: string, ms: number): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: 'no-cache' });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

const newer = (a: PricePack | null, b: PricePack | null) => !!b && (!a || b.updated > a.updated);

/** Applies the best local pack right away; resolves before any network call. */
export async function loadPrices(): Promise<void> {
  const saved = (await cache.load()).pack;
  const bundled = await fetchJson(`${import.meta.env.BASE_URL}prices.json`, 2000);
  let best = isPricePack(saved) ? saved : null;
  if (isPricePack(bundled) && newer(best, bundled)) best = bundled;
  if (best) applyPack(best);
  // Playtests stay on the bundled pack, so screenshots do not change with the market.
  if (REMOTE && !navigator.webdriver) void refresh(best);
}

async function refresh(current: PricePack | null): Promise<void> {
  const remote = await fetchJson(REMOTE!, 6000);
  if (!isPricePack(remote) || !newer(current, remote)) return;
  applyPack(remote);
  await cache.save({ pack: remote });
}
