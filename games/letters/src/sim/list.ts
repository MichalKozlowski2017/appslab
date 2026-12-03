/**
 * The list sheet (prototype, analysis 2026-12-01): one column, one letter, 60 seconds, as many words as you can.
 * A stamped word goes to the list and the field clears for the next one. Same dictionary rules as the round:
 * exact words stamp at once, prefixes of longer words after a short pause ("Kolo" vs "Kolobrzeg"), one typo is
 * forgiven, a word already on the list does not count twice.
 */
import { type Answer, LetterIndex } from './dictionary.ts';
import type { StampSource } from './round.ts';

export interface ListRules {
  seconds: number;
  prefixPause: number;
  unknownPause: number;
  /** After a pause stamp, keys that keep spelling a longer word take that stamp back and go on ("Kolo|brzeg"). */
  continueWindow: number;
  basePoints: number;
  rarityPoints: number;
}

export const LIST_RULES: ListRules = {
  seconds: 60,
  prefixPause: 0.6,
  unknownPause: 0.9,
  continueWindow: 1.5,
  basePoints: 50,
  rarityPoints: 10,
};

export type ListStatus = 'typing' | 'waiting' | 'unknown';

export type ListEvent =
  | { type: 'stamp'; answer: Answer; points: number; index: number }
  /** The last word went back to the field (the player was only slow on a longer word). */
  | { type: 'unstamp'; index: number }
  | { type: 'duplicate'; index: number }
  | { type: 'unknown' }
  | { type: 'warning' }
  | { type: 'end' };

export interface ListWord {
  answer: Answer;
  points: number;
  /** What the player typed (raw), to continue it after a pause stamp. */
  typed: string;
  /** Stamped by the typo tolerance (one edit away from the answer): counted by the statistics. */
  typo?: boolean;
}

export interface ListStats {
  keys: number;
  backspaces: number;
  duplicates: number;
  unknowns: number;
  carried: number;
  doneKeys: number;
  elapsed: number;
}

const MAX_TEXT = 28;

export class ListRound {
  readonly letter: string;
  readonly index: LetterIndex;
  readonly rules: ListRules;
  readonly words: ListWord[] = [];
  readonly stats: ListStats = { keys: 0, backspaces: 0, duplicates: 0, unknowns: 0, carried: 0, doneKeys: 0, elapsed: 0 };
  typed: string;
  status: ListStatus = 'typing';
  timeLeft: number;
  running = false;
  ended = false;
  /** Restored after the app was closed: the typing counters cover only the part after it (statistics). */
  resumed = false;
  private idle = 0;
  /** Seconds since the last word was stamped after a prefix pause (null: it was not, or the window is over). */
  private sincePaused: number | null = null;
  /**
   * The last stamped word, the text typed for it and keys held back since (an alias may be shorter than the shown
   * name, or a plural alias longer). `since`: seconds since the stamp or the last held key.
   */
  private spelled: { typed: string; held: string; answer: Answer; source: StampSource; since: number } | null = null;
  private warned = false;
  /** Words the game did not know, as typed (the field clears at the next key, so they are kept here). */
  readonly unknownTyped: string[] = [];
  /** Answers that do not count on this sheet (card 1 of the day already had them in this column). */
  private readonly taken = new Set<Answer>();

  constructor(letter: string, index: LetterIndex, rules: Partial<ListRules> = {}) {
    this.letter = letter;
    this.index = index;
    this.rules = { ...LIST_RULES, ...rules };
    this.typed = letter;
    this.timeLeft = this.rules.seconds;
  }

  start(): void {
    this.running = true;
  }

  /** True for an answer card 1 already had in this column. */
  isTaken(answer: Answer): boolean {
    return this.taken.has(answer);
  }

  /** Words that do not count here (already stamped on card 1 in the same column): typing one counts as a repeat. */
  exclude(names: readonly string[]): void {
    for (const name of names) {
      const answer = name ? this.index.lookup(name) : null;
      if (answer) this.taken.add(answer);
    }
  }

  /** Resumes an interrupted sheet: its words (by name) and the time that is really left. */
  restore(names: readonly string[], timeLeft: number): void {
    this.resumed = true;
    for (const name of names) {
      const answer = this.index.lookup(name);
      if (answer && !this.words.some((w) => w.answer === answer)) this.words.push({ answer, points: this.pointsFor(answer), typed: name });
    }
    this.timeLeft = Math.min(this.rules.seconds, Math.max(0, timeLeft));
  }

  get score(): number {
    return this.words.reduce((sum, w) => sum + w.points, 0);
  }

  pointsFor(answer: Answer): number {
    return this.rules.basePoints + answer.rarity * this.rules.rarityPoints;
  }

  type(ch: string): ListEvent[] {
    if (!this.accepting()) return [];
    this.stats.keys++;
    return this.holdForName(ch) ?? this.typeKey(ch);
  }

  /**
   * A word stamped at once through a shorter alias ("Kalis" -> Kalisz, "Stany" -> Stany Zjednoczone): keys that may
   * still finish its shown name are held back; the whole name typed, they vanish; any other key releases them as the
   * start of the next word ("Stany", then "Szwecja"). A longer hand-made alias ("Tulipany") is held the same way
   * when its first key keeps the rhythm of a word stamped by a key; as a whole it stays with the stamp on Done, and
   * after a pause unless the held keys with the next one start a known word (see Round.holdForName).
   */
  private holdForName(ch: string): ListEvent[] | null {
    const s = this.spelled;
    if (!s) return null;
    const fresh = this.typed === this.letter;
    const text = s.typed + s.held + ch;
    const how = fresh ? LetterIndex.spelling(text, s.answer) : null;
    const alias =
      fresh && how === null && s.source === 'typed' && (s.held !== '' || s.since < this.rules.prefixPause)
        ? this.index.aliasSpelling(text, s.answer)
        : null;
    // A space or hyphen after the whole shown name may go on to a longer hand-made alias ("Mini" + " " is on the way
    // to "Mini Cooper", "Mercedes" + " " to "Mercedes Benz"): held, it never starts the next word (review 2026-12-01).
    const goesOn = how === 'full' && /[\s-]/.test(ch) && this.index.aliasSpelling(text, s.answer) === 'prefix';
    if (how === 'prefix' || alias || goesOn) {
      s.held += ch;
      s.since = 0;
      return [];
    }
    // A whole longer alias (Aktor|ka, Marchew|ka) stays with the stamp, also typed without a pause, unless its letters
    // with this key start a known word (then they were the next word: review 2026-12-01, special columns).
    const wholeAlias = this.aliasDone();
    this.spelled = null;
    if (how === 'full') {
      // The whole shown name, and a longer alias may still go on from it ("Stany Zjednoczone" + " Ameryki"): the stamp
      // keeps listening from the name on.
      if (this.index.aliasSpelling(text, s.answer) === 'prefix') this.spelled = { ...s, typed: text, held: '', since: 0 };
      return [];
    }
    if (wholeAlias && !this.index.hasKnownPrefix(this.typed + s.held + ch)) return this.typeKey(ch);
    return [...s.held, ch].flatMap((c) => this.typeKey(c));
  }

  /** The held keys spell a whole longer alias of the stamped word ("Tulipan" + "y"): they belong to it. */
  private aliasDone(): boolean {
    const s = this.spelled;
    if (!s?.held) return false;
    const text = s.typed + s.held;
    return LetterIndex.spelling(text, s.answer) === null && this.index.aliasSpelling(text, s.answer) === 'full';
  }

  private typeKey(ch: string): ListEvent[] {
    const carried = this.carryOn(ch);
    if (carried) return carried;
    // After "unknown" the next letter starts a new word: on a list the player moves on rather than fixing.
    if (this.status === 'unknown') this.clear();
    if (this.typed === this.letter && ch.toLocaleLowerCase('pl') === this.letter.toLocaleLowerCase('pl')) return [];
    if ((ch === ' ' || ch === '-') && /[\s-]$/.test(this.typed)) return [];
    if (this.typed.length >= MAX_TEXT) return [];
    this.typed += ch;
    return this.edited();
  }

  backspace(): ListEvent[] {
    if (!this.accepting()) return [];
    this.stats.backspaces++;
    this.sincePaused = null;
    if (this.spelled?.held) {
      this.spelled.held = this.spelled.held.slice(0, -1);
      return [];
    }
    this.spelled = null;
    if (this.typed.length <= this.letter.length) return [];
    this.typed = this.typed.slice(0, -1);
    return this.edited();
  }

  /** "Done": stamp the word now if it is known; an unknown word (or an empty field) is cleared for the next one. */
  done(): ListEvent[] {
    if (!this.accepting()) return [];
    this.stats.doneKeys++;
    this.sincePaused = null;
    // Held keys were the start of a new word after all, unless they spelled a whole plural alias ("Tulipany").
    const held = this.aliasDone() ? '' : (this.spelled?.held ?? '');
    this.spelled = null;
    const released = [...held].flatMap((c) => this.typeKey(c));
    const answer = this.index.lookup(this.typed) ?? this.index.closest(this.typed);
    if (answer) return [...released, ...this.accept(answer, 'done')];
    this.clear();
    return released;
  }

  tick(dt: number): ListEvent[] {
    if (!this.running || this.ended) return [];
    const events: ListEvent[] = [];
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.stats.elapsed += dt;
    this.idle += dt;
    if (this.spelled) this.spelled.since += dt;
    if (this.sincePaused !== null) {
      this.sincePaused += dt;
      if (this.sincePaused > this.rules.continueWindow) this.sincePaused = null;
    }
    if (!this.warned && this.timeLeft <= 10) {
      this.warned = true;
      events.push({ type: 'warning' });
    }
    if (this.status === 'waiting' && this.idle >= this.rules.prefixPause) {
      const answer = this.index.lookup(this.typed);
      if (answer) events.push(...this.accept(answer, 'pause'));
    } else if (this.status === 'typing' && this.typed.length > this.letter.length && this.idle >= this.rules.unknownPause && !this.index.hasPrefix(this.typed)) {
      const near = this.index.closest(this.typed);
      events.push(...(near ? this.accept(near, 'typo') : this.markUnknown()));
    }
    if (this.timeLeft <= 0) {
      // A valid word still waiting on the prefix pause at the buzzer counts.
      events.push(...this.settle());
      this.ended = true;
      this.running = false;
      events.push({ type: 'end' });
    }
    return events;
  }

  /**
   * The open sheet moves on after a column's first word: is this key still part of the stamped word here (held for its
   * name, a plural alias, a carry-on after the pause)? Null when it is; otherwise the text that starts the next word
   * elsewhere (held keys and this key), taken out of this column. Mirrors holdForName and carryOn without typing.
   */
  splitOff(ch: string, target: LetterIndex): string | null {
    if (!this.accepting() || this.typed !== this.letter) return null;
    const s = this.spelled;
    if (s) {
      const text = s.typed + s.held + ch;
      const how = LetterIndex.spelling(text, s.answer);
      const alias = how === null && s.source === 'typed' && (s.held !== '' || s.since < this.rules.prefixPause) ? this.index.aliasSpelling(text, s.answer) : null;
      if (how !== null || alias) return null;
    }
    const last = this.words.at(-1);
    if (this.sincePaused !== null && last && this.index.hasLonger(last.typed + ch, last.answer, true)) return null;
    // Whether the held keys with this one start a known word is asked of the column they go to (Round.holdForName).
    const wholeAlias = !!s && this.aliasDone() && !target.hasKnownPrefix(this.typed + s.held + ch);
    const held = s && !wholeAlias ? s.held : '';
    this.spelled = null;
    this.sincePaused = null;
    return held + ch;
  }

  /** The player leaves this column (open sheet): a valid word in progress is stamped, anything else is cleared. */
  leave(): ListEvent[] {
    if (!this.accepting()) return [];
    const events = this.done();
    this.stats.doneKeys--;
    return events;
  }

  /** Ends now (the Finish button). */
  quit(): ListEvent[] {
    if (!this.accepting()) return [];
    const events = this.settle();
    this.ended = true;
    this.running = false;
    return [...events, { type: 'end' }];
  }

  /** A valid word (or one typo away) still in the field when the sheet ends counts. */
  private settle(): ListEvent[] {
    if (this.typed.length <= this.letter.length) return [];
    const answer = this.index.lookup(this.typed) ?? this.index.closest(this.typed);
    return answer ? this.accept(answer, 'settle') : [];
  }

  private accepting(): boolean {
    return this.running && !this.ended;
  }

  private edited(): ListEvent[] {
    this.idle = 0;
    const answer = this.index.lookup(this.typed);
    // The tail of a source and town aliases wait for the pause; everything else stamps at once.
    if (answer && this.index.stampsAtOnce(this.typed, answer) && !this.index.hasLonger(this.typed)) return this.accept(answer, 'typed');
    this.status = answer ? 'waiting' : 'typing';
    return [];
  }

  private accept(answer: Answer, source: StampSource): ListEvent[] {
    const typed = this.typed;
    // Stamped by the typo tolerance: after a pause, or on Done / the end when only closest() knew the word.
    const typo = source === 'typo' || ((source === 'done' || source === 'settle') && !this.index.lookup(typed));
    const existing = this.words.findIndex((w) => w.answer === answer);
    this.clear();
    // Keys that still spell this name (stamped through a shorter alias) belong to it, also for a repeated word.
    this.spelled = { typed, held: '', answer, source, since: 0 };
    if (existing >= 0 || this.taken.has(answer)) {
      this.stats.duplicates++;
      return [{ type: 'duplicate', index: existing }];
    }
    const points = this.pointsFor(answer);
    this.words.push({ answer, points, typed, ...(typo ? { typo: true } : {}) });
    this.sincePaused = source === 'pause' ? 0 : null;
    return [{ type: 'stamp', answer, points, index: this.words.length - 1 }];
  }

  /** The pause stamped "Kolo", but the next key keeps spelling "Kolobrzeg": take that stamp back and go on. */
  private carryOn(ch: string): ListEvent[] | null {
    const since = this.sincePaused;
    this.sincePaused = null;
    if (since === null || this.typed !== this.letter) return null;
    const last = this.words.at(-1);
    if (!last || !this.index.hasLonger(last.typed + ch, last.answer, true)) return null;
    this.words.pop();
    this.stats.carried++;
    this.typed = last.typed + ch;
    return [{ type: 'unstamp', index: this.words.length }, ...this.edited()];
  }

  private markUnknown(): ListEvent[] {
    if (this.status === 'unknown') return [];
    this.status = 'unknown';
    this.stats.unknowns++;
    // Kept for the review of unknown words (word-reports.ts): the field clears at the next key.
    const word = this.typed.trim();
    if (word.length >= this.letter.length + 2 && !this.unknownTyped.includes(word)) this.unknownTyped.push(word);
    return [{ type: 'unknown' }];
  }

  private clear(): void {
    this.typed = this.letter;
    this.status = 'typing';
    this.idle = 0;
  }
}
