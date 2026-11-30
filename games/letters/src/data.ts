import { CATEGORIES, type CategoryId, type DictEntry } from './sim/dictionary.ts';

export type Dicts = Record<CategoryId, DictEntry[]>;

let cache: Dicts | null = null;

/** Prototype dictionaries from public/dict/ (built by scripts/build-dict.ts). */
export async function loadDicts(): Promise<Dicts> {
  if (cache) return cache;
  const entries = await Promise.all(
    CATEGORIES.map(async (id) => {
      const res = await fetch(`${import.meta.env.BASE_URL}dict/${id}.json`);
      return [id, (await res.json()) as DictEntry[]] as const;
    }),
  );
  cache = Object.fromEntries(entries) as Dicts;
  return cache;
}

/** URL switches for playtests: ?letter=K, ?cats=city,name, ?time=90, ?diag, ?keyhaptic=0. */
export const params = new URLSearchParams(location.search);
