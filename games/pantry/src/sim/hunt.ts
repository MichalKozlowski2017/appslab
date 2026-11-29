/**
 * Promo hour: a shelf of products, a short shopping list and promos that light up for a few seconds.
 * Grab a promo for something on the list before it goes out or another shopper takes it.
 *
 * Two modes:
 * - practice (no `list` option): a grabbed item leaves the list and a new one takes its place, so the hour
 *   is about saving as much as possible in time;
 * - shopping trip (`list` from recipes): a fixed list with quantities. Anything on it can be bought at the
 *   regular price at any moment, or the player waits for a promo. Whatever is missing when the time is up
 *   is bought at the checkout at the regular price;
 * - shopping for yourself (`free`): no fixed list. The recipe products are on the shelf (with temptations),
 *   you buy as many packs as you think you need (remembering your pantry) and go to the checkout yourself.
 *
 * The pace only goes up with the player's consent: every OFFER_EVERY seconds the game asks
 * "speed up?" and nothing changes without a yes (unless the player turned on auto ramp in settings).
 * The brake always lowers the pace by one level, at no cost.
 */
import type { Rng } from '@funfactory/core';
import { PRODUCT_IDS } from './catalog.ts';
import { price } from './prices.ts';

export interface Tempo {
  id: 'calm' | 'brisk' | 'frenzy' | 'mega';
  /** How long a promo stays lit (s). */
  dealLife: number;
  /** Average gap between new promos (s). */
  spawnEvery: number;
  /** Chance that another shopper goes for a promo. */
  rivalChance: number;
  /** When the other shopper takes it, as a share of the promo's life. */
  rivalAt: [number, number];
  /** Music and juice intensity, 0..1. */
  heat: number;
}

// Tuned with the bot (sim/bot.ts, human pace): a human-paced bot grabs about 99% of list promos at calm,
// 97% at brisk, 75% at frenzy and 50% at mega.
export const TEMPOS: readonly Tempo[] = [
  { id: 'calm', dealLife: 4.5, spawnEvery: 1.4, rivalChance: 0, rivalAt: [1, 1], heat: 0 },
  { id: 'brisk', dealLife: 2.4, spawnEvery: 0.8, rivalChance: 0.25, rivalAt: [0.4, 0.7], heat: 0.35 },
  { id: 'frenzy', dealLife: 1.7, spawnEvery: 0.5, rivalChance: 0.3, rivalAt: [0.35, 0.65], heat: 0.7 },
  // Reachable only by saying yes to a speed-up, never picked at the start.
  { id: 'mega', dealLife: 1.3, spawnEvery: 0.35, rivalChance: 0.35, rivalAt: [0.3, 0.6], heat: 1 },
];
export const START_TEMPOS = 3;

export const HUNT_SECONDS = 60;
/** A shopping trip is shorter: the list is fixed and you can always buy at the regular price. */
export const TRIP_SECONDS = 45;
export const SHELF_SLOTS = 9;
export const LIST_SIZE = 4;
export const OFFER_EVERY = 20;
/** How long the speed-up question waits for an answer (no answer = stay). */
export const OFFER_SECONDS = 6;
/** Grabs closer together than this keep the combo going. */
export const COMBO_GAP = 3;
/** The other shopper is shown this early, so a steal is never a surprise. */
export const RIVAL_WARNING = 0.8;
/** A slot rests this long after its promo ends. */
const SLOT_COOLDOWN = 1.2;

export interface Deal {
  discount: number;
  life: number;
  left: number;
  /** Seconds left at which the other shopper takes it (null: nobody else wants it). */
  rivalAt: number | null;
  rivalShown: boolean;
}

export interface Slot {
  index: number;
  product: string;
  deal: Deal | null;
  cooldown: number;
}

export type HuntEvent =
  | { type: 'spawn'; slot: number }
  | { type: 'expire'; slot: number }
  | { type: 'rivalComing'; slot: number }
  | { type: 'rivalTook'; slot: number }
  | { type: 'grab'; slot: number; product: string; saved: number; discount: number; combo: number }
  | { type: 'buy'; slot: number; product: string; paid: number }
  | { type: 'alreadyHave'; slot: number }
  | { type: 'notOnList'; slot: number }
  | { type: 'noDeal'; slot: number }
  | { type: 'offer' }
  | { type: 'offerGone' }
  | { type: 'tempo'; level: number; by: 'player' | 'auto' | 'brake' }
  | { type: 'listChanged'; removed: string; added: string }
  | { type: 'end' };

export interface ReceiptLine {
  product: string;
  regular: number;
  paid: number;
  discount: number;
  /** Bought at the checkout at the end because time ran out. */
  checkout: boolean;
}

export interface Receipt {
  lines: ReceiptLine[];
  total: number;
  saved: number;
  grabbed: number;
  /** Promos for list items that lit up. */
  wanted: number;
  stolen: number;
  bestCombo: number;
  topLevel: number;
  startLevel: number;
  seconds: number;
}

export interface HuntOptions {
  startLevel: number;
  autoRamp: boolean;
  /** Shopping trip: product id -> how many to buy. Without it: practice mode. */
  list?: Record<string, number>;
  /** Shopping for yourself: the recipe products (promos favour them); anything on the shelf can be bought. */
  free?: { wanted: string[] };
  /** Promos light up (default true). The very first trip has none: just buying from the list. */
  promos?: boolean;
  /** The clock runs (default true). Without it a trip ends when the list is done. */
  timed?: boolean;
  /** The game may offer to speed up (default true). */
  speedUps?: boolean;
}

/** On a shopping trip the first speed-up question comes this early (trips are short). */
export const TRIP_FIRST_OFFER = 8;

/** Shopping for yourself: at most this many packs of one product per trip. */
export const MAX_PACKS = 3;

export class Hunt {
  readonly slots: Slot[];
  /** What is on the list right now. */
  readonly list: string[];
  /** Everything bought, in order (discount 0 = regular price). */
  readonly bought: { product: string; discount: number; checkout: boolean }[] = [];
  /** Shopping trip: how many of each product are still missing. */
  readonly need = new Map<string, number>();
  /** Shopping trip: the whole list as planned. */
  readonly planned = new Map<string, number>();
  readonly trip: boolean;
  /** Shopping for yourself. */
  readonly free: boolean;
  /** Packs bought per product. */
  readonly count = new Map<string, number>();
  readonly seconds: number;
  /** Promos for list items that lit up (the most the player could have grabbed). */
  wantedDeals = 0;
  time = 0;
  level: number;
  readonly startLevel: number;
  topLevel: number;
  combo = 0;
  bestCombo = 0;
  stolen = 0;
  ended = false;
  /** Seconds the open speed-up question has left, 0 = no question. */
  offerLeft = 0;
  private sinceTempo = 0;
  private spawnIn = 1;
  private lastGrab = -99;
  private readonly autoRamp: boolean;
  private readonly promos: boolean;
  private readonly speedUps: boolean;
  private readonly rng: Rng;
  private readonly events: HuntEvent[] = [];

  constructor(rng: Rng, opts: HuntOptions) {
    this.rng = rng;
    this.level = Math.max(0, Math.min(TEMPOS.length - 1, opts.startLevel));
    this.startLevel = this.level;
    this.topLevel = this.level;
    this.autoRamp = opts.autoRamp;
    this.trip = !!opts.list;
    this.free = !!opts.free && !opts.list;
    this.promos = opts.promos ?? true;
    this.speedUps = opts.speedUps ?? true;
    this.seconds = opts.timed === false ? Infinity : this.trip || this.free ? TRIP_SECONDS : HUNT_SECONDS;
    if (this.trip || this.free) this.sinceTempo = OFFER_EVERY - TRIP_FIRST_OFFER;
    if (this.free) {
      const wanted = [...new Set(opts.free!.wanted)];
      for (const id of wanted) this.planned.set(id, 0);
      const size = wanted.length <= 6 ? 9 : 12;
      const decoys = rng.shuffle(PRODUCT_IDS.filter((id) => !wanted.includes(id))).slice(0, Math.max(0, size - wanted.length));
      const ids = rng.shuffle([...wanted, ...decoys]);
      this.slots = ids.map((product, index) => ({ index, product, deal: null, cooldown: 0 }));
      this.list = [...wanted];
    } else if (opts.list) {
      const wanted = Object.keys(opts.list).filter((id) => (opts.list![id] ?? 0) > 0);
      for (const id of wanted) {
        this.need.set(id, opts.list[id]!);
        this.planned.set(id, opts.list[id]!);
      }
      // The list plus a few temptations: a 3x3 shelf, or 3x4 for long lists.
      const size = wanted.length <= 6 ? 9 : 12;
      const decoys = rng.shuffle(PRODUCT_IDS.filter((id) => !wanted.includes(id))).slice(0, Math.max(0, size - wanted.length));
      const ids = rng.shuffle([...wanted, ...decoys]);
      this.slots = ids.map((product, index) => ({ index, product, deal: null, cooldown: 0 }));
      this.list = [...wanted];
    } else {
      const ids = rng.shuffle([...PRODUCT_IDS]).slice(0, SHELF_SLOTS);
      this.slots = ids.map((product, index) => ({ index, product, deal: null, cooldown: 0 }));
      this.list = rng.shuffle([...ids]).slice(0, LIST_SIZE);
    }
  }

  get tempo(): Tempo {
    return TEMPOS[this.level]!;
  }

  get left(): number {
    return Math.max(0, this.seconds - this.time);
  }

  /** Events since the last call (the scene animates them). */
  drain(): HuntEvent[] {
    return this.events.splice(0);
  }

  step(dt: number): void {
    if (this.ended) return;
    this.time += dt;
    this.sinceTempo += dt;

    for (const slot of this.slots) {
      if (slot.cooldown > 0) slot.cooldown = Math.max(0, slot.cooldown - dt);
      const d = slot.deal;
      if (!d) continue;
      d.left -= dt;
      if (d.rivalAt !== null && !d.rivalShown && d.left <= d.rivalAt + RIVAL_WARNING) {
        d.rivalShown = true;
        this.events.push({ type: 'rivalComing', slot: slot.index });
      }
      if (d.rivalAt !== null && d.left <= d.rivalAt) {
        this.endDeal(slot);
        if (this.list.includes(slot.product)) this.stolen++;
        this.events.push({ type: 'rivalTook', slot: slot.index });
      } else if (d.left <= 0) {
        this.endDeal(slot);
        this.events.push({ type: 'expire', slot: slot.index });
      }
    }

    this.spawnIn -= dt;
    if (this.promos && this.spawnIn <= 0) {
      this.spawn();
      this.spawnIn = this.tempo.spawnEvery * this.rng.range(0.7, 1.3);
    }

    this.updateOffer(dt);

    if (this.time >= this.seconds) this.finish();
  }

  tap(index: number): HuntEvent {
    if (this.trip) return this.tapTrip(index);
    if (this.free) return this.tapFree(index);
    const slot = this.slots[index];
    let ev: HuntEvent;
    if (!slot || this.ended) ev = { type: 'noDeal', slot: index };
    else if (!slot.deal) ev = { type: 'noDeal', slot: index };
    else if (!this.list.includes(slot.product)) {
      ev = { type: 'notOnList', slot: index };
      this.combo = 0;
    } else {
      const discount = slot.deal.discount;
      this.combo = this.time - this.lastGrab <= COMBO_GAP ? this.combo + 1 : 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.lastGrab = this.time;
      this.bought.push({ product: slot.product, discount, checkout: false });
      const regular = price(slot.product);
      ev = { type: 'grab', slot: index, product: slot.product, saved: regular - promoPrice(regular, discount), discount, combo: this.combo };
      this.endDeal(slot);
      this.events.push(ev);
      this.replaceOnList(slot.product);
      return ev;
    }
    this.events.push(ev);
    return ev;
  }

  /** Shopping trip: a promo buys cheaper, no promo buys at the regular price. */
  private tapTrip(index: number): HuntEvent {
    const slot = this.slots[index];
    let ev: HuntEvent;
    if (!slot || this.ended) ev = { type: 'noDeal', slot: index };
    else if (!this.planned.has(slot.product)) {
      ev = { type: 'notOnList', slot: index };
      this.combo = 0;
    } else if ((this.need.get(slot.product) ?? 0) <= 0) ev = { type: 'alreadyHave', slot: index };
    else {
      const regular = price(slot.product);
      if (slot.deal) {
        const discount = slot.deal.discount;
        this.combo = this.time - this.lastGrab <= COMBO_GAP ? this.combo + 1 : 1;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.lastGrab = this.time;
        this.bought.push({ product: slot.product, discount, checkout: false });
        ev = { type: 'grab', slot: index, product: slot.product, saved: regular - promoPrice(regular, discount), discount, combo: this.combo };
        this.endDeal(slot);
      } else {
        this.bought.push({ product: slot.product, discount: 0, checkout: false });
        ev = { type: 'buy', slot: index, product: slot.product, paid: regular };
      }
      const left = (this.need.get(slot.product) ?? 1) - 1;
      this.need.set(slot.product, left);
      if (left <= 0) this.list.splice(this.list.indexOf(slot.product), 1);
    }
    this.events.push(ev);
    if (this.trip && this.list.length === 0) this.finish();
    return ev;
  }

  /** Shopping for yourself: anything can go in the cart, up to MAX_PACKS of a kind. */
  private tapFree(index: number): HuntEvent {
    const slot = this.slots[index];
    let ev: HuntEvent;
    if (!slot || this.ended) ev = { type: 'noDeal', slot: index };
    else if ((this.count.get(slot.product) ?? 0) >= MAX_PACKS) ev = { type: 'alreadyHave', slot: index };
    else {
      const regular = price(slot.product);
      this.count.set(slot.product, (this.count.get(slot.product) ?? 0) + 1);
      if (slot.deal) {
        const discount = slot.deal.discount;
        this.combo = this.time - this.lastGrab <= COMBO_GAP ? this.combo + 1 : 1;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.lastGrab = this.time;
        this.bought.push({ product: slot.product, discount, checkout: false });
        ev = { type: 'grab', slot: index, product: slot.product, saved: regular - promoPrice(regular, discount), discount, combo: this.combo };
        this.endDeal(slot);
      } else {
        this.bought.push({ product: slot.product, discount: 0, checkout: false });
        ev = { type: 'buy', slot: index, product: slot.product, paid: regular };
      }
    }
    this.events.push(ev);
    return ev;
  }

  /** Shopping for yourself: the player goes to the checkout. */
  checkout(): void {
    this.finish();
  }

  /** Yes to the speed-up question. */
  acceptOffer(): void {
    if (this.offerLeft <= 0) return;
    this.offerLeft = 0;
    this.setLevel(this.level + 1, 'player');
  }

  /** "Stay": closes the question without a change. */
  declineOffer(): void {
    if (this.offerLeft <= 0) return;
    this.offerLeft = 0;
    this.sinceTempo = 0;
    this.events.push({ type: 'offerGone' });
  }

  /** The brake: one level down, always allowed. */
  brake(): void {
    if (this.level === 0) return;
    this.offerLeft = 0;
    this.setLevel(this.level - 1, 'brake');
  }

  receipt(): Receipt {
    const lines = this.bought.map(({ product: id, discount, checkout }) => {
      const regular = price(id);
      return { product: id, regular, paid: promoPrice(regular, discount), discount, checkout };
    });
    return {
      lines,
      total: lines.reduce((s, l) => s + l.paid, 0),
      saved: lines.reduce((s, l) => s + l.regular - l.paid, 0),
      grabbed: this.bought.length,
      wanted: this.wantedDeals,
      stolen: this.stolen,
      bestCombo: this.bestCombo,
      topLevel: this.topLevel,
      startLevel: this.startLevel,
      seconds: Math.min(this.time, this.seconds),
    };
  }

  private setLevel(level: number, by: 'player' | 'auto' | 'brake'): void {
    const next = Math.max(0, Math.min(TEMPOS.length - 1, level));
    this.sinceTempo = 0;
    if (next === this.level) return;
    this.level = next;
    this.topLevel = Math.max(this.topLevel, next);
    this.spawnIn = Math.min(this.spawnIn, this.tempo.spawnEvery);
    this.events.push({ type: 'tempo', level: next, by });
  }

  private updateOffer(dt: number): void {
    if (this.offerLeft > 0) {
      this.offerLeft -= dt;
      if (this.offerLeft <= 0) {
        this.offerLeft = 0;
        this.sinceTempo = 0;
        this.events.push({ type: 'offerGone' });
      }
      return;
    }
    if (!this.speedUps || this.sinceTempo < OFFER_EVERY || this.level >= TEMPOS.length - 1 || this.left < 10) return;
    if (this.autoRamp) this.setLevel(this.level + 1, 'auto');
    else {
      this.offerLeft = OFFER_SECONDS;
      this.events.push({ type: 'offer' });
    }
  }

  private spawn(): void {
    const free = this.slots.filter((s) => !s.deal && s.cooldown <= 0);
    if (free.length === 0) return;
    // Most promos are for things on the list that are still missing; the rest are temptations.
    const wanted = free.filter((s) => this.list.includes(s.product));
    const slot = wanted.length > 0 && this.rng.chance(0.65) ? this.rng.pick(wanted) : this.rng.pick(free);
    if (this.list.includes(slot.product)) this.wantedDeals++;
    const t = this.tempo;
    const discount = this.rng.weighted([[0.2, 3], [0.3, 4], [0.4, 2], [0.5, 1]] as const);
    const rivalAt = this.rng.chance(t.rivalChance) ? t.dealLife * (1 - this.rng.range(t.rivalAt[0], t.rivalAt[1])) : null;
    slot.deal = { discount, life: t.dealLife, left: t.dealLife, rivalAt, rivalShown: false };
    this.events.push({ type: 'spawn', slot: slot.index });
  }

  private endDeal(slot: Slot): void {
    slot.deal = null;
    slot.cooldown = SLOT_COOLDOWN;
  }

  /** A bought item leaves the list; a shelf product that is not on it yet takes its place. */
  private replaceOnList(bought: string): void {
    const i = this.list.indexOf(bought);
    if (i < 0) return;
    const options = this.slots.map((s) => s.product).filter((p) => !this.list.includes(p));
    const added = this.rng.pick(options);
    this.list[i] = added;
    this.events.push({ type: 'listChanged', removed: bought, added });
  }

  private finish(): void {
    if (this.ended) return;
    this.ended = true;
    // Shopping trip: the rest of the list at the checkout, regular price.
    for (const [id, n] of this.need) for (let i = 0; i < n; i++) this.bought.push({ product: id, discount: 0, checkout: true });
    this.need.clear();
    this.offerLeft = 0;
    this.events.push({ type: 'end' });
  }
}

/** Promo price rounded to the grosz, like on a shelf label. */
export function promoPrice(regular: number, discount: number): number {
  return Math.round(regular * (1 - discount));
}
