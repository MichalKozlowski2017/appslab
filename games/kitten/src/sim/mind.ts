import { approach, clamp, damp, type Rng } from '@appslab/core';
import { TABLE } from './home.ts';
import { MUG_HOME, type Thing } from './things.ts';
import { type Spot, Walker } from './walker.ts';

/** Where the finger touches the kitten. */
export type Touch = 'head' | 'cheek' | 'chin' | 'nose' | 'back' | 'belly' | 'tail' | 'paw';

export type Activity =
  | 'sit' | 'walk' | 'loaf' | 'sleep' | 'stretch'
  | 'enjoy' | 'eat' | 'lick'
  | 'stalk' | 'wiggle' | 'leap' | 'catch'
  | 'offer' | 'grab' | 'push' | 'knead'
  | 'scratch' | 'dig' | 'squat' | 'watch' | 'drink' | 'sulk' | 'mope' | 'itch' | 'beg' | 'trick' | 'dangle'
  | 'wash' | 'whirl' | 'roll';

export type MindEvent = 'munch' | 'leap' | 'land' | 'catch' | 'miss' | 'finished-food' | 'greet' | 'wake' | 'boop' | 'annoyed'
  | 'ask' | 'sneeze' | 'use' | 'left' | 'stuck' | 'refuse'
  | 'offer' | 'pick' | 'fetched' | 'drop' | 'steal' | 'dodge' | 'caught' | 'escaped' | 'shove' | 'topple' | 'stopped' | 'crash' | 'stunt';

/** Something the kitten does with a thing, in steps. */
export interface Errand {
  kind: 'offer' | 'fetch' | 'flee' | 'push' | 'use';
  thing: Thing | null;
  step: number;
  /** Seconds spent on it. */
  time: number;
  /** A prank the player may stop, unlike running after a thrown thing or for joy. */
  prank: boolean;
}

/** The toy hangs in the air in front of the kitten. */
export interface ToySense extends Spot {
  y: number;
  speed: number;
  /** It runs over the floor, so the kitten runs after it instead of waiting below. */
  floor?: boolean;
  /** How fast it runs after it, when that is faster than usual. */
  pace?: number;
  /** It is so wild about it that it skids in the turns. */
  slip?: boolean;
  /** Where it looks, if not at the toy. */
  look?: Spot & { y: number };
}

export interface Senses {
  touch: Touch | null;
  /** How fast the finger strokes the fur, world units per second. */
  stroke: number;
  toy: ToySense | null;
}

/** The kitten stands here to reach the bowl, with the bowl between it and the player. */
export const BOWL: Spot = { x: 0, z: 0.64 };
/** Distance from the bowl at which the mouth is above it. */
const TO_BOWL = 0.58;
export const ROOM = { x: 0.62, back: -0.45, front: 0.25 };
export const WALK = 0.5;
export const RUN = 1.15;
const EAT_SECONDS = 7;
/** The kitten watches the kibble pour before it runs, or the food would land on its head. */
const POUR_SECONDS = 1.15;
const SLEEPY_AFTER = 45;
const CALM: ReadonlySet<Activity> = new Set(['sit', 'loaf', 'sleep', 'lick', 'stretch', 'knead', 'wash', 'roll']);
/** Runs after its own tail this long. */
const WHIRL_SECONDS = 2.6;
/** Where it sits down to show what it brought. */
const FRONT: Spot = { x: 0, z: 0.2 };
/** As near to the player as it can get. */
const CLOSE: Spot = { x: 0, z: 0.42 };
/** It puts the thing down when nobody answers, and tries again later with today's gift. */
const OFFER_SECONDS = { gift: 60, other: 12 };
const ASK_AGAIN_SECONDS = 12;
/** A rascal gets bored of sitting still with the gift and runs a lap with it. */
const BORED_AFTER = 9;
/** A kitten that slipped away cannot be caught again at once. */
const SLIP_SECONDS = 0.9;
const REACH = 0.36;
const TABLE_FOOT: Spot = { x: 0.5, z: -0.35 };
const TABLE_SEAT: Spot = { x: TABLE.x + 0.2, z: TABLE.z - 0.04 };
/** Moments at which the mug gets a push, with a look at the player before each of them. */
const SHOVES = [1.5, 3.1, 4.6];

/**
 * What the kitten does on a carpet with a player in front of it. Plain logic without rendering, so it can be tested
 * and tuned in Node. `Resident` adds the flat, needs and moods.
 */
export class Mind extends Walker {
  activity: Activity = 'sit';
  /** Seconds in the current activity. */
  time = 0;
  /** Middle of the room the player looks at. The kitten keeps to it. */
  base = 0;
  /** The bowl it eats from. */
  dish: Spot = BOWL;
  /** Character: 0 a cuddler, 1 a rascal. */
  wild = 0.5;
  /** What it carries. */
  mouth: Thing | null = null;
  /** Things in the room it may play with. */
  things: readonly Thing[] = [];
  /** Today's gift, until the player answers it. */
  gift: Thing | null = null;
  /** Bowl contents, 0..1. */
  food = 0;
  /** The toy is in its paws. */
  holding = false;
  /** Pleasure from stroking, 0..1. */
  bliss = 0;
  /** Lying on its side with the belly up for rubbing. */
  flopped = false;
  private bellyRub = 0;
  /** Where its momentum takes it while it skids. */
  private readonly slide = { x: 0, z: 0 };
  /** Time of the last attention from the player, in seconds of kitten life. */
  protected lastCare = 0;
  protected now = 0;
  protected plan = 3;
  protected goal: Spot | null = null;
  private munchIn = 0;
  private pouring = 0;
  private wiggleFor = 0;
  protected errand: Errand | null = null;
  protected prankIn = 8;
  private askIn = 0;
  private slipping = 0;
  private dodges = 0;
  /** Where it lands when it comes down from furniture. */
  protected foot: Spot = TABLE_FOOT;
  /** A jump at the toy, not onto furniture. */
  protected pounce = false;
  protected readonly rng: Rng;
  protected readonly emit: (event: MindEvent) => void;

  constructor(rng: Rng, emit: (event: MindEvent) => void = () => {}) {
    super();
    this.rng = rng;
    this.emit = emit;
  }

  /** A new day: runs in from outside the room with something for the player. Nothing of the last evening may remain. */
  arrive(thing: Thing): void {
    this.drop();
    Object.assign(this.pos, { x: this.base - 1.5, y: 0, z: -0.25 });
    Object.assign(this, { heading: 1.4, speed: 0, ground: 0, roll: 0, food: 0, holding: false, bliss: 0, flopped: false, goal: null });
    this.care();
    this.enter('walk');
    this.gift = thing;
    this.hold(thing);
    this.begin('offer', thing);
  }

  /** The player answered the gift. Soon it is up to something again. */
  answered(): void {
    this.gift = null;
    this.prankIn = Math.min(this.prankIn, 9 - this.wild * 4);
  }

  /** The player threw something. */
  chase(thing: Thing): void {
    this.care();
    if (this.food > 0 || this.activity === 'leap' || this.ground > 0) return;
    this.drop();
    this.begin('fetch', thing);
  }

  /** The player pulled the thing out of its mouth. */
  lose(): void {
    const caught = this.naughty;
    this.mouth = null;
    this.errand = null;
    if (this.activity !== 'leap') this.enter('sit');
    if (caught) this.emit('caught');
  }

  /** It puts down what it carries and forgets what it was up to. */
  drop(): void {
    const { mouth } = this;
    this.mouth = null;
    this.errand = null;
    if (!mouth) return;
    Object.assign(mouth, { place: 'floor', vx: Math.sin(this.heading) * 0.25, vy: 0, vz: Math.cos(this.heading) * 0.25 });
    this.emit('drop');
  }

  /** Doing something that a finger can stop. */
  get naughty(): boolean {
    const { errand } = this;
    return errand !== null && errand.prank && (errand.kind === 'flee' || (errand.kind === 'push' && this.activity === 'push' && errand.step < SHOVES.length));
  }

  /** The player taps the floor: the kitten comes to look. */
  call(spot: Spot): void {
    this.care();
    if (this.busy) return;
    this.goTo(this.inside(spot.x), clamp(spot.z, ROOM.back, ROOM.front));
  }

  fillBowl(): void {
    this.care();
    this.drop();
    this.food = 1;
    this.pouring = POUR_SECONDS;
    if (this.activity !== 'leap' && this.activity !== 'eat' && this.ground === 0) this.enter('sit');
    this.emit('greet');
  }

  boop(): void {
    this.care();
    this.emit('boop');
  }

  /** True when the kitten should not be interrupted by a tap on the floor. */
  get busy(): boolean {
    return this.activity === 'leap' || this.activity === 'eat' || this.activity === 'catch' || this.food > 0 || this.errand !== null || this.ground > 0;
  }

  get asleep(): boolean {
    return this.activity === 'sleep';
  }

  update(dt: number, senses: Senses): void {
    this.now += dt;
    this.time += dt;
    this.slipping -= dt;
    this.feelTouch(dt, senses);
    if (senses.toy) this.care();

    if (!senses.toy) this.holding = false;
    if (this.activity === 'leap') return this.fly(senses.toy);
    if (senses.touch && !this.slip()) return this.enjoy(dt, senses.touch);
    if (this.activity === 'enjoy' && this.time < (this.flopped ? 1.6 : 0.9)) return this.stand(dt);
    this.flopped = false;
    if (senses.toy || this.food > 0) this.drop();
    if (this.ground > 0 && this.errand?.kind !== 'push' && this.errand?.kind !== 'use') return this.climbDown(dt, senses.toy !== null || this.food > 0);
    if (senses.toy) return this.hunt(dt, senses.toy);
    if (this.food > 0) return this.dine(dt);
    if (this.errand) return this.run(dt, this.errand);
    this.relax(dt);
  }

  /** A finger on a kitten that runs or pushes. True when it gets away. */
  private slip(): boolean {
    const { errand } = this;
    if (errand?.kind !== 'flee' && errand?.kind !== 'push') return false;
    if (this.slipping > 0) return true;
    if (errand.kind === 'flee' && this.dodges > 0) {
      this.dodges--;
      this.slipping = SLIP_SECONDS;
      this.goal = null;
      this.emit('dodge');
      return true;
    }
    const caught = this.naughty;
    this.errand = null;
    if (errand.kind === 'flee' && errand.thing) this.begin('offer', errand.thing);
    if (caught) this.emit(errand.kind === 'flee' ? 'caught' : 'stopped');
    return false;
  }

  private feelTouch(dt: number, { touch, stroke }: Senses): void {
    if (!touch) {
      this.bliss = approach(this.bliss, 0, dt * 0.22);
      this.bellyRub = 0;
      return;
    }
    this.care();
    if (touch === 'belly') this.bellyRub += dt * Math.min(stroke * 4, 1);
    if (this.bellyRub > 0.7) this.flopped = true;
    const liking = touch === 'tail' ? -0.5 : (this.flopped || (touch !== 'belly' && touch !== 'paw') ? 0.5 : 0.15) * (1.35 - this.wild * 0.7);
    this.bliss = clamp(this.bliss + dt * liking * (0.35 + Math.min(stroke, 1.5)), 0, 1);
  }

  private enjoy(dt: number, touch: Touch): void {
    if (this.activity !== 'enjoy') {
      if (this.activity === 'sleep') this.emit('wake');
      if (touch === 'tail') this.emit('annoyed');
      // It lay down for exactly this.
      if (this.activity === 'roll') this.flopped = true;
      this.enter('enjoy');
    }
    this.time = 0;
    this.stand(dt);
  }

  private stand(dt: number): void {
    this.speed = damp(this.speed, 0, 12, dt);
    this.turn(dt, clamp(this.heading, -0.5, 0.5), 3);
  }

  private hunt(dt: number, toy: ToySense): void {
    const ahead = toy.floor ? toy.z - this.pos.z : 0.5;
    const gap = Math.hypot(toy.x - this.pos.x, ahead);
    const aim = Math.atan2(toy.x - this.pos.x, ahead);
    switch (this.activity) {
      case 'catch':
        this.speed = 0;
        if (this.time > 1.7) {
          this.holding = false;
          this.enter('stalk');
        }
        return;
      case 'wiggle':
        this.speed = 0;
        this.turn(dt, aim, 6);
        // It got away in the meantime.
        if (toy.slip && (gap > 1 || toy.y > 1)) this.enter('stalk');
        else if (this.time > this.wiggleFor) this.leapAt(toy);
        return;
      case 'stalk': {
        const side = toy.x - this.pos.x;
        // A fast toy is chased, a slow one is crept up on.
        const pace = toy.speed > 1.2 ? RUN : 0.32;
        const near = gap < 0.62;
        // Too fast to stop, it slides past it.
        if (toy.slip && (!near || Math.hypot(this.slide.x, this.slide.z) > 0.45)) return this.skid(dt, toy);
        this.slide.x = this.slide.z = 0;
        if (toy.floor && !near) {
          this.moveTo(dt, { x: this.inside(toy.x, 0.25), z: clamp(toy.z - 0.3, ROOM.back, ROOM.front) }, toy.pace ?? RUN * 1.25, 0.1);
          return;
        }
        this.turn(dt, near ? aim : clamp(Math.sign(side) * 1.1, -1.2, 1.2), 7);
        this.speed = damp(this.speed, near ? 0 : pace, 10, dt);
        this.pos.x = this.inside(this.pos.x + Math.sign(side) * this.speed * dt, 0.25);
        this.pos.z = damp(this.pos.z, -0.1, 2, dt);
        if (near && toy.speed < 1.4 && this.time > 0.7) {
          this.wiggleFor = this.rng.range(0.55, 1.15);
          this.enter('wiggle');
        }
        return;
      }
      default:
        this.enter('stalk');
    }
  }

  /** Too fast for its own paws: it looks one way and slides the other. */
  private skid(dt: number, toy: ToySense): void {
    const { pos, slide: { x, z }, base } = this;
    const dx = toy.x - pos.x;
    const dz = clamp(toy.z - 0.3, ROOM.back, ROOM.front) - pos.z;
    const far = Math.hypot(dx, dz) || 1;
    const pace = Math.min(toy.pace ?? RUN, far * 5);
    const grip = 1 - Math.exp(-3.4 * dt);
    this.slide.x = x + ((dx / far) * pace - x) * grip;
    this.slide.z = z + ((dz / far) * pace - z) * grip;
    this.turn(dt, Math.atan2(dx, dz), 9);
    this.speed = Math.max(0.5, Math.hypot(this.slide.x, this.slide.z));
    pos.x += this.slide.x * dt;
    // It may start further back, by the wall: it comes out, but never goes further.
    const deep = pos.z + this.slide.z * dt;
    if ((deep < ROOM.back && deep < pos.z) || (deep > ROOM.front && deep > pos.z)) this.slide.z = 0;
    else pos.z = deep;
    const over = Math.abs(pos.x - base) - ROOM.x - 0.3;
    if (over <= 0) return;
    pos.x -= Math.sign(pos.x - base) * over;
    const hard = Math.abs(this.slide.x);
    this.slide.x *= -0.6;
    if (hard > 1) this.emit('crash');
  }

  /** How much it slides instead of running where it looks, in metres per second. */
  get drift(): number {
    const { slide: { x, z }, heading } = this;
    const pace = Math.hypot(x, z);
    return Math.hypot(x - Math.sin(heading) * pace, z - Math.cos(heading) * pace);
  }

  private leapAt(toy: ToySense): void {
    this.pounce = true;
    const z = toy.floor ? clamp(toy.z - 0.26, ROOM.back, ROOM.front + 0.05) : 0.12;
    this.takeOff(this.inside(toy.x, toy.floor ? 0.25 : 0.15), z, 0, clamp(toy.y - 0.35, 0.16, 0.75), 0.46 + clamp(toy.y, 0, 1) * 0.12);
    this.enter('leap');
    this.emit('leap');
  }

  protected hop(spot: Spot, toY: number): void {
    this.pounce = false;
    const way = Math.hypot(spot.x - this.pos.x, spot.z - this.pos.z, toY - this.pos.y);
    this.takeOff(spot.x, spot.z, toY, 0.22, clamp(0.36 + way * 0.16, 0.45, 0.8));
    this.enter('leap');
    this.emit('leap');
  }

  private fly(toy: ToySense | null): void {
    const t = this.glide(this.time);
    if (!toy) this.holding = false;
    else if (this.pounce && !this.holding && t > 0.4 && Math.abs(toy.x - this.pos.x) < 0.3 && toy.y - this.pos.y < 0.95 && (!toy.floor || (t === 1 && Math.abs(toy.z - this.pos.z) < 0.5))) {
      this.holding = true;
      this.emit('catch');
    }
    if (t < 1) return;
    this.emit('land');
    if (this.pounce && !this.holding) this.emit('miss');
    this.enter(this.holding ? 'catch' : toy ? 'stalk' : 'sit');
  }

  protected climbDown(dt: number, hurry: boolean): void {
    this.speed = 0;
    if (this.activity !== 'sit') this.enter('sit');
    this.turn(dt, 0, 4);
    if (hurry || this.time > 2.5) this.hop(this.foot, 0);
  }

  protected begin(kind: Errand['kind'], thing: Thing | null, prank = false): void {
    this.errand = { kind, thing, prank, step: 0, time: 0 };
  }

  private hold(thing: Thing): void {
    if (this.mouth !== thing) this.drop();
    thing.place = 'mouth';
    this.mouth = thing;
  }

  private run(dt: number, errand: Errand): void {
    errand.time += dt;
    const { thing } = errand;
    switch (errand.kind) {
      case 'offer':
        if (!this.mouth) {
          this.errand = null;
          return;
        }
        if (!this.moveTo(dt, this.front, this.pace(true), 0.06)) return this.trot();
        // A cuddler kneads the rug while it waits.
        this.rest(dt, this.wild < 0.35 && errand.time % 8 > 4 ? 'knead' : 'offer');
        if (errand.step++ === 0) this.emit('offer');
        if (this.mouth === this.gift) {
          if (this.wild > 0.7 && errand.time > BORED_AFTER) return this.begin('flee', this.gift);
          if (errand.time < OFFER_SECONDS.gift) return;
          this.askIn = ASK_AGAIN_SECONDS;
        } else if (errand.time < OFFER_SECONDS.other) return;
        this.drop();
        return;
      case 'fetch':
        return thing ? this.fetch(dt, errand, thing) : undefined;
      case 'flee':
        return this.flee(dt, errand);
      case 'push':
        return this.push(dt, errand, thing!);
      case 'use':
        return this.use(dt, errand);
    }
  }

  /** Uses something in the flat. A kitten on a bare carpet has nothing to use. */
  protected use(_dt: number, _errand: Errand): void {
    this.errand = null;
  }

  /** Keeps x inside the room. */
  protected inside(x: number, slack = 0): number {
    return clamp(x, this.base - ROOM.x - slack, this.base + ROOM.x + slack);
  }

  /** Where it shows things to the player. */
  protected get front(): Spot {
    return this.here(FRONT);
  }

  protected here({ x, z }: Spot): Spot {
    return this.clear({ x: x + this.base, z });
  }

  /** The same place, or the nearest one beside what lies on the floor. */
  private clear(spot: Spot): Spot {
    const free = (s: Spot) => this.shun.every((p) => Math.hypot(s.x - p.x, s.z - p.z) >= p.r - 0.001);
    const under = this.shun.find((p) => Math.hypot(spot.x - p.x, spot.z - p.z) < p.r);
    if (!under) return spot;
    let best = spot;
    let least = Infinity;
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const beside = { x: under.x + Math.sin(angle) * under.r, z: under.z + Math.cos(angle) * under.r };
      const far = Math.hypot(beside.x - spot.x, beside.z - spot.z);
      if (far >= least || beside.z < ROOM.back - 0.15 || beside.z > 0.42 || this.inside(beside.x, 0.2) !== beside.x || !free(beside)) continue;
      best = beside;
      least = far;
    }
    return best;
  }

  private fetch(dt: number, errand: Errand, thing: Thing): void {
    if (thing.place === 'hand') return this.rest(dt, 'wiggle', Math.atan2(thing.x - this.pos.x, 0.6));
    if (thing.place !== 'floor' || errand.time > 12) {
      this.errand = null;
      return;
    }
    if (this.activity === 'grab') {
      this.speed = 0;
      if (this.time < 0.32) return;
      this.hold(thing);
      this.emit('pick');
      if (errand.prank) this.emit('steal');
      else if (thing !== this.gift || errand.step === 0) this.emit('fetched');
      const away = errand.prank || (thing !== this.gift && this.rng.next() < this.wild - 0.45);
      this.dodges = this.wild > 0.7 ? 1 : 0;
      this.begin(away ? 'flee' : 'offer', thing, errand.prank);
      return;
    }
    // Stops one nose short of it.
    const spot = this.beside(thing);
    if (!this.moveTo(dt, spot, this.pace(true), 0.05)) return this.trot();
    this.speed = 0;
    if (this.turn(dt, Math.atan2(thing.x - this.pos.x, thing.z - this.pos.z), 12) < 0.35 && thing.y < 0.2) this.enter('grab');
  }

  private beside(thing: Thing): Spot {
    const dx = thing.x - this.pos.x;
    const dz = thing.z - this.pos.z;
    const gap = Math.hypot(dx, dz) || 1;
    return {
      x: this.inside(thing.x - (dx / gap) * REACH),
      z: clamp(thing.z - (dz / gap) * REACH, ROOM.back, ROOM.front),
    };
  }

  /** Runs about with a stolen thing, or with nothing but joy. */
  private flee(dt: number, errand: Errand): void {
    this.goal ??= this.clear({ x: this.base + (this.pos.x > this.base ? -1 : 1) * this.rng.range(0.3, ROOM.x), z: this.rng.range(ROOM.back, ROOM.front) });
    if (!this.moveTo(dt, this.goal, RUN * (1 + this.wild * 0.35), 0.1)) return this.trot();
    this.goal = null;
    if (++errand.step < (errand.thing === this.gift ? 3 : 7)) return;
    if (errand.thing && errand.thing === this.gift) return this.begin('offer', this.gift);
    this.drop();
    if (errand.prank) this.emit('escaped');
    this.enter('loaf');
  }

  private push(dt: number, errand: Errand, mug: Thing): void {
    if (mug.place !== 'table' && errand.step < SHOVES.length) {
      const caught = this.naughty;
      this.errand = null;
      if (caught) this.emit('stopped');
      return;
    }
    if (this.ground === 0) {
      if (this.moveTo(dt, TABLE_FOOT, this.pace(false), 0.05)) {
        this.foot = TABLE_FOOT;
        this.hop(TABLE_SEAT, TABLE.top);
      } else this.trot();
      return;
    }
    if (this.activity !== 'push') {
      mug.x = MUG_HOME.x;
      this.enter('push');
    }
    this.speed = 0;
    this.turn(dt, Math.atan2(MUG_HOME.x - this.pos.x, MUG_HOME.z - this.pos.z) * 0.8, 6);
    const next = SHOVES[errand.step];
    if (next === undefined) {
      if (this.time > SHOVES.at(-1)! + 2.4) this.errand = null;
      return;
    }
    if (this.time < next) return;
    errand.step++;
    if (errand.step < SHOVES.length) {
      mug.x -= 0.045;
      this.emit('shove');
      return;
    }
    Object.assign(mug, { place: 'floor', vx: -0.3, vy: 0.4, vz: 0.75 });
    this.emit('topple');
  }

  /** The trick it is showing. */
  get showing(): string | null {
    return null;
  }

  /** How close the paw is to pushing the mug, 0..1. */
  get shove(): number {
    if (this.activity !== 'push') return 0;
    return Math.max(0, ...SHOVES.map((at) => 1 - Math.abs(this.time - at + 0.05) / 0.28));
  }

  protected pace(eager: boolean): number {
    return (eager ? 0.85 : WALK) * (0.72 + this.wild * 0.56);
  }

  protected trot(): void {
    if (this.activity !== 'walk') this.enter('walk');
  }

  protected rest(dt: number, activity: Activity, angle = 0): void {
    if (this.activity !== activity) this.enter(activity);
    this.speed = damp(this.speed, 0, 12, dt);
    this.turn(dt, angle, 6);
  }

  private dine(dt: number): void {
    if (this.activity === 'eat') {
      this.speed = 0;
      this.turn(dt, 0, 8);
      this.munchIn -= dt;
      if (this.munchIn <= 0) {
        this.munchIn = this.rng.range(0.3, 0.46);
        this.emit('munch');
      }
      this.food = Math.max(0, this.food - dt / EAT_SECONDS);
      if (this.food === 0) {
        this.care();
        this.bliss = Math.max(this.bliss, 0.6);
        this.enter('lick');
        this.emit('finished-food');
      }
      return;
    }
    this.pouring -= dt;
    if (this.pouring > 0 && Math.abs(this.pos.x - this.dish.x) < 0.5) return this.backOff(dt);
    if (this.activity !== 'walk') this.enter('walk');
    if (this.moveTo(dt, { x: this.dish.x, z: this.dish.z - TO_BOWL }, RUN)) {
      this.munchIn = 0.5;
      this.enter('eat');
    }
  }

  /** Makes room for the bowl when the kitten happens to sit where it lands. */
  private backOff(dt: number): void {
    this.speed = damp(this.speed, this.pos.z > -0.12 ? 0.3 : 0, 10, dt);
    this.pos.z -= this.speed * dt;
    this.turn(dt, 0, 5);
  }

  protected relax(dt: number): void {
    if (this.activity === 'walk' && this.goal) {
      if (this.moveTo(dt, this.goal, this.pace(this.wild > 0.65))) {
        this.goal = null;
        this.enter(this.wild < 0.35 ? 'knead' : 'sit');
      }
      return;
    }
    if (this.activity === 'whirl') {
      const fade = Math.min(1, (WHIRL_SECONDS - this.time) * 2);
      this.speed = 0.5 * fade;
      this.heading += dt * 7 * fade;
      if (this.time < WHIRL_SECONDS) return;
      this.heading %= Math.PI * 2;
      return this.enter('sit');
    }
    if (!CALM.has(this.activity)) this.enter('sit');
    this.speed = damp(this.speed, 0, 10, dt);
    this.turn(dt, 0, 3);
    const alone = this.now - this.lastCare > SLEEPY_AFTER * (0.7 + this.wild);
    this.askIn -= dt;
    if (this.gift?.place === 'floor' && this.askIn < 0) {
      this.begin('fetch', this.gift);
      this.errand!.step = 1;
      return;
    }
    if (!alone && (this.prankIn -= dt) < 0 && this.prank()) return;
    if (this.time < this.plan || this.activity === 'sleep') return;
    if (alone) return this.enter(this.activity === 'loaf' ? 'sleep' : 'loaf');
    // A cat washes after a meal.
    if (this.activity === 'lick') return this.enter('wash');
    this.amuse();
  }

  /** Awake, with nothing to do. */
  protected amuse(): void {
    if (this.rng.next() < 0.24) return this.enter(this.rng.pick(this.wild > 0.65 ? (['whirl', 'whirl', 'wash'] as const) : (['wash', 'roll', 'whirl'] as const)));
    if (this.wild < 0.35) this.cuddleUp();
    else if (this.wild > 0.65) this.romp();
    else this.potter();
  }

  /** A kitten that does not know yet what it is like. */
  private potter(): void {
    const roll = this.rng.next();
    if (this.activity === 'sit' && roll < 0.4) return this.goTo(this.base + this.rng.range(-ROOM.x, ROOM.x), this.rng.range(ROOM.back, ROOM.front));
    this.enter(roll < 0.55 ? 'stretch' : roll < 0.75 ? 'loaf' : 'sit');
  }

  /** A cuddler stays as close to the player as it can, kneads and purrs. */
  private cuddleUp(): void {
    const close = this.here(CLOSE);
    if (Math.hypot(this.pos.x - close.x, this.pos.z - close.z) > 0.15) return this.goTo(close.x, close.z);
    this.bliss = Math.max(this.bliss, 0.55);
    this.enter(this.activity === 'knead' ? this.rng.pick(['loaf', 'sit'] as const) : 'knead');
  }

  /** A rascal hardly ever sits: it runs, jumps at nothing and gets into position for the next attack. */
  private romp(): void {
    const roll = this.rng.next();
    const x = this.base + this.rng.range(0.25, ROOM.x) * (this.pos.x > this.base ? -1 : 1);
    const z = this.rng.range(ROOM.back, ROOM.front);
    if (roll < 0.4) {
      this.heading = Math.atan2(x - this.pos.x, z - this.pos.z) * 0.6;
      return this.hop(this.clear({ x, z }), 0);
    }
    if (roll < 0.65) return this.begin('flee', null);
    if (roll < 0.9) return this.goTo(x, z);
    this.enter('stretch');
  }

  protected goTo(x: number, z: number): void {
    this.goal = this.clear({ x, z });
    this.enter('walk');
  }

  /** A rascal steals and topples, a cuddler brings things to the player. */
  protected prank(): boolean {
    this.prankIn = this.rng.range(13, 22) * (1.5 - this.wild * 0.8);
    const mug = this.base === 0 && this.things.find((t) => t.id === 'mug' && t.place === 'table');
    const loose = this.things.filter((t) => t.id !== 'mug' && t.place === 'floor' && Math.abs(t.x - this.base) < 1);
    if (mug && this.wild > 0.4 && (this.rng.next() < 0.5 || !loose.length)) this.begin('push', mug, true);
    else if (loose.length) this.begin('fetch', this.rng.pick(loose), this.wild > 0.4);
    else return false;
    return true;
  }

  protected enter(activity: Activity): void {
    this.activity = activity;
    this.time = this.slide.x = this.slide.z = 0;
    this.plan = activity === 'stretch' ? 1.8 : activity === 'lick' ? 2.6 : activity === 'wash' ? 4.8 : activity === 'roll' ? 6 : this.rng.range(3.5, 7) * (1.4 - this.wild);
  }

  protected care(): void {
    this.lastCare = this.now;
    if (this.activity === 'sleep') this.enter('sit');
  }
}
