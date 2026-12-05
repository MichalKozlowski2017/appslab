import { clamp } from '@appslab/core';
import type { Life } from './life.ts';
import { GIFTS, type GiftId, type Keepsake } from './things.ts';

/** What the player did with the thing the kitten brought. */
export type Reaction = 'play' | 'cuddle' | 'take';

export interface Day {
  /** Local date, see `dayKey`. */
  date: string;
  gift: GiftId;
  reaction: Reaction | null;
  /** Pranks that worked minus pranks the player stopped in time. */
  pranks: number;
  /** The kitten took the gift out of the basket. */
  stolenBack: boolean;
}

export interface Save {
  /** Needs, health and possessions. Null in saves from before the kitten had a flat. */
  life: Life | null;
  name: string;
  /** -0.5 a cuddler, 0.5 a rascal. */
  wild: number;
  days: Day[];
  basket: Keepsake[];
  /** When the game was opened. Stays on the phone: the prototype asks whether anybody looks in the morning. */
  opened: string[];
  /** Test builds can move on to the next morning. */
  skip: number;
  music: boolean;
  sounds: boolean;
  /** The kitten may call the player back with reminders. Null until it has asked. */
  calls: boolean | null;
  /** Anonymous statistics (`stats.ts`): on unless the player switched them off. */
  stats: boolean;
  /** Feasts it got a present for, see `holiday`. */
  feasts: string[];
}

export const NEW_SAVE: Save = { life: null, name: '', wild: 0, days: [], basket: [], opened: [], skip: 0, music: true, sounds: true, calls: null, stats: true, feasts: [] };

/** A day starts at 4 in the morning, so playing after midnight does not use up the next gift. */
export const DAWN = 4;
const TRAIT = { play: 0.6, cuddle: -0.6, take: 0 } satisfies Record<Reaction, number>;
const PRANK = 0.1;
/** Opening the game again within a few minutes is the same visit. */
const VISIT_MINUTES = 10;
const MAX_OPENED = 200;
const LYING = 5;

export function dayKey(now: Date, skip = 0): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + skip, now.getHours() - DAWN, now.getMinutes());
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The kitten's days: one gift every morning, and a character that grows out of how the player answers it. */
export class Story {
  readonly save: Save;

  constructor(save: Save) {
    this.save = save;
  }

  get today(): Day | null {
    return this.save.days.at(-1) ?? null;
  }

  get yesterday(): Day | null {
    return this.save.days.at(-2) ?? null;
  }

  /** 0 a cuddler, 1 a rascal, 0.5 a kitten that does not know yet. */
  get wild(): number {
    return clamp(0.5 + this.save.wild, 0, 1);
  }

  /** Things the kitten has brought so far. */
  get owned(): GiftId[] {
    return GIFTS.filter((id) => this.save.days.some((d) => d.gift === id));
  }

  /** Call whenever the game comes to the front. Returns true on a new day, when the kitten has something for the player. */
  visit(now: Date): boolean {
    const { save } = this;
    const last = save.opened.at(-1);
    if (!last || Math.abs(now.getTime() - Date.parse(last)) > VISIT_MINUTES * 60_000) {
      save.opened.push(now.toISOString());
      save.opened.splice(0, save.opened.length - MAX_OPENED);
    }
    return this.dawn(now);
  }

  dawn(now: Date): boolean {
    const { save } = this;
    const date = dayKey(now, save.skip);
    // Any other date counts, also an earlier one: a clock set back must not stop the gifts.
    if (this.today?.date === date) return false;
    if (this.today) {
      const { reaction, pranks } = this.today;
      save.wild = clamp(save.wild + (reaction ? TRAIT[reaction] : 0) + clamp(pranks, -2, 2) * PRANK, -0.5, 0.5);
    }
    const gift = this.nextGift();
    save.days.push({ date, gift, reaction: null, pranks: 0, stolenBack: save.basket.includes(gift) });
    save.basket = save.basket.filter((id) => id !== gift);
    // Only the latest things lie about, the others are put away.
    const recent = [...new Set(save.days.map((d) => d.gift).reverse())].slice(0, LYING);
    save.basket.push(...this.owned.filter((id) => !recent.includes(id) && !save.basket.includes(id)));
    return true;
  }

  /** Only the first answer of the day counts. */
  react(reaction: Reaction): boolean {
    if (!this.today || this.today.reaction) return false;
    this.today.reaction = reaction;
    return true;
  }

  prank(worked: boolean): void {
    if (this.today) this.today.pranks += worked ? 1 : -1;
  }

  private nextGift(): GiftId {
    const { days, basket } = this.save;
    const last = days.at(-1);
    if (last?.reaction === 'take' && !last.stolenBack && basket.includes(last.gift)) return last.gift;
    const brought = days.map((d) => d.gift);
    const fresh = GIFTS.find((id) => !brought.includes(id));
    // Once everything is here, it brings the thing it has not brought for the longest time.
    return fresh ?? [...GIFTS].sort((a, b) => brought.lastIndexOf(a) - brought.lastIndexOf(b))[0]!;
  }
}
