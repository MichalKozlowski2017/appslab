import { pick, type PlantId, sow, water } from './garden.ts';
import { Rng } from '@appslab/core';
import {
  bite, brush, build, buy, cuddle, dry, EFFORT, exercise, find, frolic, FROLICS, giveTreat, hush, type Life, medicate, mood, newLife, pass, payday, PETTING, playful, relieve, ROUND, run as runWheel, scoop, serve, tidy, wants, wash, willEat,
} from './life.ts';
import { COLLAR_PRICE, COLLARS, FLOOR_PRICE, FLOORS, FURNITURE, furnish, HATS, RUG_PRICE, RUGS, WALL_PRICE, WINGS } from './decor.ts';
import { ILLNESSES, isGeneral, REMEDIES, type Remedy, sign } from './health.ts';
import { dream, fulfil, WISH_PAY, wishNow } from './wishes.ts';
import { reward } from './arcade.ts';
import { packOf } from './packs.ts';
import { award, count, type StickerId } from './stickers.ts';

const HOUR = 3_600_000;

export interface Keeper {
  /** Hours of the day at which it looks in. */
  visits: number[];
  /** Looks in every this many days. */
  every: number;
  food: 'dry' | 'wet';
  treats: number;
  play: number;
  pets: boolean;
  cleans: boolean;
  heals: boolean;
  /** Leaves a portion in the bowl for later. */
  stocks: boolean;
}

export const KEEPERS = {
  careful: { visits: [8, 14, 20], every: 1, food: 'dry', treats: 0, play: 0.45, pets: true, cleans: true, heals: true, stocks: false },
  busy: { visits: [8, 19], every: 1, food: 'dry', treats: 0, play: 0.6, pets: true, cleans: true, heals: true, stocks: true },
  spoiling: { visits: [8, 11, 14, 17, 20], every: 1, food: 'wet', treats: 1, play: 0, pets: true, cleans: true, heals: true, stocks: false },
  careless: { visits: [19], every: 2, food: 'dry', treats: 0, play: 0.2, pets: false, cleans: false, heals: false, stocks: false },
} satisfies Record<string, Keeper>;

export interface Diary { day: number; build: string; weight: number; mood: string; messes: number; ill: string; buttons: number; vet: boolean }

/** Plays through `days` the way this keeper would. Used to tune the numbers and to test that every mess can be mended. */
export function keep(keeper: Keeper, days: number, start = new Date(2026, 0, 5, 7).getTime(), each?: (life: Life, time: number) => void): { life: Life; diary: Diary[] } {
  const life = newLife(start);
  const diary: Diary[] = [];
  for (let day = 0; day < days; day++) {
    let messes = 0;
    let ill = '';
    let vet = false;
    if (day % keeper.every === 0) {
      for (const hour of keeper.visits) {
        const now = start + (day * 24 + hour - 7) * HOUR;
        messes += pass(life, now).length;
        vet ||= life.vetUntil > now;
        ill ||= life.ill?.id ?? '';
        if (life.vetUntil <= now) visit(life, keeper, day);
        each?.(life, now);
      }
    }
    const pay = life.buttons;
    payday(life, start + day * 24 * HOUR);
    diary.push({ day, build: build(life), weight: +life.weight.toFixed(2), mood: mood(life), messes, ill, buttons: life.buttons - pay, vet });
  }
  return { life, diary };
}

function visit(life: Life, keeper: Keeper, day: number): void {
  if (keeper.cleans) {
    while (life.litter > 0) scoop(life);
    for (const mess of [...life.messes]) tidy(life, mess);
    if (day % 2 === 0) brush(life, 1);
    if (life.dirt > 0.5) {
      wash(life, 1);
      dry(life, 1);
    }
  }
  if (keeper.heals && life.ill) heal(life);
  if (willEat(life) && (keeper.food === 'wet' || life.food < 0.75)) {
    if (keeper.food === 'wet') {
      life.stock.wet = 1;
      serve(life, 'wet');
    } else serve(life, 'dry');
    bite(life, 1);
  }
  if (keeper.stocks && life.bowl.amount === 0) serve(life, 'dry');
  for (let i = 0; i < keeper.treats; i++) {
    life.stock.treat = 1;
    giveTreat(life);
  }
  if (keeper.play) exercise(life, keeper.play);
  if (keeper.pets) cuddle(life, 0.35);
  if (life.bladder >= 1) relieve(life);
}

function heal(life: Life): void {
  const remedy = (Object.keys(REMEDIES) as Remedy[]).find((r) => REMEDIES[r].cures === life.ill!.id)!;
  if (REMEDIES[remedy].price > 0 && !life.stock[remedy] && !buy(life, remedy)) medicate(life, 'warmth');
  else medicate(life, remedy);
}

// ---------------------------------------------------------------------------------------------------------------------
// Visit bot: plays by the events the game really produces (leaps, catches, fetches, petting seconds), not by one number.
// ---------------------------------------------------------------------------------------------------------------------

/** Events per minute of each toy, as measured on the phone. */
const PER_MINUTE = {
  wand: { land: 10, catch: 6 },
  // Twice as many, and half as tiring: see `vigour`.
  ball: { land: 6, catch: 3 },
  hide: { hide: 1 },
} as const;
/** Petting is mostly purring after a few seconds. */
const BLISS = 0.8;

export type Toy = 'wand' | 'ball' | 'hide';

export interface Player {
  name: string;
  /** Hours of the day (with a fraction) at which it looks in, and the chance that it really does. */
  visits: { at: number; chance: number }[];
  /** Plays only every this many days. */
  every: number;
  /** Minutes of play per visit, a range. */
  minutes: [number, number];
  toys: Toy[];
  /** Seconds of petting per visit. */
  petting: number;
  food: 'dry' | 'wet';
  /** Meals per visit when it also leaves food out. */
  treats: number;
  /** Offers food only when the kitten is this hungry (or always when 9). */
  feedBelow: number;
  cleans: boolean;
  /** Chance per visit to brush when the coat is rough, and to bathe when it is grubby. */
  grooms: number;
  /** In every pot (a sunflower when missing). */
  grows?: PlantId;
  /** It spends buttons in the shop. */
  shops: boolean;
  heals: boolean;
  /** Tries to find buttons (seeks around the flat) this many times per visit. */
  seeks: number;
  /** Leaves a portion of dry food in the bowl. */
  stocks: boolean;
  /** Days of the week (0 = Monday) it plays on. Every day when missing. */
  weekdays?: number[];
  /** Clicks the food as many times as the kitten allows, treats included. */
  gorges?: boolean;
  /** Empties the litter box. Same as `cleans` when missing. */
  scoops?: boolean;
  /** Pays for medicine. Without it only the free home remedies are used. */
  buysMedicine?: boolean;
  /** Chance per visit that the litter box is emptied (1 when missing). A person forgets now and then. */
  scoopChance?: number;
  /** Chance per visit that a mess is tidied (1 when missing). */
  tidyChance?: number;
  /** Chance that the kitten is dried after a bath (0.8 when missing). */
  dries?: number;
  /** Medicines are picked blindly: the share of illnesses treated with the wrong one first. */
  guesses?: number;
  /** Puts a fat kitten into the running wheel. */
  runs?: boolean;
  /** Looks at an illness only after this many days (the player who ignores it). */
  healsAfter?: number;
}

export const PLAYERS = {
  regular: {
    name: 'regular', visits: [{ at: 8, chance: 1 }, { at: 13, chance: 0.55 }, { at: 19.5, chance: 1 }], every: 1, minutes: [1, 2], toys: ['wand', 'ball', 'wand', 'hide'], petting: 20,
    food: 'dry', treats: 0, feedBelow: 0.7, cleans: true, grooms: 0.12, shops: true, heals: true, seeks: 1.5, stocks: true,
  },
  spoiling: {
    name: 'spoiling', visits: [8, 11, 14, 17, 20].map((at) => ({ at, chance: 1 })), every: 1, minutes: [0, 0], toys: [], petting: 30,
    food: 'wet', treats: 1, feedBelow: 9, cleans: true, grooms: 0.12, shops: false, heals: true, seeks: 1, stocks: false,
  },
  careless: {
    name: 'careless', visits: [{ at: 19, chance: 1 }], every: 2, minutes: [0.5, 1], toys: ['wand'], petting: 0, food: 'dry', treats: 0, feedBelow: 0.7,
    cleans: false, grooms: 0, shops: false, heals: true, seeks: 0, stocks: false,
  },
} satisfies Record<string, Player>;

/** Messes that tell the player something was missing. Those made out of joy do not. */
const trouble = (life: Life): number => life.messes.filter((m) => m !== life.frolic).length;

/** What is waiting for the player when it opens the game: things to do, as the kitten shows them. */
export function chores(life: Life, now = life.at): {
  food: boolean; litter: boolean; fun: boolean; love: boolean; messes: number; ill: boolean; total: number; grubby: boolean; wish: boolean;
  felt: { hungry: boolean; sad: boolean; offended: boolean; wrong: boolean };
} {
  const food = life.food < 0.6 || life.bowl.amount === 0;
  const litter = life.litter >= 1;
  const fun = life.fun < 0.65;
  const love = life.love < 0.65;
  // A rough coat and a grubby kitten are visible too.
  const grooming = +(life.coat < 0.4 || life.dirt > 0.6);
  const total = +food + +litter + +fun + +love + grooming + life.messes.length + +(life.ill !== null);
  const need = wants(life);
  const felt = {
    hungry: need.includes('food'), sad: need.includes('fun') || need.includes('love'), offended: mood(life, now) === 'offended',
    wrong: need.length > 0 || trouble(life) > 0 || life.ill !== null,
  };
  return { food, litter, fun, love, messes: trouble(life), ill: life.ill !== null, total, felt, grubby: grooming > 0, wish: life.wish.id !== null };
}

export interface Visit {
  day: number;
  /** Chores found on arrival. */
  chores: number;
  messes: number;
  ill: boolean;
  /** Minutes spent. */
  minutes: number;
  /** What the kitten showed on arrival. */
  hungry: boolean;
  sad: boolean;
  offended: boolean;
  /** Anything at all that was wrong: a need, a mess or an illness. */
  wrong: boolean;
  /** A rough coat or a grubby kitten was visible, and a wish was waiting. */
  grubby: boolean;
  wish: boolean;
  /** Things still wrong when the player left, and how many of them are needs and messes (not an illness being treated). */
  left: number;
  undone: number;
}

export interface Run {
  life: Life;
  visits: Visit[];
  days: { day: number; weight: number; build: string; mood: string; buttons: number; income: number; ill: string; messes: number; vet: boolean }[];
  /** Day of each shop purchase and its price. */
  bought: { day: number; item: string; price: number }[];
  /** Days on which an illness broke out. */
  sick: number[];
  earned: number;
  /** Buttons spent on medicine. */
  medicine: number;
  /** The morning pay of each day. */
  pays: number[];
  /** Buttons found in the flat. */
  found: number;
  /** Wishes made true. */
  wishes: number;
  /** Messes out of sheer joy: found on arrival, and made while the player looked on. */
  joys: { found: number; seen: number; stopped: number };
  /** Day on which each sticker came, and the buttons they paid. */
  stickers: { day: number; id: StickerId }[];
  /** Which illness broke out, in order. */
  sickIds: string[];
  /** Medicine given: the wrong one, and the doses of any kind. */
  wrong: number;
  doses: number;
}

/** Part of the kitten's wishes that a player makes come true. */
const WISHES_GRANTED = 0.7;

/** In the order a person would want them: cheap and visible first. */
const WISHES: { slot: string; piece: string; price: number }[] = [
  { slot: 'collar', piece: 'coral', price: COLLAR_PRICE },
  { slot: 'pet-bed', piece: 'pet-bed-mint', price: FURNITURE['pet-bed-mint'].price },
  { slot: 'hat', piece: 'bow', price: HATS.bow },
  { slot: 'lamp', piece: 'lamp', price: FURNITURE.lamp.price },
  { slot: 'sofa', piece: 'sofa-teal', price: FURNITURE['sofa-teal'].price },
  { slot: 'collar', piece: 'sun', price: COLLAR_PRICE },
  { slot: 'cat-tree', piece: 'cat-tree-mint', price: FURNITURE['cat-tree-mint'].price },
  { slot: 'wall-living', piece: 'sky', price: WALL_PRICE },
  { slot: 'bed', piece: 'bed-mint', price: FURNITURE['bed-mint'].price },
  { slot: 'tunnel', piece: 'tunnel', price: FURNITURE.tunnel.price },
  { slot: 'bowl-water', piece: 'fountain', price: FURNITURE.fountain.price },
  { slot: 'aquarium', piece: 'aquarium', price: FURNITURE.aquarium.price },
  { slot: 'rug-cat', piece: 'rug-cat', price: FURNITURE['rug-cat'].price },
  { slot: 'lamp', piece: 'lantern', price: FURNITURE.lantern.price },
  { slot: 'lamp', piece: 'xmas-tree', price: FURNITURE['xmas-tree'].price },
  { slot: 'cat-shelf', piece: 'cat-shelf', price: FURNITURE['cat-shelf'].price },
  { slot: 'pet-bed', piece: 'mushroom-house', price: FURNITURE['mushroom-house'].price },
  { slot: 'aquarium', piece: 'piano', price: FURNITURE.piano.price },
  { slot: 'window-seat', piece: 'window-seat', price: FURNITURE['window-seat'].price },
  { slot: 'herb-rack', piece: 'herb-rack', price: FURNITURE['herb-rack'].price },
  { slot: 'hanging-pot', piece: 'hanging-pot', price: FURNITURE['hanging-pot'].price },
  { slot: 'moon-mobile', piece: 'moon-mobile', price: FURNITURE['moon-mobile'].price },
  { slot: 'garland', piece: 'garland', price: FURNITURE.garland.price },
  { slot: 'feeder', piece: 'feeder', price: FURNITURE.feeder.price },
  { slot: 'hammock', piece: 'hammock', price: FURNITURE.hammock.price },
  { slot: 'cat-tree', piece: 'cat-tree-castle', price: FURNITURE['cat-tree-castle'].price },
  { slot: 'sofa', piece: 'sofa-honey', price: FURNITURE['sofa-honey'].price },
  { slot: 'bed', piece: 'bed-honey', price: FURNITURE['bed-honey'].price },
  ...(Object.keys(HATS) as (keyof typeof HATS)[]).filter((h) => h !== 'bow').map((h) => ({ slot: 'hat', piece: h, price: HATS[h] })),
  ...(Object.keys(WINGS) as (keyof typeof WINGS)[]).map((w) => ({ slot: 'back', piece: w, price: WINGS[w] })),
  ...(Object.keys(COLLARS) as (keyof typeof COLLARS)[]).filter((c) => !['teal', 'coral', 'sun'].includes(c)).map((c) => ({ slot: 'collar', piece: c, price: COLLAR_PRICE })),
  ...(['living', 'kitchen', 'bath', 'bedroom'] as const).flatMap((room) =>
    (['peach', 'mint', 'sky', 'lilac', 'honey', 'rose'] as const).filter((w) => !(room === 'living' && w === 'sky') && w !== { living: 'peach', kitchen: 'mint', bath: 'sky', bedroom: 'lilac' }[room])
      .map((w) => ({ slot: `wall-${room}`, piece: w, price: WALL_PRICE }))),
  ...Object.keys(RUGS).map((piece) => ({ slot: 'rug-living', piece, price: RUG_PRICE })),
  ...Object.keys(FLOORS).map((piece) => ({ slot: 'floor-living', piece, price: FLOOR_PRICE })),
  // What is left to save up for when everything else is there.
  { slot: 'fridge', piece: 'fridge-strawberry', price: FURNITURE['fridge-strawberry'].price },
  { slot: 'sofa', piece: 'sofa-rainbow', price: FURNITURE['sofa-rainbow'].price },
  { slot: 'bathtub', piece: 'bathtub-shell', price: FURNITURE['bathtub-shell'].price },
  { slot: 'counter', piece: 'counter-cake', price: FURNITURE['counter-cake'].price },
  { slot: 'bed', piece: 'bed-royal', price: FURNITURE['bed-royal'].price },
  { slot: 'cat-tree', piece: 'cat-tree-blossom', price: FURNITURE['cat-tree-blossom'].price },
  { slot: 'pet-bed', piece: 'pet-bed-mint', price: 0 },
  // Pieces from packs are bought with money, never with buttons.
].filter((w) => w.price > 0 && !packOf(w.piece));
export const SHOP_TOTAL = WISHES.reduce((sum, w) => sum + w.price, 0);

/** Plays `days` days the way this player would, at the event level. */
export function play(who: Player | ((day: number, life: Life) => Player), days: number, seed = 1, start = new Date(2026, 0, 5, 7).getTime(), from?: Life): Run {
  const rng = new Rng(seed);
  const life = from ?? newLife(start);
  const run: Run = { life, visits: [], days: [], bought: [], sick: [], earned: 0, medicine: 0, pays: [], found: 0, wishes: 0, joys: { found: 0, seen: 0, stopped: 0 }, stickers: [], sickIds: [], wrong: 0, doses: 0 };
  let wish = 0;
  for (let day = 0; day < days; day++) {
    const player = typeof who === 'function' ? who(day, life) : who;
    const before = run.earned;
    let messes = 0;
    let vet = false;
    let ill = '';
    let paid = false;
    if (day % player.every === 0 && (player.weekdays?.includes(day % 7) ?? true)) {
      for (const v of player.visits) {
        if (!rng.chance(v.chance)) continue;
        const now = start + (day * 24 + v.at - 7 + rng.range(-0.4, 0.4)) * HOUR;
        if (now <= life.at) continue;
        const had = life.ill;
        const gap = (now - life.at) / HOUR;
        const fresh = pass(life, now);
        messes += fresh.filter((m) => m !== life.frolic).length;
        if (life.ill && life.ill !== had) {
          run.sick.push(day);
          run.sickIds.push(life.ill.id);
        }
        vet ||= life.vetUntil > now;
        ill ||= life.ill?.id ?? '';
        if (life.vetUntil > now) continue;
        // As in the game: the first opening of a day pays for the one before, never on the very first day, and a day without opening pays nothing.
        if (!paid && day > 0) {
          paid = true;
          const pay = payday(life, now);
          run.pays.push(pay);
          run.earned += pay;
        } else if (gap >= 3 && find(life)) {
          // Later in the day it brings a button it has found.
          run.earned++;
          run.found++;
        }
        run.visits.push(visit2(life, player, rng, day, now, run));
        if (player.shops) wish = shop(life, wish, day, run);
      }
    }
    run.days.push({
      day, weight: +life.weight.toFixed(2), build: build(life), mood: mood(life), buttons: life.buttons, income: run.earned - before, ill, messes, vet,
    });
  }
  return run;
}

/** Time during the visit: the kitten lives on while the player plays. Returns the time at the end. */
function visit2(life: Life, p: Player, rng: Rng, day: number, now: number, run: Run): Visit {
  const arrival = chores(life, now);
  // Its own dice again, see below.
  const whim = new Rng(Math.floor(now / 1000) + 7);
  if (life.frolic && life.messes.includes(life.frolic)) run.joys.found++;
  let clock = now;
  const advance = (seconds: number): void => {
    clock += seconds * 1000;
    pass(life, clock, false);
  };
  let minutes = 0.5;
  advance(20);
  if (p.cleans) {
    for (const mess of [...life.messes]) {
      if (p.tidyChance !== undefined && !rng.chance(p.tidyChance)) continue;
      tidy(life, mess);
      count(life, 'tidy');
      life.buttons++;
      run.earned++;
      advance(10);
    }
    if ((p.scoops ?? true) && (p.scoopChance === undefined || rng.chance(p.scoopChance))) while (life.litter > 0) {
      scoop(life);
      count(life, 'scoop');
    }
    advance(10);
  }
  if (p.cleans) {
    for (const pot of life.garden) {
      const purse = life.buttons;
      const plant = pick(life, pot);
      if (plant) count(life, 'plant');
      if (plant === 'dandelion') {
        const wish = wishNow(life, clock, rng);
        if (wish) fulfil(life, wish, clock);
      }
      run.earned += life.buttons - purse;
      if (!pot.plant) sow(pot, p.grows ?? 'sunflower');
      water(pot);
    }
  }
  // The morning gift is answered on the first visit of a day.
  if (!run.visits.some((v) => v.day === day)) count(life, 'gift');
  if (p.heals && life.ill && day >= (p.healsAfter ?? 0) + (run.sick.at(-1) ?? 0)) healPlayer(life, run, p.buysMedicine ?? true, p.guesses ?? 0, rng);
  if (p.gorges) {
    // Every tap on the food: as long as the kitten takes it, treats included.
    for (let i = 0; i < 4; i++) {
      if (life.stock.wet || buy(life, 'wet')) serve(life, 'wet');
      else serve(life, 'dry');
      bite(life, 1);
    }
    for (let i = 0; i < p.treats; i++) if ((life.stock.treat || buy(life, 'treat')) && giveTreat(life)) minutes += 0.05;
    advance(30);
    minutes += 0.5;
  } else if (willEat(life) && life.food < p.feedBelow) {
    if (p.food === 'wet') {
      life.stock.wet = Math.max(life.stock.wet ?? 0, 1);
      serve(life, 'wet');
      bite(life, 1);
    } else {
      serve(life, 'dry');
      bite(life, 1);
      // Dry food costs nothing: a portion is left in the bowl for later.
      if (p.stocks) serve(life, 'dry');
    }
    advance(20);
    minutes += 0.3;
  }
  if (p.stocks && life.bowl.amount === 0) serve(life, 'dry');
  if (!p.gorges) for (let i = 0; i < p.treats; i++) {
    life.stock.treat = Math.max(life.stock.treat ?? 0, 1);
    giveTreat(life);
  }
  // Mischief in front of the player: every third one is stopped in time.
  if (playful(life) && p.minutes[1] > 0 && whim.chance(0.8)) {
    if (whim.chance(0.33)) {
      hush(life);
      run.joys.stopped++;
    } else {
      const mess = FROLICS[(life.deeds.tidy ?? 0) % FROLICS.length]!;
      frolic(life, mess);
      run.joys.seen++;
      if (p.cleans && whim.chance(p.tidyChance ?? 1)) {
        tidy(life, mess);
        count(life, 'tidy');
        life.buttons++;
        run.earned++;
        minutes += 0.2;
      }
    }
  }
  if (p.runs && build(life) === 'fat') for (let m = 0; m < ROUND; m++) runWheel(life, 1);
  const length = p.minutes[0] === p.minutes[1] ? p.minutes[0] : rng.range(p.minutes[0], p.minutes[1]);
  if (length > 0) playFor(life, (p.toys[rng.int(0, p.toys.length - 1)] ?? 'wand'), length, advance);
  // The events of play are counted the way the game counts them.
  for (let n = 0; n < length * 6 && p.toys.includes('wand'); n++) count(life, 'catch');
  for (let n = 0; n < length && p.toys.includes('hide'); n++) count(life, 'hide');
  minutes += length;
  if (p.petting > 0) {
    for (let s = 0; s < p.petting; s++) cuddle(life, PETTING.touch + BLISS * PETTING.bliss);
    advance(p.petting);
    minutes += p.petting / 60;
  }
  if (p.grooms > 0) {
    // The first sign (scratching, coughing) is noticed more often than a rough coat alone.
    const warning = sign(life.risk);
    if ((life.coat < 0.4 || warning === 'hairball') && rng.chance(warning === 'hairball' ? 0.6 : p.grooms)) {
      brush(life, 1);
      count(life, 'brush');
      minutes += 0.3;
    }
    if ((life.dirt > 0.6 || warning === 'fleas') && rng.chance(warning === 'fleas' ? 0.6 : p.grooms * 0.8)) {
      wash(life, 1);
      count(life, 'bath');
      life.dirt = 0;
      if (rng.chance(p.dries ?? 0.8)) dry(life, 1);
      minutes += 1;
    }
  }
  for (let i = 0; i < p.seeks; i++) if (rng.chance(0.45) && find(life)) {
    run.earned++;
    run.found++;
  }
  // Its own dice, so the rest of the visit stays the same with and without wishes.
  const dice = new Rng(Math.floor(clock / 1000));
  dream(life, clock, dice);
  const wished = life.wish.id;
  if (length > 0 && p.cleans && wished && dice.chance(WISHES_GRANTED) && fulfil(life, wished, clock)) {
    run.earned += WISH_PAY;
    run.wishes++;
    if (wished === 'photo') count(life, 'photo');
  }
  // Now and then a photo for the album, a sticker when a long goal is reached.
  if (p.cleans && dice.chance(0.06)) count(life, 'photo');
  if (length > 0 && p.cleans && dice.chance(0.6)) run.earned += reward(life, 'fish', dice.int(12, 42)).buttons;
  for (let won = award(life); won; won = award(life)) {
    run.earned += won.pay;
    run.stickers.push({ day, id: won.id });
  }
  if (life.bladder >= 1) relieve(life);
  const left = wants(life).length + life.messes.length + +(life.ill !== null);
  const undone = wants(life).length + life.messes.length;
  return { day, chores: arrival.total, messes: arrival.messes, ill: arrival.ill, minutes, ...arrival.felt, grubby: arrival.grubby, wish: arrival.wish, left, undone };
}

/** Events of one toy, minute by minute. */
function playFor(life: Life, toy: Toy, minutes: number, advance: (s: number) => void): void {
  for (let left = minutes; left > 0; left -= 0.5) {
    const part = Math.min(0.5, left);
    const per = PER_MINUTE[toy] as Record<string, number>;
    for (const [event, count] of Object.entries(per)) {
      const n = count * part;
      for (let i = 0; i < n; i++) exercise(life, EFFORT[event as keyof typeof EFFORT]);
    }
    advance(Math.min(0.5, left) * 60);
  }
}

function healPlayer(life: Life, run: Run, buys: boolean, guesses: number, rng: Rng): void {
  const right = (Object.keys(REMEDIES) as Remedy[]).find((r) => REMEDIES[r].cures === life.ill!.id)!;
  // A guess is a wrong medicine from the shelf; the examination would have told which one.
  const others = (Object.keys(REMEDIES) as Remedy[]).filter((r) => !isGeneral(r) && r !== 'vitamins' && r !== right);
  const remedy = guesses > 0 && rng.chance(guesses) ? rng.pick(others) : right;
  if (remedy !== right) {
    // Tried first, noticed it did nothing, then the right one.
    run.wrong++;
    const cost = REMEDIES[remedy].price;
    if (buys && cost > 0 && !life.stock[remedy] && life.buttons >= cost + 4 && buy(life, remedy)) run.medicine += cost;
    medicate(life, remedy);
  }
  const price = REMEDIES[remedy].price;
  // Medicine is bought only from what is left over, never at the cost of a shop wish; with nothing to spare, the home remedy.
  if (buys && price > 0 && !life.stock[remedy] && life.buttons >= price + 4 && buy(life, remedy)) run.medicine += price;
  const result = medicate(life, (life.stock[remedy] ?? 0) > 0 || price === 0 ? remedy : 'warmth');
  if (result === 'cured') count(life, 'cure');
  if (result === 'cured' || result === 'better') run.doses++;
}

function shop(life: Life, wish: number, day: number, run: Run): number {
  while (wish < WISHES.length) {
    const item = WISHES[wish]!;
    if (life.buttons < item.price) break;
    furnish(life, item.slot, item.piece, item.price);
    run.bought.push({ day, item: `${item.slot}:${item.piece}`, price: item.price });
    wish++;
  }
  return wish;
}

export const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
export const quantile = (xs: number[], q: number): number => {
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
};
