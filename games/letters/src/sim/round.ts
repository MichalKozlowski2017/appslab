/**
 * One round: a letter, a few columns, 60 seconds. Pure state machine driven by key presses and `tick(dt)`.
 * The scene turns the returned events into juice.
 */
import { type Answer, answerKey, type CategoryId, LetterIndex } from './dictionary.ts';

/** Key of a word in the week's used list: the same word in the same column. */
export const usedKey = (category: CategoryId, name: string): string => `${category}:${answerKey(name)}`;

/**
 * What gave a column its stamp: a key ('typed', stamped at once), the prefix pause, Done, leaving the column or the
 * end ('settle'), or the typo tolerance after a pause. Decisions after a stamp read this, not a flag of another
 * meaning (code-35: `!waited` also covered Done and a tap on a column).
 */
export type StampSource = 'typed' | 'pause' | 'done' | 'settle' | 'typo';

export type SlotStatus = 'empty' | 'typing' | 'waiting' | 'unknown' | 'stamped';

export interface Slot {
  readonly category: CategoryId;
  readonly index: LetterIndex;
  /** What the player typed, including the round letter (raw: "Kolo" without diacritics, not the proper spelling). */
  typed: string;
  status: SlotStatus;
  answer: Answer | null;
  /** Seconds since the last edit of this slot. */
  idle: number;
  /** The stamp came after a prefix pause (used to count wrong early stamps). */
  waitedStamp: boolean;
  /** Stamped by the typo tolerance (one edit away from the answer): counted by the statistics. */
  typo?: boolean;
}

/** What a column shows: the stamped answer's proper spelling, otherwise what was typed. */
export const shownText = (slot: Slot): string => (slot.status === 'stamped' && slot.answer ? slot.answer.name : slot.typed);

export type RoundEvent =
  | { type: 'stamp'; slot: number; answer: Answer; points: number; used: boolean }
  | { type: 'unstamp'; slot: number }
  | { type: 'unknown'; slot: number }
  | { type: 'select'; slot: number }
  | { type: 'warning' }
  | { type: 'end'; reason: 'time' | 'filled' | 'quit' };

/** Tuning knobs (playtests can override them from the URL). */
export interface RoundRules {
  seconds: number;
  /** Pause before a prefix-ambiguous word gets its stamp ("Kolo" vs "Kolobrzeg"). */
  prefixPause: number;
  /** Pause before an unknown word shows "not in my list". */
  unknownPause: number;
  /**
   * After a pause stamp, keys that keep spelling a longer answer still go to that column for this long
   * (the player was only slow on "Kolo|brzeg").
   */
  continueWindow: number;
  /** Delay between filling the last column and the end (time to reopen one). */
  filledGrace: number;
  /** Points for any correct answer. */
  basePoints: number;
  /** Points per rarity level (0..5) on top of the base: stamps are worth 50..100. */
  rarityPoints: number;
  /** Ranked play: +1 point per full second left when the last column got its stamp (full rounds only). */
  speedBonus: boolean;
  /**
   * Ranked play: words this player already stamped in the same column this week (usedKey). They score the base
   * only, so one learned list cannot beat the record again and again; the list resets for everyone with the board.
   */
  used: ReadonlySet<string>;
  /** No clock (training): the round ends with Finish or when every column is stamped. */
  untimed: boolean;
}

export const DEFAULT_RULES: RoundRules = {
  seconds: 60,
  prefixPause: 0.6,
  unknownPause: 0.9,
  continueWindow: 1.5,
  filledGrace: 0.8,
  basePoints: 50,
  rarityPoints: 10,
  speedBonus: false,
  used: new Set(),
  untimed: false,
};

/** Counters for `?diag` and playtest reports. */
export interface RoundStats {
  keys: number;
  backspaces: number;
  stamps: number;
  reopens: number;
  /** Reopened right after a prefix-pause stamp: the pause cut a longer word short. */
  earlyStamps: number;
  unknowns: number;
  doneKeys: number;
  /** Seconds the clock ran. */
  elapsed: number;
}

const MAX_TEXT = 28;

export class Round {
  readonly letter: string;
  readonly slots: Slot[];
  readonly rules: RoundRules;
  readonly stats: RoundStats = {
    keys: 0,
    backspaces: 0,
    stamps: 0,
    reopens: 0,
    earlyStamps: 0,
    unknowns: 0,
    doneKeys: 0,
    elapsed: 0,
  };
  active = 0;
  timeLeft: number;
  running = false;
  ended = false;
  /** Restored after the app was closed: the typing counters cover only the part after it (statistics). */
  resumed = false;
  private filledFor = -1;
  /** Seconds left when every column had its stamp (the latest time all of them were stamped). */
  private filledAt = 0;
  endReason: 'time' | 'filled' | 'quit' | null = null;
  /** Column stamped after a prefix pause, while the player may still be typing the longer word. */
  private pausedStamp: number | null = null;
  /**
   * The last stamped column, the text typed for it and keys held back since (an alias may be shorter than the shown
   * name, or a plural alias longer). `since`: seconds since the stamp or the last held key.
   */
  private spelled: { slot: number; typed: string; held: string; source: StampSource; since: number } | null = null;
  private warned = false;

  constructor(letter: string, indexes: readonly LetterIndex[], rules: Partial<RoundRules> = {}) {
    this.letter = letter;
    this.rules = { ...DEFAULT_RULES, ...rules };
    this.timeLeft = this.rules.seconds;
    this.slots = indexes.map((index) => ({
      category: index.category,
      index,
      typed: letter,
      status: 'empty',
      answer: null,
      idle: 0,
      waitedStamp: false,
    }));
  }

  /**
   * Restores an interrupted round: typed text per column (known words get their stamps again, silently) and the
   * time left. Used when the letter of the day resumes after the app was closed.
   */
  restore(typed: readonly string[], timeLeft: number): void {
    this.resumed = true;
    this.slots.forEach((slot, i) => {
      const t = typed[i];
      if (!t || !t.startsWith(this.letter)) return;
      slot.typed = t;
      const answer = slot.index.lookup(t);
      if (answer) {
        slot.status = 'stamped';
        slot.answer = answer;
      } else slot.status = t.length > this.letter.length ? 'typing' : 'empty';
    });
    this.timeLeft = Math.min(this.rules.seconds, Math.max(0, timeLeft));
    const open = this.slots.findIndex((s) => s.status !== 'stamped');
    this.active = open < 0 ? 0 : open;
  }

  /** Starts the clock (after the drum stops). */
  start(): void {
    this.running = true;
  }

  get score(): number {
    return this.slots.reduce((sum, s) => sum + (s.answer ? this.pointsFor(s.answer, s.category) : 0), 0) + this.speedPoints;
  }

  /** Ranked speed bonus: seconds left when the round was completed (0 for an incomplete or finished-early round). */
  /** Seconds from the start when every column had its stamp (null when the round did not end complete). */
  get filledElapsed(): number | null {
    return this.endReason === 'filled' ? this.rules.seconds - this.filledAt : null;
  }

  get speedPoints(): number {
    if (!this.rules.speedBonus || this.rules.untimed || this.endReason !== 'filled') return 0;
    return Math.max(0, Math.floor(this.filledAt));
  }

  get maxScore(): number {
    return this.slots.length * (this.rules.basePoints + 5 * this.rules.rarityPoints) + (this.rules.speedBonus ? this.rules.seconds : 0);
  }

  /** The word was already stamped in this column this week (ranked): base points only. */
  isUsed(answer: Answer, category: CategoryId): boolean {
    return this.rules.used.has(usedKey(category, answer.name));
  }

  pointsFor(answer: Answer, category: CategoryId): number {
    return this.rules.basePoints + (this.isUsed(answer, category) ? 0 : answer.rarity * this.rules.rarityPoints);
  }

  /** A letter key (or space / hyphen). */
  type(ch: string): RoundEvent[] {
    if (!this.accepting()) return [];
    this.stats.keys++;
    return this.holdForName(ch) ?? this.typeKey(ch);
  }

  private typeKey(ch: string): RoundEvent[] {
    const carried = this.carryOn(ch);
    if (carried) return carried;
    const slot = this.at(this.active);
    if (slot.status === 'stamped') return [];
    // The round letter is already there: typing it again first ("B" + "brazylia") is ignored.
    if (slot.typed === this.letter && ch.toLocaleLowerCase('pl') === this.letter.toLocaleLowerCase('pl')) return [];
    if ((ch === ' ' || ch === '-') && /[\s-]$/.test(slot.typed)) return [];
    if (slot.typed.length >= MAX_TEXT) return [];
    slot.typed += ch;
    return this.edited(this.active);
  }

  /**
   * A word stamped at once through a shorter alias ("Kalis" -> Kalisz, "Stany" -> Stany Zjednoczone): keys that may
   * still be finishing its shown name are held back. The whole name typed: they were its letters and vanish.
   * The same for a longer hand-made alias ("Tulipan" stamped, then "y" of "Tulipany") when its first key keeps the
   * rhythm of a word stamped by a key (later ones may follow a pause: "Kote|k"). A whole alias stays with the stamp
   * on Done, and after a pause unless the held keys with the next one start a known word in the open column ("Pajak",
   * "i", pause, "otr" is Piotr; "Tulipany", pause, "omasz" is Tomasz). Without a pause they go next, as before.
   * Any other key: the held keys were the start of the next word ("Stany", then "Szymon") and are typed there.
   * Returns null when the key is not held (type it normally).
   */
  private holdForName(ch: string): RoundEvent[] | null {
    const s = this.spelled;
    if (!s) return null;
    const prev = this.at(s.slot);
    const fresh = s.slot === this.active || this.at(this.active).typed === this.letter;
    const answer = fresh && prev.status === 'stamped' ? prev.answer : null;
    const text = s.typed + s.held + ch;
    const how = answer ? LetterIndex.spelling(text, answer) : null;
    const alias =
      answer && how === null && s.source === 'typed' && (s.held !== '' || s.since < this.rules.prefixPause)
        ? prev.index.aliasSpelling(text, answer)
        : null;
    if (how === 'prefix' || alias) {
      s.held += ch;
      s.since = 0;
      return [];
    }
    const wholeAlias = s.since >= this.rules.prefixPause && this.aliasDone();
    this.spelled = null;
    if (how === 'full') return [];
    const open = this.at(this.active);
    if (wholeAlias && !open.index.hasKnownPrefix(open.typed + s.held + ch)) return this.typeKey(ch);
    return [...s.held, ch].flatMap((c) => this.typeKey(c));
  }

  /** The held keys spell a whole longer alias of the stamped word ("Tulipan" + "y"): they belong to it. */
  private aliasDone(): boolean {
    const s = this.spelled;
    if (!s?.held) return false;
    const prev = this.at(s.slot);
    if (prev.status !== 'stamped' || !prev.answer) return false;
    const text = s.typed + s.held;
    return LetterIndex.spelling(text, prev.answer) === null && prev.index.aliasSpelling(text, prev.answer) === 'full';
  }

  /** Keys are held for a longer alias, not for the shown name (only those can be released on a tap). */
  private heldForAlias(): boolean {
    const s = this.spelled;
    if (!s?.held) return false;
    const prev = this.at(s.slot);
    return prev.status === 'stamped' && !!prev.answer && LetterIndex.spelling(s.typed + s.held, prev.answer) === null;
  }

  /** Types the held keys into the next word now (Done, or a tap on a column after keys held for an alias). */
  private releaseHeld(): RoundEvent[] {
    const held = this.spelled?.held ?? '';
    this.spelled = null;
    return [...held].flatMap((c) => this.typeKey(c));
  }

  /**
   * The pause stamped "Kolo" but the next key continues "Kolobrzeg": reopen that column and keep typing there.
   * Works when the cursor already moved to an empty column, and when there was no column left to move to.
   */
  private carryOn(ch: string): RoundEvent[] | null {
    const i = this.pausedStamp;
    this.pausedStamp = null;
    if (i === null) return null;
    const prev = this.at(i);
    const cursorFresh = i === this.active || this.at(this.active).typed === this.letter;
    if (!cursorFresh || prev.status !== 'stamped' || prev.idle > this.rules.continueWindow) return null;
    // Only a longer, different word carries on ("Kolo|brzeg"); more of the stamped name is held by holdForName.
    if (!prev.index.hasLonger(prev.typed + ch, prev.answer ?? undefined, true)) return null;
    const events = this.reopen(i);
    if (i !== this.active) events.push({ type: 'select', slot: i });
    this.active = i;
    prev.typed += ch;
    return [...events, ...this.edited(i)];
  }

  backspace(): RoundEvent[] {
    if (!this.accepting()) return [];
    const slot = this.at(this.active);
    this.stats.backspaces++;
    this.pausedStamp = null;
    if (this.spelled?.held) {
      this.spelled.held = this.spelled.held.slice(0, -1);
      return [];
    }
    this.spelled = null;
    if (slot.status === 'stamped') return this.reopen(this.active);
    if (slot.typed.length <= this.letter.length) return [];
    slot.typed = slot.typed.slice(0, -1);
    return this.edited(this.active);
  }

  /** The "done" key: stamp now if the word is known, otherwise say it is not. */
  done(): RoundEvent[] {
    if (!this.accepting()) return [];
    this.stats.doneKeys++;
    if (this.aliasDone()) {
      // "Tulipany" + Done: the plural was the stamped word, nothing goes to the next column.
      this.spelled = null;
      return this.finishWord();
    }
    if (this.spelled?.held) {
      const released = this.releaseHeld();
      return [...released, ...this.finishWord()];
    }
    this.spelled = null;
    return this.finishWord();
  }

  private finishWord(): RoundEvent[] {
    const slot = this.at(this.active);
    if (slot.status === 'stamped') return this.advance();
    this.pausedStamp = null;
    const answer = slot.index.lookup(slot.typed) ?? slot.index.closest(slot.typed);
    if (answer) return this.stamp(this.active, answer, 'done');
    if (slot.typed.length > this.letter.length) return this.markUnknown(this.active);
    return this.advance();
  }

  /** Tap on a column: make it active; a stamped column opens again for editing. */
  select(i: number): RoundEvent[] {
    if (!this.accepting() || i < 0 || i >= this.slots.length) return [];
    this.pausedStamp = null;
    // Keys held for a longer alias are typed first, as they were before aliases were held ("Pajak", "i", tap: "Pi");
    // a tap gives no next key to tell a plural from the next word. Keys held for the shown name are dropped, as before.
    const events: RoundEvent[] = this.heldForAlias() ? this.releaseHeld() : [];
    this.spelled = null;
    const left = this.active;
    if (i !== left) {
      this.active = i;
      events.push({ type: 'select', slot: i });
      // Leaving a reopened column with a valid word keeps its points.
      events.push(...this.settle(left));
    }
    if (this.at(i).status === 'stamped') events.push(...this.reopen(i));
    return events;
  }

  /** The player ends the round now ("Finish"): valid words still waiting get their stamps first. */
  quit(): RoundEvent[] {
    if (this.ended || !this.running) return [];
    const events = this.finish('quit');
    // Every column stamped (also by the settle at the buzzer): a complete round keeps its speed bonus.
    if (this.slots.every((s) => s.status === 'stamped')) {
      if (this.filledFor < 0) this.filledAt = this.timeLeft;
      this.endReason = 'filled';
    }
    return events;
  }

  tick(dt: number): RoundEvent[] {
    if (!this.running || this.ended) return [];
    const events: RoundEvent[] = [];
    if (!this.rules.untimed) this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.stats.elapsed += dt;
    if (this.spelled) this.spelled.since += dt;
    if (!this.rules.untimed && !this.warned && this.timeLeft <= 10) {
      this.warned = true;
      events.push({ type: 'warning' });
    }
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.at(i);
      slot.idle += dt;
      if (slot.status === 'waiting' && slot.idle >= this.rules.prefixPause) {
        const answer = slot.index.lookup(slot.typed);
        if (answer) events.push(...this.stamp(i, answer, 'pause'));
      } else if (slot.status === 'typing' && slot.idle >= this.rules.unknownPause && !slot.index.hasPrefix(slot.typed)) {
        // One typo away from a single answer ("Marakech" -> Marrakesz): accept it; otherwise "not in my list".
        const near = slot.index.closest(slot.typed);
        events.push(...(near ? this.stamp(i, near, 'typo') : this.markUnknown(i)));
      }
    }
    if (this.slots.every((s) => s.status === 'stamped')) {
      if (this.filledFor < 0) {
        this.filledFor = 0;
        this.filledAt = this.timeLeft;
      }
      this.filledFor += dt;
      if (this.filledFor >= this.rules.filledGrace) events.push(...this.finish('filled'));
    } else this.filledFor = -1;
    if (!this.ended && !this.rules.untimed && this.timeLeft <= 0) events.push(...this.finish('time'));
    return events;
  }

  private at(i: number): Slot {
    const slot = this.slots[i];
    if (!slot) throw new Error(`Round: no column ${i}`);
    return slot;
  }

  private accepting(): boolean {
    return this.running && !this.ended;
  }

  private edited(i: number): RoundEvent[] {
    const slot = this.at(i);
    slot.idle = 0;
    if (slot.typed.length <= this.letter.length) {
      slot.status = 'empty';
      return [];
    }
    const answer = slot.index.lookup(slot.typed);
    // The tail of a source ("Stas", 5 people) and town aliases ("Lon" for London) wait for the pause like a prefix,
    // so "Stasia" and "Londek" can be finished; everything else stamps at once.
    if (answer && slot.index.stampsAtOnce(slot.typed, answer) && !slot.index.hasLonger(slot.typed)) return this.stamp(i, answer, 'typed');
    slot.status = answer ? 'waiting' : 'typing';
    return [];
  }

  /** A column that is not stamped but holds a valid word (reopened, or waiting on a prefix) gets its stamp now. */
  private settle(i: number): RoundEvent[] {
    const slot = this.at(i);
    if (slot.status === 'stamped' || slot.status === 'empty') return [];
    const answer = slot.index.lookup(slot.typed) ?? slot.index.closest(slot.typed);
    return answer ? this.stamp(i, answer, 'settle') : [];
  }

  private stamp(i: number, answer: Answer, source: StampSource): RoundEvent[] {
    const slot = this.at(i);
    const waited = source === 'pause';
    slot.status = 'stamped';
    slot.answer = answer;
    slot.waitedStamp = waited;
    // Stamped by the typo tolerance: after a pause, or on Done / the end when only closest() knew the word.
    slot.typo = source === 'typo' || ((source === 'done' || source === 'settle') && !slot.index.lookup(slot.typed));
    slot.idle = 0;
    this.pausedStamp = waited ? i : null;
    this.spelled = { slot: i, typed: slot.typed, held: '', source, since: 0 };
    this.stats.stamps++;
    const events: RoundEvent[] = [{ type: 'stamp', slot: i, answer, points: this.pointsFor(answer, slot.category), used: this.isUsed(answer, slot.category) }];
    if (i === this.active) events.push(...this.advance());
    return events;
  }

  private reopen(i: number): RoundEvent[] {
    const slot = this.at(i);
    this.stats.reopens++;
    if (slot.waitedStamp && slot.idle < 2) this.stats.earlyStamps++;
    slot.status = 'typing';
    slot.answer = null;
    slot.waitedStamp = false;
    slot.idle = 0;
    return [{ type: 'unstamp', slot: i }];
  }

  private markUnknown(i: number): RoundEvent[] {
    const slot = this.at(i);
    if (slot.status === 'unknown') return [];
    slot.status = 'unknown';
    this.stats.unknowns++;
    return [{ type: 'unknown', slot: i }];
  }

  /** Moves the cursor to the next column without a stamp (wraps around). */
  private advance(): RoundEvent[] {
    for (let step = 1; step <= this.slots.length; step++) {
      const i = (this.active + step) % this.slots.length;
      if (this.at(i).status !== 'stamped') {
        this.active = i;
        return [{ type: 'select', slot: i }];
      }
    }
    return [];
  }

  private finish(reason: 'time' | 'filled' | 'quit'): RoundEvent[] {
    // A valid word still waiting on the prefix pause at the buzzer counts.
    const events: RoundEvent[] = [];
    for (let i = 0; i < this.slots.length; i++) events.push(...this.settle(i).filter((e) => e.type === 'stamp'));
    this.ended = true;
    this.running = false;
    this.endReason = reason;
    return [...events, { type: 'end', reason }];
  }
}

/**
 * Words the dictionary did not know at the end of a round: typed, not stamped, at least two letters after the
 * round letter, and not an unfinished start of a known answer ("Krak" when the time ran out).
 */
export function unknownWords(round: Round): { c: CategoryId; l: string; w: string }[] {
  return round.slots
    .filter((s) => !s.answer && s.typed.trim().length >= round.letter.length + 2 && !s.index.hasPrefix(s.typed))
    .map((s) => ({ c: s.category, l: round.letter, w: s.typed.trim() }));
}
