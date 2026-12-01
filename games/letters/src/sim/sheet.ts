/**
 * The open sheet (owner, 2026-12-01: "four categories, as many words in each as you know, still 60 s; filling every
 * category with at least one word scores most, every other word is a bonus"). The School plays it.
 *
 * Four columns, each a ListRound on the round letter, one shared clock. The first word of a column goes on to the
 * next empty column, as on the classic sheet; once every column has a word the cursor stays and the player picks
 * a column with a tap. The round always runs the whole minute (no STOP, no speed bonus): time turns into words.
 */
import type { Answer, CategoryId, LetterIndex } from './dictionary.ts';
import { type ListEvent, ListRound, type ListRules } from './list.ts';

export interface SheetRules {
  seconds: number;
  /** The first word of a column: base + rarity points (the classic stamp). */
  firstBase: number;
  firstRarity: number;
  /** Every column has a word: a one-time bonus. */
  fullBonus: number;
  /** Any further word: base + rarity points, worth `decay` less for each word already in its column, down to `floor`. */
  extraBase: number;
  extraRarity: number;
  decay: number;
  floor: number;
}

export const SHEET_RULES: SheetRules = {
  seconds: 60,
  firstBase: 50,
  firstRarity: 10,
  fullBonus: 100,
  extraBase: 20,
  extraRarity: 5,
  decay: 0.2,
  floor: 0.4,
};

/** Points of the `n`-th word (0 = first) of a column. Shared by the player and the opponent. */
export function wordPoints(rules: SheetRules, answer: Answer, n: number): number {
  if (n === 0) return rules.firstBase + rules.firstRarity * answer.rarity;
  const factor = Math.max(rules.floor, 1 - rules.decay * (n - 1));
  return Math.round((rules.extraBase + rules.extraRarity * answer.rarity) * factor);
}

/** Score of a sheet: every word by its place in its column, plus the bonus when every column has a word. */
export function sheetScore(rules: SheetRules, columns: readonly (readonly Answer[])[]): number {
  let score = 0;
  for (const words of columns) words.forEach((a, n) => (score += wordPoints(rules, a, n)));
  return score + (columns.length > 0 && columns.every((w) => w.length > 0) ? rules.fullBonus : 0);
}

export type SheetEvent =
  | { type: 'stamp'; column: number; answer: Answer; points: number; index: number; first: boolean }
  | { type: 'unstamp'; column: number; index: number }
  | { type: 'duplicate'; column: number; index: number }
  | { type: 'unknown'; column: number }
  /** Every column has a word now (the bonus is in the score). */
  | { type: 'full' }
  | { type: 'select'; column: number }
  | { type: 'warning' }
  | { type: 'end'; reason: 'time' | 'quit' };

export class SheetRound {
  readonly letter: string;
  readonly rules: SheetRules;
  readonly columns: ListRound[];
  readonly categories: CategoryId[];
  active = 0;
  running = false;
  ended = false;
  endReason: 'time' | 'quit' | null = null;
  /**
   * The column whose first word was just stamped, while the cursor already moved on to the next empty column: its
   * keys may still belong to the stamped word (its name, a plural alias, a carry-on after the pause).
   */
  private prev: number | null = null;
  /** The bonus moment was shown: once a round, even if a carried word empties a column for a moment. */
  private fullShown = false;

  constructor(letter: string, indexes: readonly LetterIndex[], rules: Partial<SheetRules> = {}, listRules: Partial<ListRules> = {}) {
    this.letter = letter;
    this.rules = { ...SHEET_RULES, ...rules };
    this.columns = indexes.map((idx) => new ListRound(letter, idx, { ...listRules, seconds: this.rules.seconds }));
    this.categories = indexes.map((idx) => idx.category);
  }

  get timeLeft(): number {
    return this.columns[0]!.timeLeft;
  }

  get elapsed(): number {
    return this.rules.seconds - this.timeLeft;
  }

  get score(): number {
    return sheetScore(this.rules, this.columns.map((c) => c.words.map((w) => w.answer)));
  }

  get full(): boolean {
    return this.columns.every((c) => c.words.length > 0);
  }

  get wordCount(): number {
    return this.columns.reduce((n, c) => n + c.words.length, 0);
  }

  /** Points of the word at `index` in `column` (by its place in the column). */
  pointsAt(column: number, index: number): number {
    const word = this.columns[column]?.words[index];
    return word ? wordPoints(this.rules, word.answer, index) : 0;
  }

  start(): void {
    this.running = true;
    for (const c of this.columns) c.start();
  }

  type(ch: string): SheetEvent[] {
    if (!this.accepting()) return [];
    if (this.prev !== null) {
      const prev = this.prev;
      const text = this.columns[prev]!.splitOff(ch, this.columns[this.active]!.index);
      if (text === null) {
        // Still the stamped word: held for its name, or carried on to a longer word (then the cursor goes back).
        const events = this.wrap(prev, this.columns[prev]!.type(ch));
        if (events.some((e) => e.type === 'unstamp')) {
          this.prev = null;
          this.active = prev;
          events.push({ type: 'select', column: prev });
        }
        return this.after(events);
      }
      this.prev = null;
      const events: SheetEvent[] = [];
      for (const c of text) events.push(...this.wrap(this.active, this.columns[this.active]!.type(c)));
      return this.after(events);
    }
    return this.after(this.wrap(this.active, this.columns[this.active]!.type(ch)));
  }

  backspace(): SheetEvent[] {
    if (!this.accepting()) return [];
    // A backspace right after a first word means the new word has not started: the stamped one is final.
    this.release();
    return this.after(this.wrap(this.active, this.columns[this.active]!.backspace()));
  }

  /** "Done": stamps the word in the active column now. */
  done(): SheetEvent[] {
    if (!this.accepting()) return [];
    const events = this.release();
    events.push(...this.wrap(this.active, this.columns[this.active]!.done()));
    return this.after(events);
  }

  /** A tap on a column: it becomes active; a word in progress in the column left is stamped if it is valid. */
  select(i: number): SheetEvent[] {
    if (!this.accepting() || i < 0 || i >= this.columns.length) return [];
    // A tap on the column the cursor already moved to: the word before is final, the next one starts here.
    if (i === this.active) return this.after(this.release());
    const events = this.release();
    events.push(...this.wrap(this.active, this.columns[this.active]!.leave()));
    this.active = i;
    events.push({ type: 'select', column: i });
    return this.after(events);
  }

  tick(dt: number): SheetEvent[] {
    if (!this.running || this.ended) return [];
    const events: SheetEvent[] = [];
    let end = false;
    this.columns.forEach((c, i) => {
      for (const e of c.tick(dt)) {
        if (e.type === 'warning') {
          if (i === 0) events.push(e);
        } else if (e.type === 'end') end = true;
        else events.push(...this.wrap(i, [e]));
      }
    });
    if (end) {
      this.ended = true;
      this.running = false;
      this.endReason = 'time';
      events.push({ type: 'end', reason: 'time' });
    }
    return this.after(events);
  }

  /** Ends now (Finish): words still waiting are stamped first. */
  quit(): SheetEvent[] {
    if (!this.accepting()) return [];
    const events: SheetEvent[] = this.release();
    this.columns.forEach((c, i) => {
      for (const e of c.quit()) if (e.type !== 'end') events.push(...this.wrap(i, [e]));
    });
    this.ended = true;
    this.running = false;
    this.endReason = 'quit';
    events.push({ type: 'end', reason: 'quit' });
    return this.after(events);
  }

  private accepting(): boolean {
    return this.running && !this.ended;
  }

  private nextEmpty(from: number): number | null {
    for (let k = 1; k < this.columns.length; k++) {
      const i = (from + k) % this.columns.length;
      if (this.columns[i]!.words.length === 0) return i;
    }
    return null;
  }

  /** The column that may still claim keys gives them up (they were its letters or start nothing). */
  private release(): SheetEvent[] {
    if (this.prev === null) return [];
    const prev = this.prev;
    this.prev = null;
    return this.wrap(prev, this.columns[prev]!.leave());
  }

  /** Column events in sheet terms, with the sheet's points. The first word of the active column moves the cursor on. */
  private wrap(column: number, events: ListEvent[]): SheetEvent[] {
    const out: SheetEvent[] = [];
    for (const e of events) {
      if (e.type === 'stamp') {
        const first = e.index === 0;
        out.push({ type: 'stamp', column, answer: e.answer, points: this.pointsAt(column, e.index), index: e.index, first });
        const next = first && column === this.active ? this.nextEmpty(column) : null;
        if (next !== null) {
          this.prev = column;
          this.active = next;
          out.push({ type: 'select', column: next });
        }
      } else if (e.type === 'unstamp') out.push({ type: 'unstamp', column, index: e.index });
      else if (e.type === 'duplicate') out.push({ type: 'duplicate', column, index: e.index });
      else if (e.type === 'unknown') out.push({ type: 'unknown', column });
    }
    return out;
  }

  /** The bonus moment: the sheet became full for the first time (shown once, and before the end of the round). */
  private after(events: SheetEvent[]): SheetEvent[] {
    if (this.fullShown || !this.full) return events;
    this.fullShown = true;
    const end = events.findIndex((e) => e.type === 'end');
    if (end < 0) events.push({ type: 'full' });
    else events.splice(end, 0, { type: 'full' });
    return events;
  }

}
