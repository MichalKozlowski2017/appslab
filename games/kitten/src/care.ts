import { clamp, haptics } from '@appslab/core';
import { Vector3 } from 'three';
import { NEED_ICONS } from './hud.ts';
import type { CoatId } from './kitten/coats.ts';
import type { Litter } from './litter.ts';
import { tx } from './locales/index.ts';
import { WISH_ICONS } from './menus.ts';
import { dream, settled } from './sim/wishes.ts';
import type { Messes } from './messes.ts';
import { COLLARS, type CollarId, KERCHIEFS, type HatId, type WingsId } from './sim/decor.ts';
import { ripe, thirsty } from './sim/garden.ts';
import { type RoomId, ROOMS, type StationId, STATIONS } from './sim/home.ts';
import { bite, build, find, type Food, FOODS, grown, LITTER_FULL, MAX_FOUND, measure, type Mess, type Mood, mood, pass, relieve, serve, soil } from './sim/life.ts';
import { cureOf, dueAt, type IllnessId, sign } from './sim/health.ts';
import type { World } from './tools/tool.ts';
import { photoOpen } from './polaroid.ts';
import { sheetHeight } from './sheet.ts';
import { DAWN } from './sim/story.ts';
import type { Bowl } from './toys.ts';

const THINK_EVERY = 9;
/** Below this it goes to the bowl by itself. */
const APPETITE = 0.55;
/** It asks for a clean litter box this long before it goes elsewhere. */
const HOLDS = 40;
/** A visit this long may end with a goodbye. A break this long makes a new visit. */
const VISIT_SECONDS = 70;
const BREAK = 3_600_000;
/** The player knows that it is too round. */
const ROUND_TIP = 'round';
const SLIM_PAY = 4;
const EVENING = 17;

interface Look { frown?: number; ears?: number; weary?: number; crying?: boolean }

const LOOKS: Partial<Record<Mood, Look>> = {
  sick: { frown: 1, ears: 0.35, weary: 0.3, crying: true },
  lonely: { frown: 1, ears: 0.3, crying: true },
  offended: { frown: -1, ears: 0.5 },
  hungry: { frown: -0.45, ears: 0.15 },
  dirty: { frown: -0.4 },
  bored: { frown: 0.5, weary: 0.2 },
  sleepy: { weary: 0.45 },
};

const THOUGHTS: Partial<Record<Mood, string>> = {
  sick: 'thermometer', lonely: 'heart', offended: 'heart', hungry: NEED_ICONS.food, dirty: NEED_ICONS.litter, bored: NEED_ICONS.fun, sleepy: 'bed',
};

/** What each prank on the furniture leaves behind. */
const DAMAGE: Partial<Record<StationId, Mess>> = { 'sofa-side': 'scratched-sofa', bag: 'torn-bag', paper: 'paper' };

/** Buttons lie about in these. */
const HIDEOUTS: ReadonlySet<StationId> = new Set<StationId>(['sofa', 'carton', 'wardrobe', 'bed', 'tunnel', 'tree-top', 'fridge', 'washer-top', 'robot']);

/** Milliseconds between two times an ill kitten is sick. */
const RELIEF = 240_000;

/** Lets the kitten's life go on while somebody is looking, and shows it: in the fur, the face, the bowl and the litter box. */
export class Care {
  private readonly world: World;
  private readonly bowl: Bowl;
  private readonly litter: Litter;
  private readonly messes: Messes;
  private tick = 0;
  private thinkIn = 4;
  /** First things first: the morning gift comes before wishes. */
  private dreamIn = 15;
  private goodbyeIn = VISIT_SECONDS;
  private holding = 0;
  private gone = false;
  private warned = false;
  onSoiled: (mess: Mess) => void = () => {};
  onFound: () => void = () => {};
  /** It has grown. */
  onTaller: () => void = () => {};
  /** A quiet moment late in the visit. True when the game had something to ask. */
  onLull: () => boolean = () => false;
  /** The vet has brought it back. */
  onHome: (news: [string, string]) => void = () => {};

  constructor(world: World, bowl: Bowl, litter: Litter, messes: Messes) {
    this.world = world;
    this.bowl = bowl;
    this.litter = litter;
    this.messes = messes;
    if (world.life.bowl.amount > 0) bowl.fill(world.life.bowl.kind);
    messes.sync(world.life.messes);
    world.hud.setCoins(world.life.buttons);
  }

  /** The game was closed until now. */
  catchUp(): Mess[] {
    if (Date.now() - this.world.life.at > BREAK) this.goodbyeIn = VISIT_SECONDS;
    const news = pass(this.world.life, Date.now());
    this.messes.sync(this.world.life.messes);
    return news;
  }

  /** At the vet. */
  get away(): boolean {
    return this.world.life.vetUntil > Date.now();
  }

  /** Out of the vet's hands, about to come in. */
  get returning(): boolean {
    return this.gone && !this.away;
  }

  private get stale(): boolean {
    const { amount, age, kind } = this.world.life.bowl;
    return amount > 0.02 && age > FOODS[kind].spoils;
  }

  /** Before the mind decides: a hungry kitten remembers the food in the bowl. */
  before(busy: boolean): void {
    const { life, mind } = this.world;
    if (!busy && mind.food === 0 && !mind.mouth && life.bowl.amount > 0.02 && life.food < APPETITE) mind.food = Math.min(1, life.bowl.amount);
  }

  /** After it: what is missing from the bowl is in its belly. */
  after(dt: number, foodBefore: number, busy: boolean): void {
    const { life, mind } = this.world;
    const eaten = foodBefore - mind.food;
    if (eaten > 0 && mind.activity !== 'walk') bite(life, mind.food === 0 && life.bowl.amount <= 1 ? life.bowl.amount : eaten);
    this.tick += dt;
    if (this.world.name) {
      this.dreamIn -= dt;
      this.goodbyeIn -= dt;
    }
    if (this.tick > 1) {
      this.tick = 0;
      pass(life, Date.now(), false);
      if (mind.asleep) life.tired = Math.max(0, life.tired - 1 / 90);
      this.show(busy);
      if (!busy) this.toilet();
      if (!busy && !mind.gift && !mind.asleep && mind.mood !== 'sick' && mind.mood !== 'offended' && this.world.hud.quiet && measure(life)) this.onTaller();
      this.dream(busy);
    }
    this.look(dt);
    this.think(dt, busy);
    const { amount } = life.bowl;
    // An empty bowl is filled up again from the feeder.
    this.bowl.update(dt, amount - Math.max(0, Math.ceil(amount - 0.01) - 1), this.stale);
    this.litter.update(dt, life.litter);
  }

  serve(kind: Food): boolean {
    if (!serve(this.world.life, kind)) return false;
    this.bowl.fill(kind);
    return true;
  }

  /** The kitten has finished with something in the flat. */
  left(station: StationId): void {
    const { life } = this.world;
    if (station === 'litter') {
      relieve(life);
      this.messes.sync(life.messes);
      return;
    }
    if (HIDEOUTS.has(station) && this.world.stage.rng.next() < 0.45 && find(life)) this.onFound();
    const damage = DAMAGE[station];
    if (damage && soil(life, damage)) {
      this.messes.sync(life.messes);
      this.onSoiled(damage);
    }
  }

  /** After it was sick there is peace for a while. */
  private keepsUntil = 0;

  /** What is wrong shows now and then: a cough with a bit of hair, a sneeze. A sick belly does not keep everything. */
  ail(): void {
    const { life, kitten, puffs, voice } = this.world;
    const mouth = kitten.mouth.getWorldPosition(new Vector3());
    if (life.ill?.id === 'hairball') {
      kitten.meow();
      voice.cough();
      puffs.spawn(mouth, { color: '#e9a25c', count: 9, size: 0.017, up: 0.25, speed: 0.35, gravity: 0.7, lasts: 1.3 });
    } else {
      kitten.boop();
      voice.swish();
      if (life.ill?.id === 'cold') puffs.spawn(mouth, { color: '#a9dcf5', count: 10, size: 0.014, up: 0.2, speed: 0.6, gravity: 1.2, lasts: 0.6 });
    }
    if ((life.ill?.id !== 'poison' && life.ill?.id !== 'hairball') || performance.now() < this.keepsUntil || this.world.stage.rng.next() > 0.3 || !soil(life, 'vomit')) return;
    this.keepsUntil = performance.now() + RELIEF;
    this.messes.sync(life.messes);
    this.onSoiled('vomit');
  }

  private toilet(): void {
    const { life, mind, hud } = this.world;
    if (life.bladder < 1 || mind.food > 0 || mind.mouth) return;
    if (life.litter < LITTER_FULL) {
      this.holding = 0;
      return mind.goUse('litter');
    }
    hud.think(NEED_ICONS.litter);
    if (++this.holding < HOLDS) return;
    this.holding = 0;
    const before = life.messes.length;
    relieve(life);
    this.messes.sync(life.messes);
    if (life.messes.length > before) this.onSoiled(life.messes.at(-1)!);
  }

  /** Something has just changed how it feels. */
  feel(): void {
    this.world.mind.mood = mood(this.world.life, Date.now());
  }

  private show(busy: boolean): void {
    const { life, hud, mind } = this.world;
    this.feel();
    mind.heavy = build(life) === 'fat';
    const up = Object.values(life.decor);
    mind.closed = new Set<StationId>([
      ...(life.litter >= LITTER_FULL ? ['litter' as const] : []),
      ...STATIONS.filter((s) => (s.needs && !up.includes(s.needs)) || (s.behind && up.includes(s.behind))).map((s) => s.id),
      ...(life.messes.includes('torn-bag') ? ['bag' as const] : []),
      ...(life.messes.includes('scratched-sofa') ? ['sofa-side' as const] : []),
      ...(life.messes.includes('paper') ? ['paper' as const] : []),
    ]);
    hud.setNeed('food', Math.min(1, life.food));
    hud.setNeed('litter', 1 - life.litter / LITTER_FULL);
    hud.setNeed('fun', life.fun);
    hud.setNeed('love', life.love);
    hud.setCoins(life.buttons);
    hud.setStock('treat', life.stock.treat ?? 0);
    hud.setWish(life.wish.id && !this.away ? WISH_ICONS[life.wish.id] : null);
    this.announce();
    if (!busy) this.figure();
    const calls: Record<RoomId, boolean> = {
      kitchen: (life.food < 0.3 && life.bowl.amount < 0.05) || this.stale,
      bath: life.litter >= LITTER_FULL - 1 || (life.ill !== null && life.at >= dueAt(life.ill, cureOf(life.ill))) || life.dirt > 0.6,
      living: life.fun < 0.28,
      bedroom: life.tired > 0.8,
      balcony: mind.heavy || life.garden.some((pot) => ripe(pot) || thirsty(pot)),
    };
    for (const room of ROOMS) hud.setCall(room, calls[room] || this.messes.in(room));
  }

  /** What the player has to know: the vet has the kitten, or the food went bad. */
  private announce(): void {
    const { life, hud, mind, name } = this.world;
    const { away } = this;
    if (away && !this.gone) mind.drop();
    if (away && (!this.gone || hud.quiet)) hud.say(...tx.atVet(name, Math.ceil((life.vetUntil - Date.now()) / 3_600_000)), 3600);
    if (!away && this.gone) {
      mind.reveal(mind.base, 0);
      this.onHome(tx.backHome(name));
    }
    this.gone = away;
    if (this.stale && !this.warned && hud.viewed === 'kitchen' && hud.quiet) hud.say(...tx.stale, 5);
    this.warned = this.stale && (this.warned || hud.viewed === 'kitchen');
  }

  /** A round belly is news, and so is the day it is gone. */
  private figure(): void {
    const { life, hud, mind, name, kitten, hearts, voice } = this.world;
    if (!hud.quiet || mind.gift || mind.asleep || this.away || sheetHeight() > 0 || photoOpen()) return;
    const told = life.tips.indexOf(ROUND_TIP);
    if (mind.heavy && told < 0) {
      life.tips.push(ROUND_TIP);
      hud.say(...tx.tubby(name), 7, 'wheel');
    } else if (told >= 0 && build(life) === 'fit') {
      life.tips.splice(told, 1);
      life.buttons += SLIM_PAY;
      const [title, text] = tx.slimAgain(name);
      hud.say(title, `${text} ${tx.dreamPay(SLIM_PAY)}`, 6, 'wheel');
      kitten.bounce(1.2);
      for (let i = 0; i < 4; i++) hearts.spawn(kitten.headPoint());
      voice.jingle();
      haptics.success();
    }
  }

  private look(dt: number): void {
    const { life, kitten, mind } = this.world;
    const look = LOOKS[mind.mood] ?? {};
    const soothed = mind.activity === 'enjoy' || mind.activity === 'eat';
    kitten.frown = soothed ? 0 : look.frown ?? 0;
    kitten.ears = look.ears ?? 0;
    kitten.weary = mind.asleep ? 0 : look.weary ?? 0;
    kitten.crying = !soothed && (look.crying ?? false);
    kitten.group.visible = !this.away;
    kitten.grow(grown(life));
    const collar = (life.decor.collar as CollarId | undefined) ?? 'teal';
    kitten.dress(COLLARS[collar], collar !== 'teal', life.cone > Date.now() && !this.world.hiding, (life.decor.hat as HatId | undefined) ?? null, (life.decor.back as WingsId | undefined) ?? null, mind.things.some((t) => t.place === 'head') || this.world.foam > 0.05 || this.world.hiding, KERCHIEFS[collar]);
    kitten.snug = mind.station === 'tunnel' || (mind.station === 'cat-bed' && life.decor['pet-bed'] === 'mushroom-house');
    kitten.dye((life.decor.fur as CoatId | undefined) ?? 'ginger');
    const coming = sign(life.risk);
    const shows = (id: IllnessId) => (life.ill?.id === id ? 1 - (life.ill?.progress ?? 0) * 0.5 : coming === id ? 0.4 : 0);
    kitten.wear(dt, {
      fat: Math.max(life.weight / 2, shows('bellyache') * 0.75), dirt: clamp((life.dirt - 0.2) / 0.7, 0, 1), wet: life.wet, foam: this.world.foam, bald: shows('ringworm'), queasy: shows('poison'), runny: shows('cold'),
      waxy: shows('ears'), bleary: shows('eyes'), swollen: shows('tooth'),
    });
    kitten.scratchy(dt, shows('fleas'), shows('thorn'));
  }

  /** Something new it would like to do. */
  private dream(busy: boolean): void {
    const { life, hud, mind, name, stage } = this.world;
    if (this.dreamIn > 0 || busy || mind.gift || mind.asleep || !hud.quiet) return;
    // Nothing may cover what it says.
    if (sheetHeight() > 0 || photoOpen()) return;
    const wish = dream(life, Date.now(), stage.rng);
    if (!wish) return this.goodbye();
    hud.say(tx.dreams(name), tx.wishes[wish], 6);
    hud.think(WISH_ICONS[wish], 6);
  }

  /** All is well: the player may go, and hears when to come back. Once a visit. */
  private goodbye(): void {
    const { life, hud, name } = this.world;
    const now = Date.now();
    if (this.goodbyeIn > 0 || this.onLull()) return;
    // Opening the game again at once is the same visit. The clock may have been put back.
    if (Math.abs(now - life.bye) < BREAK || !settled(life, now)) return;
    this.goodbyeIn = Infinity;
    life.bye = now;
    const hour = new Date().getHours();
    const back = hour >= EVENING || hour < DAWN ? 'tomorrow' : life.found < MAX_FOUND ? 'button' : 'soon';
    hud.say(tx.goodbye.title(name), tx.goodbye[back], 7);
  }

  /** Now and then it thinks of what it misses. */
  private think(dt: number, busy: boolean): void {
    const { hud, mind } = this.world;
    this.thinkIn -= dt;
    if (this.thinkIn > 0) return;
    this.thinkIn = THINK_EVERY;
    const { id } = this.world.life.wish;
    const thought = THOUGHTS[mind.mood] ?? (mind.heavy && this.world.stage.rng.next() < 0.5 ? 'wheel' : id && WISH_ICONS[id]);
    if (!thought || busy || mind.asleep || mind.gift) return;
    hud.think(thought);
    haptics.tap();
  }
}

