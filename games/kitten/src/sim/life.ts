import type { Arcade } from './arcade.ts';
import { approach, clamp } from '@appslab/core';
import type { Deed, StickerId } from './stickers.ts';
import type { WishId } from './wishes.ts';
import { type Entitlement, PACKS } from './packs.ts';
import { grow, newGarden, type Pot, TRAILS, type TrailId } from './garden.ts';
import { isWet } from './weather.ts';
import { type Ailing, FADING_HOURS, HARDY_HOURS, type IllnessId, type Remedy, REMEDIES, sicken, suffer, treat } from './health.ts';

/**
 * What the kitten needs and what becomes of it. Real time, no rendering and no randomness, so whole months can be
 * simulated in a test. Every way to help has a side effect: balance is the game.
 */
export type Food = 'dry' | 'wet' | 'fish' | 'treat';

/** Traces of a kitten that missed something. Each one tells the player what it was. */
export const MESSES = ['spilled-bowl', 'torn-bag', 'rug-poop', 'plant-poop', 'scratched-sofa', 'paper', 'books', 'vomit', 'pot', 'pillow', 'prints', 'yarn', 'laundry', 'sprinkles', 'tulips', 'soap'] as const;
export type Mess = (typeof MESSES)[number];
/** What a kitten in high spirits gets up to, in this order. Nothing was missing, so none of it is a reproach. */
export const FROLICS = ['yarn', 'laundry', 'tulips', 'sprinkles', 'pillow', 'pot', 'soap', 'prints', 'books', 'paper'] as const satisfies readonly Mess[];

export type Need = 'food' | 'litter' | 'fun' | 'love';
export type Mood = 'away' | 'sick' | 'offended' | 'hungry' | 'dirty' | 'bored' | 'lonely' | 'sleepy' | 'happy' | 'content';

export interface Life {
  /** Last simulated moment, ms. */
  at: number;
  born: number;
  /** 0 starving, 1 full, above 1 stuffed. */
  food: number;
  fun: number;
  love: number;
  /** 0 fresh, 1 falls asleep. */
  tired: number;
  /** -2 skinny, 0 just right, 2 fat. */
  weight: number;
  /** Combed fur, 0..1. */
  coat: number;
  dirt: number;
  wet: number;
  /** Grows with every meal. At 1 it has to go. */
  bladder: number;
  /** Clumps in the litter box. */
  litter: number;
  bowl: { kind: Food; amount: number; age: number };
  messes: Mess[];
  /** Hours until it may get up to something again. */
  calm: number;
  /** Hours of good spirits it has spent alone, and the mess it made out of sheer joy. */
  glee: number;
  frolic: Mess | null;
  /** Its height when it was last measured, in centimetres. */
  tall: number;
  /** How much it got used to treats: a spoiled kitten begs when it is full. */
  spoiled: number;
  risk: Partial<Record<IllnessId, number>>;
  ill: Ailing | null;
  /** Hours left in which no new illness breaks out. */
  hardy?: number;
  /** Hours until the claws have grown back. Short ones leave the sofa alone. */
  blunt?: number;
  /** Hours until a game can really break something again. */
  sturdy?: number;
  /** Illnesses so far. The same carelessness does not always end the same way. */
  bouts: number;
  /** At the vet until then, ms. */
  vetUntil: number;
  buttons: number;
  /** Hours of the last day in which nothing was missing. */
  good: number;
  /** Buttons it found in the flat today. */
  found: number;
  /** Calendar day (yyyymmdd) of the last morning pay: the same day never pays twice. */
  paid: number;
  /** Medicine and better food at home. */
  stock: Partial<Record<Remedy | Food, number>>;
  /** Furniture, collars and wallpapers it has, as "slot:piece", and what is up in each slot. */
  owned: string[];
  /** Packs bought for real money, as the store last told it (`packs.ts`). */
  packs: Entitlement[];
  decor: Partial<Record<string, string>>;
  /** It wears a collar from the vet until then, ms. */
  cone: number;
  /** Rose petals fall behind it until then, ms. */
  petals: number;
  /** Which plant they come from. */
  trail: TrailId;
  /** When the last goodbye was said. */
  bye: number;
  /** Rooms and things the player has been told about. */
  tips: string[];
  /** Lessons taken per trick, 3 = knows it. */
  tricks: Partial<Record<string, number>>;
  /** What it dreams of, how many dreams came true, and when the next one may come, ms. See `wishes.ts`. */
  wish: { id: WishId | null; last: WishId | null; done: number; next: number };
  /** What the player has done so far, and the stickers for it. See `stickers.ts`. */
  deeds: Partial<Record<Deed, number>>;
  arcade: Arcade;
  stickers: StickerId[];
  /** Pots on the balcony. */
  garden: Pot[];
}

export interface Dish { fill: number; fat: number; joy: number; waste: number; spoils: number; price: number }

/** Numbers for a full portion. Dry food costs nothing, so nobody runs out of food. */
export const FOODS: Record<Food, Dish> = {
  dry: { fill: 0.5, fat: 0.4, joy: 0, waste: 1, spoils: 72, price: 0 },
  wet: { fill: 0.55, fat: 0.38, joy: 0.25, waste: 1.5, spoils: 14, price: 2 },
  fish: { fill: 0.6, fat: 0.22, joy: 0.18, waste: 0.9, spoils: 10, price: 4 },
  treat: { fill: 0.05, fat: 0.12, joy: 0.3, waste: 0.1, spoils: 72, price: 1 },
};

/** Per waking hour. Asleep everything runs at a third of the pace. */
const HUNGER = 1 / 20;
const BOREDOM = 1 / 48;
const LONELINESS = 1 / 60;
const FAT_PER_DAY = 0.62;
const WEIGHT_PER_FAT = 0.32;
const STUFFED = 1.45;
/** Neglect illnesses grow this much slower while the player is away. */
const ALONE_RISK = 0.55;
/** Hours of absence after which the neglect illnesses nearly stop growing, and by how much. */
const LONG_AWAY = 14;
const LONG_AWAY_RISK = 0.15;
export const LITTER_FULL = 4;
const MAX_MESSES = 3;
/** Good hours alone in daylight before it plays so wildly that the player can see it: every other visit or so. */
const GLEE = 11;
/** Hours of peace after it got up to something. */
const CALM = 8;
const FROLIC_CALM = 4;
/** Tidying up earns a button, so not everything comes down all the time. */
export const STURDY_HOURS = 6;
export const BLUNT_HOURS = 96;
const BORN_HEIGHT = 14;
export const MAX_FOUND = 5;
const STEP = 0.25;
/** A longer absence than this changes nothing more: nobody should be afraid to come back. */
const MAX_HOURS = 96;
const HOUR = 3_600_000;
/** Hours (5 minutes) before the kitten counts as left alone. */
const ALONE_AFTER = 5 / 60;
/** A belly this full takes no more from the bowl. */
const FULL_BELLY = 1.3;
const DAY = 24 * HOUR;

export function newLife(now: number): Life {
  return {
    at: now, born: now, food: 0.55, fun: 0.5, love: 0.6, tired: 0.1, weight: 0, coat: 0.8, dirt: 0.1, wet: 0, bladder: 0.3, litter: 2,
    bowl: { kind: 'dry', amount: 0, age: 0 }, messes: [], calm: 6, glee: 0, frolic: null, tall: BORN_HEIGHT, spoiled: 0, risk: {}, ill: null, bouts: 0, vetUntil: 0, buttons: 10, good: 0, found: 0, paid: 0,
    stock: { treat: 3, wet: 1 }, tricks: {}, tips: [], owned: [], packs: [], decor: {}, cone: 0, petals: 0, trail: 'rose', bye: 0, wish: { id: null, last: null, done: 0, next: now }, deeds: {}, arcade: { best: {}, paid: 0 }, stickers: [], garden: newGarden(),
  };
}

/** A save from an older version gets the fields it does not have yet. */
export function reviveLife(saved: Partial<Life> | null | undefined, now: number): Life {
  const life = { ...newLife(now), ...(saved && { bouts: 1 }), ...saved };
  life.arcade ??= newLife(now).arcade;
  life.packs = (life.packs ?? []).filter((p) => p === 'supporter' || p in PACKS);
  if (!TRAILS.includes(life.trail)) life.trail = 'rose';
  // A mess that the game no longer knows.
  life.messes = life.messes.filter((mess) => MESSES.includes(mess));
  if (life.frolic && !MESSES.includes(life.frolic)) life.frolic = null;
  if (!Number.isFinite(life.at) || life.at > now) life.at = now;
  mendDates(life, now);
  return life;
}

export const isNight = (time: number): boolean => {
  const hour = new Date(time).getHours();
  return hour >= 22 || hour < 7;
};

/** Lets time pass, also the time when the game was closed. Returns what happened meanwhile. */
export function pass(life: Life, now: number, alone = true): Mess[] {
  const gap = (now - life.at) / HOUR;
  // A clock set back: start counting from here.
  if (gap <= 0) {
    life.at = Math.min(life.at, now);
    mendDates(life, now);
    return [];
  }
  const hours = Math.min(gap, MAX_HOURS);
  // Being alone means the player really left: a few seconds in the background change nothing.
  alone &&= gap >= ALONE_AFTER;
  let time = now - hours * HOUR;
  const before = life.messes.length;
  for (let left = hours; left > 0; left -= STEP) {
    const h = Math.min(STEP, left);
    time += h * HOUR;
    hour(life, time, h, alone, hours - left);
  }
  grow(life.garden, hours);
  life.at = now;
  return life.messes.slice(before);
}

/** A clock set back leaves dates in the future: bring them back. `clock.test.ts` finds the ones that are missing here. */
function mendDates(life: Life, now: number): void {
  if (life.ill && life.ill.dosed > now) life.ill.dosed = 0;
  if (life.ill?.warmed && life.ill.warmed > now) life.ill.warmed = 0;
  if (life.ill?.soothed && life.ill.soothed > now) life.ill.soothed = 0;
  if (life.vetUntil > now + 20 * HOUR) life.vetUntil = now + 20 * HOUR;
  if (life.cone > now + DAY) life.cone = now + DAY;
  if (life.petals > now + DAY) life.petals = now + DAY;
  if (life.wish.next > now + DAY / 2) life.wish.next = now;
  if (life.bye > now) life.bye = 0;
  life.born = Math.min(life.born, now);
}

function hour(life: Life, time: number, h: number, alone: boolean, gone = 0): void {
  if (life.vetUntil > time) return;
  if (life.vetUntil > 0) home(life);
  const pace = isNight(time) ? 1 / 3 : 1;
  // A stuffed belly works faster, so the kitten soon looks hungry again.
  life.food = Math.max(0, life.food - HUNGER * pace * h * (life.food > 1 ? 2.2 : 1));
  life.fun = Math.max(0, life.fun - BOREDOM * pace * h);
  life.love = Math.max(0, life.love - LONELINESS * pace * h);
  life.tired = approach(life.tired, isNight(time) ? 0.5 : 0, 0.3 * h);
  life.weight = clamp(life.weight - (FAT_PER_DAY / 24) * WEIGHT_PER_FAT * (1 + 0.18 * life.weight) * h, -2, 2);
  life.coat = Math.max(0, life.coat - h / 130);
  life.dirt = Math.min(1, life.dirt + h / (life.litter >= LITTER_FULL ? 60 : 200));
  life.spoiled = Math.max(0, life.spoiled - h / 100);
  // What the feeder still holds stays fresh.
  if (life.bowl.amount > 0 && life.bowl.amount <= 1) life.bowl.age += h;
  if (alone) {
    if (life.food < 0.6 && life.bowl.amount > 0) bite(life, Math.min(1, life.bowl.amount));
    if (life.bladder >= 1) relieve(life);
    misbehave(life, h, time);
  }
  if (life.wet > 0) {
    life.wet = Math.max(0, life.wet - h / 1.5);
    // In fine weather a forgotten towel ends with a sneeze.
    sicken(life.risk, either(life, 'cold', 'eyes', 2), h * (isWet(new Date(time)) ? 0.78 : 0.42));
  }
  // The player being away is not neglect on the same scale as ignoring the kitten while it is there.
  // And after a day of silence it hardly counts at all: a weekend is not a failure.
  const away = alone ? (gone > LONG_AWAY ? LONG_AWAY_RISK : ALONE_RISK) : 1;
  if (life.dirt > 0.6) sicken(life.risk, either(life, 'fleas', 'ears'), (h / 24) * away);
  if (life.litter >= LITTER_FULL) sicken(life.risk, either(life, 'thorn', 'ringworm'), (h / 24) * away);
  if (life.coat < 0.3) sicken(life.risk, either(life, 'hairball', 'thorn'), (h / 20) * away);
  // It licks up the food that lies on the floor.
  if (life.messes.includes('spilled-bowl') || life.messes.includes('torn-bag')) sicken(life.risk, 'poison', (h / 20) * away);
  const fine = wants(life).length === 0 && !life.ill && life.messes.every((m) => m === life.frolic);
  life.good = clamp(life.good + (fine ? h : -h), 0, 24);
  if (suffer(life, h)) {
    life.vetUntil = time + 20 * HOUR;
    life.ill = null;
  }
}

/** The same neglect does not always end the same way: after `every` illnesses it is the other one's turn. */
const either = ({ bouts }: Life, first: IllnessId, second: IllnessId, every = 1): IllnessId => (Math.floor(bouts / every) % 2 ? second : first);

/** Back from the vet: clean, fed and a little offended. */
function home(life: Life): void {
  life.cone = life.vetUntil + DAY;
  Object.assign(life, { vetUntil: 0, food: 0.6, dirt: 0, wet: 0, coat: 0.8, risk: {}, ill: null });
  life.love = Math.max(0.25, life.love);
}

/** It eats from the bowl. `share` is a part of a full portion. */
export function bite(life: Life, share: number): void {
  const dish = FOODS[life.bowl.kind];
  // A full belly eats no more, however much is in the bowl.
  const part = Math.min(share, life.bowl.amount, Math.max(0, (FULL_BELLY - life.food) / dish.fill));
  if (part <= 0) return;
  life.bowl.amount = Math.max(0, life.bowl.amount - part);
  if (life.bowl.age > dish.spoils) sicken(life.risk, 'poison', part * 1.1);
  swallow(life, dish, part);
  if (life.bowl.amount < 0.01) life.bowl = { kind: life.bowl.kind, amount: 0, age: 0 };
}

function swallow(life: Life, dish: Dish, part: number): void {
  life.food = Math.min(STUFFED, life.food + dish.fill * part);
  life.weight = clamp(life.weight + dish.fat * WEIGHT_PER_FAT * part, -2, 2);
  life.fun = Math.min(1, life.fun + dish.joy * part * 0.5);
  life.love = Math.min(1, life.love + dish.joy * part * 0.4);
  life.bladder += dish.waste * part;
  if (life.food > 1.2) sicken(life.risk, either(life, 'bellyache', 'tooth'), part * 0.3);
}

/** Portions of dry food the feeder keeps for a weekend away. */
export const FEEDER = 3;

/** A fresh portion replaces whatever was left. False when it is not in stock. */
export function serve(life: Life, kind: Food): boolean {
  if (FOODS[kind].price > 0 && !use(life, kind)) return false;
  life.bowl = { kind, amount: kind === 'dry' && life.decor.feeder ? FEEDER : 1, age: 0 };
  return true;
}

/** A treat from the hand: forgiveness and appetite for more. */
export function giveTreat(life: Life): boolean {
  if (life.food >= STUFFED || !use(life, 'treat')) return false;
  swallow(life, FOODS.treat, 1);
  life.spoiled = Math.min(1, life.spoiled + 0.14);
  // Sweet things, day after day.
  if (life.spoiled > 0.4) sicken(life.risk, 'tooth', 0.3);
  return true;
}

function use(life: Life, item: Remedy | Food): boolean {
  const left = life.stock[item] ?? 0;
  if (left <= 0) return false;
  life.stock[item] = left - 1;
  return true;
}

/** Eats anything offered unless it would burst. Being full is no reason to stop begging. */
export const willEat = (life: Life): boolean => life.food < 1.15;

/** How hard the kitten works, per event. A lively minute with the wand has about ten leaps and catches. */
export const EFFORT = { land: 0.05, catch: 0.1, fetched: 0.12, trick: 0.08, hide: 0.6 };
/** Love per second under the finger, and how much more when it purrs. */
export const PETTING = { touch: 0.006, bliss: 0.014 };

/** Play burns fat, wakes the appetite and wears out. Effort 1 is a good chase. */
export function exercise(life: Life, raw: number): void {
  // A tired kitten gives less: a long session cannot do the work of days.
  const effort = raw * clamp(1 - life.tired, 0.05, 1);
  life.fun = Math.min(1, life.fun + effort * 0.45);
  life.love = Math.min(1, life.love + effort * 0.06);
  life.food = Math.max(0, life.food - effort * 0.05);
  life.weight = clamp(life.weight - effort * 0.1 * WEIGHT_PER_FAT * (1 + Math.max(0, life.weight) * 0.8), -2, 2);
  life.tired = Math.min(1, life.tired + effort * 0.22);
}

/** A full round in the running wheel, in metres. */
export const ROUND = 60;

/** Running in the wheel. Nothing else takes off a round belly as fast, and a slim kitten only gets its exercise. */
export function run(life: Life, metres: number): void {
  const share = (metres / ROUND) * clamp(1 - life.tired, 0.2, 1);
  exercise(life, (metres / ROUND) * 0.9);
  if (life.weight > 0) life.weight = Math.max(0, life.weight - share * 0.14);
}

export function cuddle(life: Life, amount: number): void {
  life.love = clamp(life.love + amount, 0, 1);
}

export function relieve(life: Life): void {
  life.bladder = Math.max(0, life.bladder - 1);
  if (life.litter < LITTER_FULL) life.litter++;
  // Too dirty to step in.
  else soil(life, life.messes.includes('plant-poop') ? 'rug-poop' : 'plant-poop');
}

export function scoop(life: Life): void {
  life.litter = Math.max(0, life.litter - 1);
}

export function soil(life: Life, mess: Mess): boolean {
  if (mess === 'scratched-sofa' && life.blunt) return false;
  if (life.messes.includes(mess) || life.messes.length >= MAX_MESSES) return false;
  life.messes.push(mess);
  return true;
}

export function tidy(life: Life, mess: Mess): void {
  life.messes = life.messes.filter((m) => m !== mess);
  if (life.frolic === mess) life.frolic = null;
}

/** Something it does instead of asking again. */
function misbehave(life: Life, h: number, time: number): void {
  life.calm = Math.max(0, life.calm - h);
  life.blunt = Math.max(0, (life.blunt ?? 0) - h);
  life.sturdy = Math.max(0, (life.sturdy ?? 0) - h);
  if (life.food <= 0.01) {
    // It feeds itself rather than starve, and far too much.
    if (soil(life, 'torn-bag')) swallow(life, { ...FOODS.dry, fill: 1.1, fat: 0.8 }, 1);
    else life.food = 0.2;
    return;
  }
  // A sleeping kitten gets up to nothing; only real hunger wakes it.
  if (life.calm > 0 || isNight(time)) return;
  const trick: Mess | null = life.food < 0.12 ? 'spilled-bowl'
    : life.fun < 0.14 ? (['paper', 'scratched-sofa', 'books'] as const).find((m) => !life.messes.includes(m) && !(m === 'scratched-sofa' && life.blunt)) ?? null : null;
  if (trick && soil(life, trick)) life.calm = CALM;
  if (trick || life.ill || life.messes.length || life.fun < 0.3 || life.food < 0.25) return;
  life.glee += h;
  if (life.glee < GLEE) return;
  frolic(life, FROLICS[(life.deeds.tidy ?? 0) % FROLICS.length]!);
}

/** It is in the mood for a little mischief while the player looks on. */
export const playful = (life: Life): boolean => life.calm <= 0 && !life.messes.length && !life.ill && life.fun >= 0.3 && life.food >= 0.25;

/** Stopped in time, it forgets about it until the next visit. */
export function hush(life: Life): void {
  life.calm = Math.max(life.calm, 2);
}

/** A mess out of sheer joy. */
export function frolic(life: Life, mess: Mess): void {
  if (!soil(life, mess)) return;
  life.frolic = mess;
  life.glee = 0;
  life.calm = FROLIC_CALM;
  life.fun = Math.min(1, life.fun + 0.1);
}

/** A wild game may really break one thing, and only while nothing else needs the player. */
export const breakable = (life: Life): boolean => life.frolic === null && !life.sturdy && !life.ill && life.messes.length < MAX_MESSES;

/** Something came down in a game. Nobody is cross about it. */
export function wreck(life: Life, mess: Mess): boolean {
  if (!breakable(life) || !soil(life, mess)) return false;
  life.frolic = mess;
  life.sturdy = STURDY_HOURS;
  return true;
}

/** Clips its claws. */
export function trim(life: Life): void {
  life.blunt = BLUNT_HOURS;
  life.love = Math.min(1, life.love + 0.08);
}

export function brush(life: Life, amount: number): void {
  life.coat = Math.min(1, life.coat + amount);
  life.love = Math.min(1, life.love + amount * 0.1);
}

export function wash(life: Life, amount: number): void {
  life.dirt = Math.max(0, life.dirt - amount);
  life.wet = 1;
}

export function dry(life: Life, amount: number): void {
  life.wet = Math.max(0, life.wet - amount);
  if (life.wet === 0) life.risk.cold = life.risk.eyes = 0;
}

/** Hours of illness a wrong medicine costs. */
const WRONG_LOSS = 4;

export type Cure = 'cured' | 'better' | 'wrong' | 'too-soon' | 'healthy' | 'none' | 'hardy';

export function medicate(life: Life, remedy: Remedy): Cure {
  if (!life.ill) return remedy === 'vitamins' ? fortify(life) : 'healthy';
  if (REMEDIES[remedy].price > 0 && (life.stock[remedy] ?? 0) <= 0) return 'none';
  const result = treat(life.ill, remedy, life.at);
  if (result === 'too-soon') return result;
  if (result === 'wrong') {
    // The bottle stays full, but time was lost and the kitten did not like the taste.
    const tried = (life.ill.wrong ??= []);
    if (tried.includes(remedy)) return result;
    tried.push(remedy);
    life.ill.hours += WRONG_LOSS;
    life.love = Math.max(0, life.love - 0.03);
    return result;
  }
  if (REMEDIES[remedy].price > 0) use(life, remedy);
  if (result === 'cured') {
    life.risk[life.ill.id] = 0;
    life.ill = null;
    life.love = Math.min(1, life.love + 0.15);
  }
  return result;
}

/** Vitamins: for a few days nothing breaks out. */
function fortify(life: Life): Cure {
  if ((life.hardy ?? 0) > FADING_HOURS) return 'too-soon';
  if (!use(life, 'vitamins')) return 'none';
  life.hardy = HARDY_HOURS;
  for (const id of Object.keys(life.risk) as IllnessId[]) life.risk[id] = Math.min(life.risk[id]!, 0.4);
  return 'hardy';
}

export function buy(life: Life, item: Remedy | Food): boolean {
  const price = item in FOODS ? FOODS[item as Food].price : REMEDIES[item as Remedy].price;
  if (life.buttons < price) return false;
  life.buttons -= price;
  life.stock[item] = (life.stock[item] ?? 0) + 1;
  return true;
}

/** Needs that are not met, the most urgent first. */
export function wants(life: Life): Need[] {
  const lack: [Need, number][] = [
    ['food', 0.3 - life.food],
    ['litter', (life.litter - LITTER_FULL + 1) * 0.3],
    ['fun', 0.28 - life.fun],
    ['love', 0.25 - life.love],
  ];
  return lack.filter(([, by]) => by > 0).sort((a, b) => b[1] - a[1]).map(([need]) => need);
}

export function mood(life: Life, now = life.at): Mood {
  if (life.vetUntil > now) return 'away';
  if (life.ill) return 'sick';
  if (life.love < 0.1) return 'offended';
  const [first] = wants(life);
  if (first === 'food') return 'hungry';
  if (first === 'litter') return 'dirty';
  if (first === 'fun') return 'bored';
  if (first === 'love') return 'lonely';
  if (life.tired > 0.8) return 'sleepy';
  return life.fun > 0.6 && life.love > 0.6 ? 'happy' : 'content';
}

export type Build = 'skinny' | 'slim' | 'fit' | 'chubby' | 'fat';
export const build = ({ weight }: Life): Build => (weight < -1.2 ? 'skinny' : weight < -0.5 ? 'slim' : weight < 0.5 ? 'fit' : weight < 1.2 ? 'chubby' : 'fat');

/** Days of age. It grows up over the first weeks. */
export const age = (life: Life): number => Math.max(0, (life.at - life.born) / DAY);
export const grown = (life: Life): number => clamp(age(life) / 28, 0, 1);
/** In centimetres. */
export const height = (life: Life): number => BORN_HEIGHT + Math.floor(grown(life) * 10);

/** Every few days it is a centimetre taller. The player hears about each one once. */
export function measure(life: Life): boolean {
  if (height(life) <= life.tall) return false;
  life.tall = height(life);
  life.buttons += 2;
  return true;
}

/** Test builds only: as if the player came back some hours later. */
export function rewind(life: Life, hours: number): void {
  life.at -= hours * HOUR;
  life.born -= hours * HOUR;
  if (life.vetUntil > 0) life.vetUntil -= hours * HOUR;
  if (life.ill) life.ill.dosed -= hours * HOUR;
  if (life.ill?.warmed) life.ill.warmed -= hours * HOUR;
  if (life.ill?.soothed) life.ill.soothed -= hours * HOUR;
  life.cone -= hours * HOUR;
  life.petals -= hours * HOUR;
  life.bye -= hours * HOUR;
  life.wish.next -= hours * HOUR;
}

/** It finds a button now and then, a few a day. */
export function find(life: Life): boolean {
  if (life.found >= MAX_FOUND) return false;
  life.found++;
  life.buttons++;
  return true;
}

/** Morning: buttons for a day in balance. */
export function payday(life: Life, now: number = Date.now()): number {
  const key = (at: number) => {
    const d = new Date(at);
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  };
  const day = key(now);
  // The clock was far ahead: pays again from tomorrow. A day there and back pays nothing.
  if (life.paid > key(now + 7 * DAY)) life.paid = day;
  if (day <= life.paid) return 0;
  life.paid = day;
  life.found = life.arcade.paid = 0;
  const pay = 3 + Math.round((life.good / 24) * 7);
  life.buttons += pay;
  return pay;
}
