/**
 * Price pack for Pantry (games/pantry), built from public statistics:
 *
 * 1. GUS DBW, variable 303 (average retail food prices, monthly, Poland): real shelf prices for the
 *    products GUS tracks. Licence CC BY 4.0, attribution "GUS".
 * 2. Eurostat HICP food index (CP011, Poland): for every other product the game scales its bundled price
 *    by `foodIndex` = latest index / index of the month the catalog was priced in.
 *
 * Self-contained (no imports) so the Vercel function and the game's build script can both use it.
 */

export interface PricePack {
  version: 1;
  updated: string;
  source: string;
  prices: Record<string, number>;
  foodIndex?: number;
}

/** Game product id -> GUS DBW position and how many GUS units make one game item. */
export const GUS_PRODUCTS: Record<string, { position: number; units: number }> = {
  bread: { position: 5967449, units: 1 }, // wheat-rye bread 0.5 kg
  flour: { position: 5967450, units: 1 }, // wheat flour 1 kg
  chicken: { position: 5967456, units: 1 }, // whole chicken 1 kg
  milk: { position: 5967463, units: 1 }, // milk 3-3.5% 1 l
  eggs: { position: 5967465, units: 10 }, // price per egg, the game sells 10
  butter: { position: 5967467, units: 1 }, // butter 200 g
  oil: { position: 5967468, units: 1 }, // rapeseed oil 1 l
  apples: { position: 5967470, units: 1 }, // 1 kg
  carrots: { position: 5967473, units: 1 }, // 1 kg
  onions: { position: 5967474, units: 1 }, // 1 kg
  potatoes: { position: 5967475, units: 2 }, // 1 kg, the game sells 2 kg
  sugar: { position: 5967476, units: 1 }, // 1 kg
  juice: { position: 5967477, units: 1 }, // apple juice 1 l
};

/** The game catalog's bundled prices match this HICP month. */
export const CATALOG_MONTH = '2026-10';
export const CATALOG_HICP = 99.32;

const DBW = 'https://api-dbw.stat.gov.pl/api/1.1.0/variable/variable-data-section';
const POLAND = 33617;
/** DBW period ids: 247 = January .. 258 = December. */
const JANUARY = 247;
const HICP = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_minr?geo=PL&unit=I25&coicop18=CP011&lastTimePeriod=1';

type Fetch = (url: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

interface DbwRow {
  'id-pozycja-1': number;
  'id-pozycja-2': number;
  wartosc: number;
}

async function gusMonth(fetchFn: Fetch, year: number, month: number): Promise<Map<number, number> | null> {
  const url = `${DBW}?id-zmienna=303&id-przekroj=740&id-rok=${year}&id-okres=${JANUARY + month - 1}&ile-na-stronie=5000&numer-strony=0&lang=pl`;
  const res = await fetchFn(url);
  if (!res.ok) return null;
  const body = (await res.json()) as { data?: DbwRow[] };
  const rows = (body.data ?? []).filter((r) => r['id-pozycja-1'] === POLAND && r.wartosc > 0);
  if (rows.length === 0) return null;
  return new Map(rows.map((r) => [r['id-pozycja-2'], r.wartosc]));
}

/** Newest month GUS has published, looking back up to `months` months from `now`. */
export async function latestGus(fetchFn: Fetch, now: Date, months = 6): Promise<{ month: string; values: Map<number, number> } | null> {
  for (let back = 0; back < months; back++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth() + 1;
    const values = await gusMonth(fetchFn, year, month);
    if (values) return { month: `${year}-${String(month).padStart(2, '0')}`, values };
  }
  return null;
}

export async function latestHicp(fetchFn: Fetch): Promise<{ month: string; value: number } | null> {
  const res = await fetchFn(HICP);
  if (!res.ok) return null;
  const j = (await res.json()) as { value?: Record<string, number>; dimension?: { time?: { category?: { index?: Record<string, number> } } } };
  const index = j.dimension?.time?.category?.index ?? {};
  const month = Object.keys(index).sort().pop();
  const value = j.value?.['0'];
  return month && typeof value === 'number' ? { month, value } : null;
}

export async function buildPack(fetchFn: Fetch = fetch as unknown as Fetch, now = new Date()): Promise<PricePack> {
  const [gus, hicp] = await Promise.all([latestGus(fetchFn, now), latestHicp(fetchFn).catch(() => null)]);
  if (!gus) throw new Error('no GUS data');
  const prices: Record<string, number> = {};
  for (const [id, { position, units }] of Object.entries(GUS_PRODUCTS)) {
    const v = gus.values.get(position);
    if (v) prices[id] = Math.round(v * units * 100);
  }
  const pack: PricePack = { version: 1, updated: gus.month, source: hicp ? 'GUS, Eurostat' : 'GUS', prices };
  if (hicp) pack.foodIndex = Math.round(Math.min(1.5, Math.max(0.7, hicp.value / CATALOG_HICP)) * 1000) / 1000;
  return pack;
}
