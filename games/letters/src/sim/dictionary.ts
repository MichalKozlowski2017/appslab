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

export type CategoryId = 'country' | 'city' | 'name' | 'animal' | 'plant' | 'fruitveg';
/** The pool of columns, in the order they appear in a round. */
export const CATEGORIES: readonly CategoryId[] = ['country', 'city', 'name', 'animal', 'plant', 'fruitveg'];

/** How steeply popularity turns into "share of players" (names come with real counts already). */
const SHARE_EXPONENT: Record<CategoryId, number> = { country: 4, city: 4, name: 1, animal: 3, plant: 3, fruitveg: 3 };

/**
 * "Known word" floor (retro analysis 2026-12-01): the far tail of a big source (PESEL names, GeoNames towns) is
 * not wit, it is a list to learn ("Ki", "Md", "Kus" scored full points). Such answers still get a stamp, but at
 * most rarity 1. Popularity below the floor (names: people in PESEL; cities: Wikipedia language versions or the
 * population scale) or three letters and less count as not known.
 */
export const KNOWN_MIN: Partial<Record<CategoryId, number>> = { name: 30, city: 40 };
export const SHORT_MAX = 3;
const NOT_KNOWN_RARITY = 1;

/** Rarity after the known-word floor. */
export function knownRarity(category: CategoryId, name: string, popularity: number, rarity: number): number {
  const short = name.replace(/[\s\-.']/g, '').length <= SHORT_MAX;
  const floor = KNOWN_MIN[category];
  return short || (floor !== undefined && popularity < floor) ? Math.min(rarity, NOT_KNOWN_RARITY) : rarity;
}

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
    .replace(/[\s\-.'’]/g, '')
    // Doubled letters are a common doubt ("Marakesz" / "Marrakesz"): "rr" and "r" match.
    .replace(/(.)\1+/g, '$1');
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
    const aliases: [string, Answer][] = [];
    for (const { e, spellings } of own) {
      const share = e.p ** exp / total;
      const answer: Answer = { name: spellings[0]!, rarity: knownRarity(category, spellings[0]!, e.p, rarityOf(share)), share };
      this.answers.push(answer);
      for (const spelling of spellings) aliases.push([spelling, answer]);
    }
    // Main names first, then aliases, each from the most popular: another city's alias never takes a real name.
    const register = (spelling: string, answer: Answer) => {
      const key = answerKey(spelling);
      if (key.length > 1 && !this.byKey.has(key)) this.byKey.set(key, answer);
    };
    for (const [spelling, answer] of aliases) if (spelling === answer.name) register(spelling, answer);
    for (const [spelling, answer] of aliases) register(spelling, answer);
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
    // A famous answer does not wait for an obscure longer one ("Berlin" vs a small "Berlin..." town).
    const minShare = own ? own.share * 0.1 : 0;
    return this.someWithPrefix(key, (k, answer) => k !== key && answer !== own && answer.share >= minShare);
  }

  /**
   * Typo tolerance: the clearly most popular answer one edit away (missing, extra, wrong or swapped letter) from a typed word of
   * at least 5 letters after the round letter. Used after a pause or on "done", never while the player is typing.
   */
  closest(text: string): Answer | null {
    const key = answerKey(text);
    if (key.length < 6) return null;
    // All answers one edit away; the most popular wins if it clearly dominates ("Krzystof": Krzysztof, not
    // the rare Krystof), otherwise the typo is ambiguous and the word stays unknown.
    const near = new Set<Answer>();
    for (const k of this.keys) {
      if (Math.abs(k.length - key.length) > 1 || !withinOneEdit(key, k)) continue;
      near.add(this.byKey.get(k)!);
    }
    const ranked = [...near].sort((a, b) => b.share - a.share);
    const [best, second] = ranked;
    if (!best) return null;
    return !second || best.share >= second.share * 10 ? best : null;
  }

  /**
   * How the typed text relates to the shown name of `answer`, letter by letter (doubled letters are not merged:
   * "Kutno" + "o" is not more of Kutno): 'full' when it spells the whole name, 'prefix' when it may still become
   * it ("Kalis" stamped Kalisz through an alias; "Stany" + "z" may be "Stany Zjednoczone"), otherwise null.
   */
  static spelling(text: string, answer: Answer): 'full' | 'prefix' | null {
    const plain = (t: string) =>
      t.toLocaleLowerCase('pl').split(L_STROKE).join('l').normalize('NFD').replace(/\p{M}/gu, '').replace(/[\s\-.'’]/g, '');
    const name = plain(answer.name);
    const typed = plain(text);
    return name === typed ? 'full' : name.startsWith(typed) ? 'prefix' : null;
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

/** True when b is a, or a with one letter missing, added, changed or two neighbours swapped. */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length === b.length) {
    const diff: number[] = [];
    for (let i = 0; i < a.length && diff.length <= 2; i++) if (a[i] !== b[i]) diff.push(i);
    if (diff.length === 1) return true;
    return diff.length === 2 && diff[1] === diff[0]! + 1 && a[diff[0]!] === b[diff[1]!] && a[diff[1]!] === b[diff[0]!];
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  if (long.length - short.length !== 1) return false;
  let i = 0;
  while (i < short.length && short[i] === long[i]) i++;
  return short.slice(i) === long.slice(i + 1);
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
