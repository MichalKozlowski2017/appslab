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
  /** Popularity, higher = more players think of it (hand-made lists: the tier 3, 2 or 1). */
  p: number;
  /** Common-noun lists: how often the word is written in Polish (Zipf, wordfreq; data/word-freq.json). */
  z?: number;
  /** Countries: the hand-made tier 3, 2 or 1 (data/country-tiers.json); `p` stays the Wikipedia sitelinks. */
  t?: number;
  /** Countries: tiers of aliases on another letter that are not tier 1 ("USA": 3). */
  ta?: Record<string, number>;
}

export type CategoryId = 'country' | 'city' | 'name' | 'animal' | 'plant' | 'fruitveg' | 'carbrand' | 'job' | 'sport' | 'dish';
/** The pool of columns, in the order they appear in a round. */
export const CATEGORIES: readonly CategoryId[] = ['country', 'city', 'name', 'animal', 'plant', 'fruitveg'];
/**
 * Special columns (owner, 2026-12-01: "bonus categories like car brands"): now and then one of them takes the last
 * column of a School round, only on letters where it has enough well-known answers (calendar.ts, pickSchoolRound).
 * Never in the letter of the day, whose inputs are frozen.
 */
export const SPECIAL_CATEGORIES: readonly CategoryId[] = ['carbrand', 'job', 'sport', 'dish'];
/** Every category with a dictionary. */
export const ALL_CATEGORIES: readonly CategoryId[] = [...CATEGORIES, ...SPECIAL_CATEGORIES];
export const isSpecial = (c: CategoryId): boolean => SPECIAL_CATEGORIES.includes(c);

/** How steeply popularity turns into "share of players" (names come with real counts already). */
const SHARE_EXPONENT: Record<CategoryId, number> = { country: 4, city: 4, name: 1, animal: 3, plant: 3, fruitveg: 3, carbrand: 3, job: 3, sport: 3, dish: 3 };

/**
 * Common-noun lists (owner, 2026-12-02, docs/na-litere.md): the share comes from how often a word is written in
 * Polish averaged with its hand-made tier. Frequency splits a tier (duck before squid), the tier damps what
 * frequency gets wrong (a second meaning: "cardinal"; news words: "sociologist"; noise: "batat"). Brands stay on tiers:
 * "Seat" and "Jaguar" are frequent for other reasons.
 */
const FREQ_CATEGORIES: ReadonlySet<CategoryId> = new Set(['animal', 'plant', 'fruitveg', 'job', 'sport', 'dish']);
/** The tier as a Zipf value, to average with the word's own. */
const TIER_ZIPF: Readonly<Record<number, number>> = { 3: 3.6, 2: 2.6, 1: 1.6 };
/** Weight of the word's own frequency against its tier. */
const FREQ_WEIGHT = 0.5;
/**
 * wordfreq's Polish list stops at about Zipf 1: a word missing from it is rare in texts, not unheard of ("Wuzetka",
 * "Roszponka", "Padel" are 0 in word-freq.json). Counting it as 0 would push a tier-2 word below tier 1.
 */
const ZIPF_FLOOR = 1;
/** How steeply the score turns into share: tuned so bronze/silver/gold stay about as before (32/46/23%). */
const FREQ_STEEPNESS = 0.7;

/**
 * Countries (owner, 2026-12-02): Wikipedia sitelinks are nearly flat for states (Denmark 400, Dominica 268), so on a
 * letter with five states Dominica got a cheap rarity. The hand tier sets the share; sitelinks only split a tier.
 */
const TIER_CATEGORIES: ReadonlySet<CategoryId> = new Set(['country']);
/** How far sitelinks move a country inside its tier, in tier-Zipf units (a tier is 1). */
const SITELINK_SPREAD = 0.3;
/**
 * A letter with few countries counts as if it had at least this many tier-3 ones: Oman is not cheap just because
 * almost nothing else starts with O.
 */
const MIN_TIER3_PER_LETTER = 3;
const tierWeight = (tier: number, spread = 0) => 10 ** (FREQ_STEEPNESS * ((TIER_ZIPF[tier] ?? TIER_ZIPF[1]!) + spread));

/**
 * An entry's weight in its letter: its share is this over the sum of all the letter's weights. `shown` is the
 * spelling on this letter: a country reached through an alias on another letter ("Persja" for Iran on P) has the
 * alias's tier there, 1 unless listed.
 */
function shareWeight(category: CategoryId, e: DictEntry, shown: string): number {
  if (TIER_CATEGORIES.has(category)) {
    const tier = shown === e.n ? (e.t ?? 1) : (e.ta?.[shown] ?? 1);
    return tierWeight(tier, SITELINK_SPREAD * Math.max(-1, Math.min(1, (e.p - 300) / 100)));
  }
  if (!FREQ_CATEGORIES.has(category)) return e.p ** SHARE_EXPONENT[category];
  const tier = TIER_ZIPF[e.p] ?? TIER_ZIPF[1]!;
  // A word without a frequency (one added from players' reports) counts as its tier.
  const zipf = e.z === undefined ? tier : Math.max(e.z, ZIPF_FLOOR);
  return 10 ** (FREQ_STEEPNESS * (FREQ_WEIGHT * zipf + (1 - FREQ_WEIGHT) * tier));
}

/**
 * "Known word" floor (retro analysis 2026-12-01): the far tail of a big source (PESEL names, GeoNames towns) is
 * not wit, it is a list to learn ("Ki", "Md", "Kus" scored full points). Such answers still get a stamp, but at
 * most rarity 1. Popularity below the floor (names: people in PESEL; cities: Wikipedia language versions or the
 * population scale) or three letters and less count as not known.
 */
export const KNOWN_MIN: Partial<Record<CategoryId, number>> = { name: 30, city: 40 };
export const SHORT_MAX = 3;
const NOT_KNOWN_RARITY = 1;

/** The far tail of a big source (names, towns): below the popularity floor of its category. */
export function inTail(category: CategoryId, popularity: number): boolean {
  const floor = KNOWN_MIN[category];
  return floor !== undefined && popularity < floor;
}

/** Whether an entry is above the known-word floor (not three letters or less, not the far tail of its source). */
export function isKnown(category: CategoryId, name: string, popularity: number): boolean {
  return name.replace(/[\s\-.']/g, '').length > SHORT_MAX && !inTail(category, popularity);
}

/** Rarity after the known-word floor. */
export function knownRarity(category: CategoryId, name: string, popularity: number, rarity: number): number {
  return isKnown(category, name, popularity) ? rarity : Math.min(rarity, NOT_KNOWN_RARITY);
}

/**
 * Categories whose aliases come from big automatic sources (GeoNames spellings of towns: "Lon", "Londe" for
 * London). There an alias waits for the pause; elsewhere aliases are hand-made forms (plurals, "USA", "Stany").
 */
const NOISY_ALIASES: ReadonlySet<CategoryId> = new Set(['city']);

/** Lower-case first letter used as the round letter (L with stroke stays L with stroke). */
export const letterKey = (letter: string): string => letter.toLocaleLowerCase('pl');

const L_STROKE = '\u0142';

/**
 * Normalises the part after the round letter: lower case, no diacritics, no spaces, hyphens or dots.
 * "Odz" with diacritics -> "odz", "ielsko-Biala" -> "ielskobiala".
 */
export function normalizeRest(text: string): string {
  // Doubled letters are a common doubt ("Marakesz" / "Marrakesz"): "rr" and "r" match.
  return plainRest(text).replace(/(.)\1+/g, '$1');
}

/** Normalised like normalizeRest, but doubled letters kept (typo matching: "Kaarzyna" is Katarzyna, not Karyna). */
function plainRest(text: string): string {
  return text
    .toLocaleLowerCase('pl')
    .split(L_STROKE)
    .join('l')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[\s\-.'’]/g, '');
}

export const plainKey = (text: string) => (text ? letterKey(text.charAt(0)) + plainRest(text.slice(1)) : '');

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
  /**
   * In the far tail of its source (below the popularity floor). Such an answer waits for the pause instead of
   * stamping at once: a name of 5 people would otherwise stamp in the middle of "Stasia" (owner, 2026-12-01).
   */
  tail: boolean;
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
  /** Keys with doubled letters kept, for typo matching only (a dropped letter can make a double: Ka(t)arzyna). */
  private readonly plainKeys = new Map<string, Answer>();
  /** Popularity of each answer as in its source (hand-made lists: the tier 3, 2 or 1). */
  private readonly popularity = new Map<Answer, number>();
  /**
   * Weight from the source popularity alone (tiers, population, counts), for typing decisions: whether a stamped word
   * waits for a longer one. Text frequency splits a tier for scoring but must not change how typing behaves
   * ("Mysz", mouse, is written far more often than "Myszolow", buzzard, yet "Mysz" still waits for it).
   */
  private readonly prominence = new Map<Answer, number>();
  /** Every spelling of an answer on this letter (the shown name first): its hand-made aliases. */
  private readonly spellingsOf = new Map<Answer, string[]>();
  /**
   * Every spelling under a match key with doubled letters kept, also of entries that lost the key to a more popular
   * one ("Kamilla" under "kamila", which is Kamila): what the player may really be spelling letter by letter.
   */
  private readonly plainByKey = new Map<string, Set<string>>();

  constructor(category: CategoryId, letter: string, entries: readonly DictEntry[]) {
    this.category = category;
    this.letter = letter;
    const first = letterKey(letter);
    const startsHere = (s: string) => letterKey(s.charAt(0)) === first;
    // An entry belongs to this letter when its name or one of its aliases starts with it ("USA" for U).
    const own = entries
      .map((e) => ({ e, spellings: [e.n, ...(e.a ?? [])].filter(startsHere) }))
      .filter((x) => x.spellings.length > 0)
      .map((x) => ({ ...x, weight: shareWeight(category, x.e, x.spellings[0]!) }))
      .sort((a, b) => b.weight - a.weight);
    const sum = own.reduce((acc, x) => acc + x.weight, 0);
    const total = (TIER_CATEGORIES.has(category) ? Math.max(sum, MIN_TIER3_PER_LETTER * tierWeight(3)) : sum) || 1;
    const aliases: [string, Answer][] = [];
    for (const { e, spellings, weight } of own) {
      const share = weight / total;
      const answer: Answer = {
        name: spellings[0]!,
        rarity: knownRarity(category, spellings[0]!, e.p, rarityOf(share)),
        share,
        tail: inTail(category, e.p),
      };
      this.answers.push(answer);
      this.popularity.set(answer, e.p);
      this.prominence.set(answer, e.p ** SHARE_EXPONENT[category]);
      this.spellingsOf.set(answer, spellings);
      for (const spelling of spellings) aliases.push([spelling, answer]);
    }
    // Main names first, then aliases, each from the most popular: another city's alias never takes a real name.
    const register = (spelling: string, answer: Answer) => {
      const key = answerKey(spelling);
      if (key.length > 1 && !this.byKey.has(key)) this.byKey.set(key, answer);
      const plain = plainKey(spelling);
      if (plain.length > 1 && !this.plainKeys.has(plain)) this.plainKeys.set(plain, answer);
      if (key.length > 1) {
        let set = this.plainByKey.get(key);
        if (!set) this.plainByKey.set(key, (set = new Set()));
        set.add(plain);
      }
    };
    for (const [spelling, answer] of aliases) if (spelling === answer.name) register(spelling, answer);
    for (const [spelling, answer] of aliases) register(spelling, answer);
    this.keys = [...this.byKey.keys()].sort();
  }

  get size(): number {
    return this.answers.length;
  }

  /** Popularity of an answer in its source, not relative to the letter (rarity is): hand-made lists give the tier. */
  popularityOf(answer: Answer): number {
    return this.popularity.get(answer) ?? 0;
  }

  private prominenceOf(answer: Answer): number {
    return this.prominence.get(answer) ?? 0;
  }

  /** The answer for a typed text (with the round letter), or null. */
  lookup(text: string): Answer | null {
    return this.byKey.get(answerKey(text)) ?? null;
  }

  /**
   * True when a different, longer answer starts with the typed text ("Kolo" / "Kolobrzeg"): stamp only after a pause.
   * Longer spellings of the same answer ("Marchew" / "Marchewka") do not count.
   */
  hasLonger(text: string, besides?: Answer, carryOn = false): boolean {
    const key = answerKey(text);
    const own = this.byKey.get(key);
    // A famous answer does not wait for an obscure longer one ("Berlin" vs a small "Berlin..." town). `besides`
    // (the answer already stamped) is only left out, it does not raise the bar ("Szczecin" + "ek" is Szczecinek).
    const minProminence = own ? this.prominenceOf(own) * 0.1 : 0;
    // Carrying a stamped word on to a longer one only for answers outside the tail ("Kolo" + "a" is not the tiny
    // "Kola'a" with an alias "Koloale").
    const longer = this.someWithPrefix(
      key,
      (k, answer) => k !== key && answer !== own && answer !== besides && this.prominenceOf(answer) >= minProminence && !(carryOn && answer.tail),
    );
    // A key that only doubles the last letter (or adds a space) leaves the match key as it was: "Maria" + "a" is
    // "maria" again. Then some spelling in the dictionary must really go on that way, letter by letter ("Kangur r..."
    // is Kangur rudy, "Kamil|la" is Kamilla, "Pul|lman" is Pullman), or the key starts the next word ("Maria" + "a" is
    // not Marianna). Retro 2026-12-01, golden typing test. A stamp from the tail keeps the loose rule: the tail
    // waits for the pause because the player is likely mid-word.
    if (!longer || !carryOn || own?.tail || answerKey(text.slice(0, -1)) !== key) return longer;
    const literal = plainKey(text);
    return this.someWithPrefix(key, (k) => [...(this.plainByKey.get(k) ?? [])].some((p) => p.startsWith(literal)));
  }

  /**
   * How the typed text relates to the hand-made aliases of `answer` (plural forms: "Tulipany" for Tulipan), letter by
   * letter like `spelling`: 'full' when it spells a whole alias, 'prefix' when it may still become one, otherwise
   * null. Towns never qualify: their aliases are automatic GeoNames forms ("Dublina", "Hamburga") whose extra letters
   * are usually the start of the next word.
   */
  aliasSpelling(text: string, answer: Answer): 'full' | 'prefix' | null {
    if (NOISY_ALIASES.has(this.category)) return null;
    const typed = plainRest(text);
    let how: 'full' | 'prefix' | null = null;
    for (const alias of this.spellingsOf.get(answer) ?? []) {
      if (alias === answer.name) continue;
      const a = plainRest(alias);
      if (a === typed) return 'full';
      if (a.startsWith(typed)) how = 'prefix';
    }
    return how;
  }

  /**
   * Stamps the moment it is typed: anything but the tail of a source, and in towns only the shown name (an
   * automatic alias such as "Lon" for London waits). Everything else waits for the prefix pause.
   */
  stampsAtOnce(text: string, answer: Answer): boolean {
    if (answer.tail) return false;
    return !NOISY_ALIASES.has(this.category) || answerKey(text) === answerKey(answer.name);
  }

  /**
   * Typo tolerance: the clearly most popular answer one edit away (missing, extra, wrong or swapped letter) from a typed word of
   * at least 5 letters after the round letter. Used after a pause or on "done", never while the player is typing.
   */
  closest(text: string): Answer | null {
    const key = answerKey(text);
    if (key.length < 6) return null;
    // Spelling by ear: "on"/"om" for a nasal a and "en"/"em" for a nasal e ("Londek Zdroj" is Ladek-Zdroj).
    // Only answers that really have a nasal vowel qualify ("porton" must not become Porta instead of Porto).
    for (const variant of nasalVariants(key)) {
      const hit = this.byKey.get(variant);
      if (hit && /[\u0105\u0119\u0104\u0118]/.test(hit.name)) return hit;
    }
    // All answers one edit away; the most popular wins if it clearly dominates ("Krzystof": Krzysztof, not
    // the rare Krystof), otherwise the typo is ambiguous and the word stays unknown.
    const near = new Set<Answer>();
    for (const k of this.keys) {
      if (Math.abs(k.length - key.length) > 1 || !withinOneEdit(key, k)) continue;
      near.add(this.byKey.get(k)!);
    }
    // The same with doubled letters kept: dropping the "t" of Katarzyna makes "Kaarzyna", which collapses to
    // "Karzyna", one edit from the rare Karyna and two from Katarzyna (retro 2026-12-01, must-know golden test).
    const plain = plainKey(text);
    if (plain !== key) {
      for (const [k, answer] of this.plainKeys) {
        if (Math.abs(k.length - plain.length) <= 1 && withinOneEdit(plain, k)) near.add(answer);
      }
    }
    // Dominance by source popularity, like hasLonger: text frequency must not make a typo ambiguous ("Mrynarz" is
    // Marynarz even though Mlynarz is written often; code review 2026-12-02).
    const ranked = [...near].sort((a, b) => this.prominenceOf(b) - this.prominenceOf(a));
    const [best, second] = ranked;
    if (!best) return null;
    return !second || this.prominenceOf(best) >= this.prominenceOf(second) * 10 ? best : null;
  }

  /**
   * How the typed text relates to the shown name of `answer`, letter by letter (doubled letters are not merged:
   * "Kutno" + "o" is not more of Kutno): 'full' when it spells the whole name, 'prefix' when it may still become
   * it ("Kalis" stamped Kalisz through an alias; "Stany" + "z" may be "Stany Zjednoczone"), otherwise null.
   */
  static spelling(text: string, answer: Answer): 'full' | 'prefix' | null {
    const name = plainRest(answer.name);
    const typed = plainRest(text);
    return name === typed ? 'full' : name.startsWith(typed) ? 'prefix' : null;
  }

  /** True when some answer starts with the typed text (the player may still be on the way). */
  hasPrefix(text: string): boolean {
    return this.someWithPrefix(answerKey(text), () => true);
  }

  /** True when some answer outside the tail starts with the typed text (two or three letters start a tail name). */
  hasKnownPrefix(text: string): boolean {
    return this.someWithPrefix(answerKey(text), (_k, answer) => !answer.tail);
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

/** Keys with "on"/"om" read as a nasal a and "en"/"em" as a nasal e, one place at a time and all at once. */
function nasalVariants(key: string): string[] {
  const spots = [...key.matchAll(/[oe][nm]/g)].map((m) => m.index!);
  const swap = (k: string, at: number) => k.slice(0, at) + (k[at] === 'o' ? 'a' : 'e') + k.slice(at + 2);
  const out = spots.map((at) => swap(key, at));
  if (spots.length > 1) out.push([...spots].reverse().reduce((k, at) => swap(k, at), key));
  return out;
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
