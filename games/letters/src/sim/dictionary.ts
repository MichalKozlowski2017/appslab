/**
 * Category dictionaries: matching typed answers, prefix traps and estimated rarity.
 * Pure TS (no Pixi): runs in Vitest and directly through `node`.
 */

/** One answer as stored in public/dict/<category>.json. */
export interface DictEntry {
  /** Display form, e.g. the city name with diacritics. */
  n: string;
  /** Other accepted spellings. */
  a?: string[];
  /** Popularity, higher = more players think of it. */
  p: number;
}

export type CategoryId = 'country' | 'city' | 'name' | 'fruitveg';
export const CATEGORIES: readonly CategoryId[] = ['country', 'city', 'name', 'fruitveg'];

/** How steeply popularity turns into "share of players" (names come with real counts already). */
const SHARE_EXPONENT: Record<CategoryId, number> = { country: 4, city: 4, name: 1, fruitveg: 3 };

/** Lower-case first letter used as the round letter (L with stroke stays L with stroke). */
export const letterKey = (letter: string): string => letter.toLocaleLowerCase('pl');

const L_STROKE = '\u0142';

/**
 * Normalises the part after the round letter: lower case, no diacritics, no spaces, hyphens or dots.
 * "Odz" with diacritics -> "odz", "ielsko-Biala" -> "ielskobiala".
 */
export function normalizeRest(text: string): string {
  return text
    .toLocaleLowerCase('pl')
    .split(L_STROKE)
    .join('l')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[\s\-.'’]/g, '');
}

/** Match key: the round letter stays exact (L never matches a city starting with L-stroke), the rest is normalised. */
export function answerKey(text: string): string {
  if (!text) return '';
  const first = text.charAt(0);
  return letterKey(first) + normalizeRest(text.slice(1));
}

export interface Answer {
  /** Display form to stamp. */
  name: string;
  /** Estimated rarity 0 (everyone writes it) .. 5 (almost nobody). */
  rarity: number;
  /** Estimated share of players (0..1) who would write this answer. */
  share: number;
}

/** Rarity level shown on the stamp: 0 bronze, 1 silver, 2 gold. */
export const stampLevel = (rarity: number): 0 | 1 | 2 => (rarity >= 4 ? 2 : rarity >= 2 ? 1 : 0);

/** Share of players -> rarity points 0..5. */
export function rarityOf(share: number): number {
  if (share >= 0.15) return 0;
  if (share >= 0.07) return 1;
  if (share >= 0.03) return 2;
  if (share >= 0.01) return 3;
  if (share >= 0.003) return 4;
  return 5;
}

/** All answers of one category for one letter. */
export class LetterIndex {
  readonly category: CategoryId;
  readonly letter: string;
  /** Answers sorted from the most popular. */
  readonly answers: Answer[] = [];
  private readonly byKey = new Map<string, Answer>();
  private readonly keys: string[];

  constructor(category: CategoryId, letter: string, entries: readonly DictEntry[]) {
    this.category = category;
    this.letter = letter;
    const first = letterKey(letter);
    const startsHere = (s: string) => letterKey(s.charAt(0)) === first;
    // An entry belongs to this letter when its name or one of its aliases starts with it ("USA" for U).
    const own = entries
      .map((e) => ({ e, spellings: [e.n, ...(e.a ?? [])].filter(startsHere) }))
      .filter((x) => x.spellings.length > 0)
      .sort((a, b) => b.e.p - a.e.p);
    const exp = SHARE_EXPONENT[category];
    const total = own.reduce((sum, x) => sum + x.e.p ** exp, 0) || 1;
    for (const { e, spellings } of own) {
      const share = e.p ** exp / total;
      const answer: Answer = { name: spellings[0]!, rarity: rarityOf(share), share };
      this.answers.push(answer);
      for (const spelling of spellings) {
        const key = answerKey(spelling);
        // Two entries with the same key: the more popular one wins (it came first).
        if (key.length > 1 && !this.byKey.has(key)) this.byKey.set(key, answer);
      }
    }
    this.keys = [...this.byKey.keys()].sort();
  }

  get size(): number {
    return this.answers.length;
  }

  /** The answer for a typed text (with the round letter), or null. */
  lookup(text: string): Answer | null {
    return this.byKey.get(answerKey(text)) ?? null;
  }

  /**
   * True when a different, longer answer starts with the typed text ("Kolo" / "Kolobrzeg"): stamp only after a pause.
   * Longer spellings of the same answer ("Marchew" / "Marchewka") do not count.
   */
  hasLonger(text: string): boolean {
    const key = answerKey(text);
    const own = this.byKey.get(key);
    return this.someWithPrefix(key, (k, answer) => k !== key && answer !== own);
  }

  /** True when some answer starts with the typed text (the player may still be on the way). */
  hasPrefix(text: string): boolean {
    return this.someWithPrefix(answerKey(text), () => true);
  }

  /** Popular answers the player did not use, for "you could have written...". */
  suggestions(count: number, exclude: readonly string[] = []): string[] {
    return this.answers
      .filter((a) => !exclude.includes(a.name))
      .slice(0, count)
      .map((a) => a.name);
  }

  private someWithPrefix(prefix: string, test: (key: string, answer: Answer) => boolean): boolean {
    let lo = 0;
    let hi = this.keys.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.keys[mid]! < prefix) lo = mid + 1;
      else hi = mid;
    }
    for (let i = lo; i < this.keys.length; i++) {
      const key = this.keys[i]!;
      if (!key.startsWith(prefix)) break;
      if (test(key, this.byKey.get(key)!)) return true;
    }
    return false;
  }

}

/** Letters on which every category has at least `min` answers. */
export function playableLetters(
  alphabet: readonly string[],
  dicts: Partial<Record<CategoryId, readonly DictEntry[]>>,
  categories: readonly CategoryId[],
  min = 3,
): string[] {
  return alphabet.filter((letter) =>
    categories.every((c) => {
      return new LetterIndex(c, letter, dicts[c] ?? []).size >= min;
    }),
  );
}
