import { ALL_CATEGORIES, type CategoryId, type DictEntry } from './sim/dictionary.ts';

export type Dicts = Record<CategoryId, DictEntry[]>;

let cache: Dicts | null = null;

/**
 * JSON with retries. On iOS files from capacitor:// answer with status 0 (code-03), so the body is checked, not
 * `res.ok`; a dev server that briefly answers with an HTML page gets two more tries.
 */
async function fetchJson<T>(url: string): Promise<T> {
  let last: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url);
      return JSON.parse(await res.text()) as T;
    } catch (e) {
      last = e;
      await new Promise((done) => requestAnimationFrame(() => done(null)));
    }
  }
  throw last;
}

/** Prototype dictionaries from public/dict/ (built by scripts/build-dict.ts). */
export async function loadDicts(): Promise<Dicts> {
  if (cache) return cache;
  const entries = await Promise.all(
    ALL_CATEGORIES.map(async (id) => [id, await fetchJson<DictEntry[]>(`${import.meta.env.BASE_URL}dict/${id}.json`)] as const),
  );
  cache = Object.fromEntries(entries) as Dicts;
  return cache;
}

/** URL switches for playtests: ?letter=K, ?cats=city,name, ?time=90, ?diag, ?keyhaptic=0. */
export const params = new URLSearchParams(location.search);
