import { clamp, type Rng } from '@appslab/core';
import { type RoomId, roomAt, roomX, type Station, STATIONS, stationOf, type StationId } from './home.ts';
import type { Mood } from './life.ts';
import type { Spot } from './walker.ts';
import { Acrobat } from './acrobat.ts';
import { type Errand, type Mind, type MindEvent, ROOM, RUN, WALK } from './mind.ts';
import type { Thing } from './things.ts';

const DASH = 2.2;

/** On the way to a station, then on it. */
interface Trip {
  station: Station;
  /** Furniture it climbs over, the goal last. */
  route: Station[];
  act: number;
  /** Seconds on the station. */
  used: number;
  /** Seconds it wants to stay. */
  stay: number;
  stuck: boolean;
  /** Already on the furniture of this route, not on something it used before. */
  up: boolean;
}

export type TrickId = 'paw' | 'spin' | 'jump';

const SULK_SPOT = { x: -0.5, z: -0.42 };
const BEG_SPOT = { x: 0, z: 0.36 };
const ASK_EVERY = 7;
/** A fat kitten does not jump higher than this. */
const HEAVY_REACH = 0.6;

/** The kitten at home: it climbs the furniture, has moods, needs the toilet and learns tricks. */
export class Resident extends Acrobat {
  mood: Mood = 'content';
  /** Too fat for high places. */
  heavy = false;
  /** Things it must not use, because they are missing, dirty or occupied. */
  closed: ReadonlySet<StationId> = new Set();
  /** The trick it shows, and how far it is, 0..1. */
  trick: TrickId | null = null;
  /** What it has just finished with. Null when the player ended it. */
  done: StationId | null = null;
  /** The player works on it, so it waits here. */
  attend: Spot | null = null;
  /** It runs to that place and keeps its face to the player. */
  dashing = false;
  /** It runs this fast, in metres per second, to the left when below 0, and gets no further than `attend`. Null: it walks by itself. */
  jog: number | null = null;
  private trip: Trip | null = null;
  private asked = 0;
  private askAgain = 0;
  private fidget = 4;

  constructor(rng: Rng, emit: (event: MindEvent) => void = () => {}) {
    super(rng, emit);
  }

  override get showing(): TrickId | null {
    return this.trick;
  }

  get station(): StationId | null {
    return this.trip && this.errand?.kind === 'use' && this.ready ? this.trip.station.id : null;
  }

  /** On the station, not on the way to it. */
  private get ready(): boolean {
    return this.trip !== null && this.trip.route.length === 0;
  }

  /** Has something to do, or was sent somewhere. */
  get occupied(): boolean {
    return this.errand !== null;
  }

  get stuck(): boolean {
    return this.ready && this.trip!.stuck;
  }

  get room(): RoomId {
    return roomAt(this.pos.x);
  }

  /** The player looks at another room: the kitten comes along, unless it is busy or does not feel like it. */
  follow(room: RoomId): void {
    this.base = roomX(room);
    this.goal = null;
    if (this.errand?.kind === 'use' && !this.asleep) this.leave();
    // No audience, no prank.
    if (this.errand?.kind === 'push' && this.activity !== 'leap') {
      this.errand = null;
      if (this.ground > 0) return this.hop(this.foot, 0);
    }
    if (this.mood === 'offended' || this.asleep || this.errand || this.food > 0 || this.activity === 'leap') return;
    this.goTo(this.base + (this.pos.x > this.base ? 0.35 : -0.35), 0.1);
  }

  /** Running to the player from afar, it skips the way nobody sees: more than `unseen` from `view`, the middle of the picture. */
  hurry(view: number, unseen: number): void {
    const off = this.pos.x - view;
    const side = Math.sign(off);
    if (Math.abs(off) <= unseen || this.ground > 0 || this.activity !== 'walk' || Math.abs(this.base - view) > 1) return;
    // Not past the place it wants to get to.
    const next = this.trip?.route[0];
    const goal = next ? roomX(next.room) + next.foot.x : (this.goal?.x ?? view);
    const to = view + side * Math.max(unseen, (goal - view) * side);
    if ((to - this.pos.x) * side < 0) this.pos.x = to;
  }

  /** Goes and uses something. */
  goUse(id: StationId, stay?: number): void {
    const station = stationOf(id);
    if (this.trip?.station.id === id && this.errand?.kind === 'use') {
      if (stay) this.trip.stay = stay;
      return;
    }
    this.drop();
    const route = [station];
    for (let s = station; s.via; ) {
      s = stationOf(s.via);
      route.unshift(s);
    }
    this.trip = { station, route, act: 0, used: 0, stay: stay ?? station.seconds * (1.3 - this.wild * 0.5), stuck: false, up: false };
    this.goal = null;
    this.begin('use', null);
  }

  /** Forgets what it has been up to: there is something better to do. */
  quit(): void {
    const { errand } = this;
    // Today's gift waits for an answer. Anything else it only shows around.
    if (errand?.kind === 'offer' && this.mouth !== this.gift) this.drop();
    if (errand?.kind === 'fetch' || errand?.kind === 'flee' || (errand?.kind === 'push' && this.ground === 0)) this.drop();
  }

  /** Stays out of the way while the player is busy on the floor. On the furniture it already is. */
  stepAside(spot: Spot): void {
    const close = this.shun.some((p) => Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < p.r + 0.35);
    if (this.asleep && (this.ground > 0 || !close)) return;
    this.quit();
    // On the furniture it may stay.
    if (this.ground === 0 && this.trip?.station.why !== 'toilet') this.leave();
    this.goal = null;
    this.attend = spot;
  }

  /** Up to something on the furniture, right now. */
  get wrecking(): boolean {
    return this.ready && this.errand?.kind === 'use' && this.trip!.station.why === 'naughty';
  }

  /** The player ends it: lifts it out of the tub, pulls it out of the box. */
  leave(): void {
    if (!this.trip) return;
    if (this.trip.route.length && this.ground === 0) this.errand = this.trip = null;
    else this.trip.used = Infinity;
  }

  override arrive(thing: Thing): void {
    this.unhand();
    super.arrive(thing);
  }

  /** Hidden: stays exactly there until `reveal`. */
  hide(x: number, y: number, z: number): void {
    this.unhand();
    this.errand = this.trip = this.goal = null;
    Object.assign(this.pos, { x, y, z });
    Object.assign(this, { ground: y, heading: 0, speed: 0 });
    if (this.activity !== 'loaf') this.enter('loaf');
  }

  /** Jumps out onto the floor. */
  reveal(x: number, z: number): void {
    this.unhand();
    this.errand = this.trip = this.goal = null;
    this.hop({ x, z }, 0);
  }

  /** Lifted by the player's hand, hanging below it. */
  carry(x: number, y: number, z: number): void {
    this.unhand();
    if (this.activity !== 'dangle') {
      this.drop();
      this.errand = this.trip = this.goal = null;
      this.care();
      this.enter('dangle');
    }
    Object.assign(this.pos, { x, y, z });
    this.heading = 0;
    this.speed = this.ground = 0;
  }

  /** Let go: lands on the floor, or on what was under the hand. */
  put(id: StationId | null): void {
    if (this.activity !== 'dangle') return;
    const station = id && stationOf(id);
    if (!station || (this.heavy && station.y > 1)) return this.hop({ x: this.inside(this.pos.x, 0.3), z: 0.05 }, 0);
    this.trip = { station, route: [], act: 0, used: 0, stay: station.seconds, stuck: false, up: true };
    this.begin('use', null);
    this.foot = { x: roomX(station.room) + station.foot.x, z: station.foot.z };
    this.hop({ x: roomX(station.room) + station.x, z: station.z }, station.y);
  }

  /** Shows a trick for a treat. False when it does not feel like it. */
  perform(trick: TrickId): boolean {
    if (this.busy || this.mood === 'sick' || this.mood === 'offended' || this.mood === 'sleepy') return false;
    this.care();
    this.goal = null;
    if (trick === 'jump') {
      this.hop({ x: this.pos.x, z: this.pos.z }, 0);
      return true;
    }
    this.trick = trick;
    this.enter('trick');
    return true;
  }

  /** On the run, over a hurdle. */
  vault(ahead: number, height: number, seconds: number): void {
    this.pounce = false;
    this.takeOff(this.pos.x + ahead, this.pos.z, 0, height, seconds);
    this.enter('leap');
  }

  /** Cat mint: it loses its head for a moment. */
  revel(): void {
    if (this.busy || this.asleep) return;
    this.care();
    this.goal = null;
    this.enter('whirl');
  }

  protected override use(dt: number, errand: Errand): void {
    const { trip } = this;
    if (!trip) {
      this.errand = null;
      return;
    }
    const next = trip.route[0];
    if (next) return this.climb(dt, trip, next);
    this.speed = 0;
    trip.used += dt;
    const { station } = trip;
    const acts = station.acts;
    const over = trip.used === Infinity;
    const step = Math.floor(Math.min(0.999, trip.used / trip.stay) * acts.length);
    if (!over) this.rest(dt, acts[step]!, station.heading);
    if (errand.step === 0) {
      errand.step = 1;
      this.emit('use');
      if (station.tight && this.heavy) {
        trip.stuck = true;
        trip.stay = Infinity;
        this.emit('stuck');
      }
    }
    if (!over && trip.used < trip.stay) return;
    this.trip = null;
    this.errand = null;
    this.done = over ? null : station.id;
    this.emit('left');
    const foot = { x: roomX(station.room) + station.foot.x, z: station.foot.z };
    if (station.y > 0.01) this.hop(foot, 0);
    else this.enter('sit');
  }

  private climb(dt: number, trip: Trip, next: Station): void {
    const x = roomX(next.room);
    // First down from what it slept on.
    if (this.ground > 0 && !trip.up) return this.hop(this.foot, 0);
    if (this.ground === 0) {
      const foot = { x: x + next.foot.x, z: next.foot.z };
      const far = Math.abs(foot.x - this.pos.x) > 1.2;
      if (!this.moveTo(dt, foot, far ? RUN : this.pace(false), 0.05)) return this.trot();
    }
    if (next.y < 0.01) {
      trip.route.shift();
      return;
    }
    const seat = { x: x + next.x, z: next.z };
    const off = this.turn(dt, Math.atan2(seat.x - this.pos.x, seat.z - this.pos.z), 10);
    if (off > 0.4) return this.rest(dt, 'wiggle', Math.atan2(seat.x - this.pos.x, seat.z - this.pos.z));
    this.foot = { x: x + next.foot.x, z: next.foot.z };
    if (this.heavy && next.y - this.ground > HEAVY_REACH) {
      // Too heavy: a brave jump that ends where it began.
      this.takeOff(this.pos.x, this.pos.z, this.ground, 0.3, 0.5);
      this.enter('leap');
      this.emit('refuse');
      this.trip = null;
      this.errand = null;
      return;
    }
    trip.route.shift();
    trip.up = true;
    this.hop(seat, next.y);
  }

  override update(...args: Parameters<Mind['update']>): void {
    const [dt, senses] = args;
    this.askAgain -= dt;
    if (this.airborne(dt)) return;
    if (this.activity === 'dangle') {
      this.time += dt;
      return;
    }
    if (this.activity === 'trick') {
      this.time += dt;
      this.speed = 0;
      if (this.trick === 'spin') this.heading = Math.sin(clamp(this.time / 1.1, 0, 1) * Math.PI * 0.5) * Math.PI * 2;
      if (this.time > 1.9) {
        this.heading = 0;
        this.trick = null;
        this.enter('sit');
      }
      return;
    }
    // The toy is in another room: it comes running first.
    if (senses.toy && !senses.touch && this.ground === 0 && this.activity !== 'leap' && Math.abs(this.pos.x - this.base) > ROOM.x + 0.3) {
      this.drop();
      this.time += dt;
      this.moveTo(dt, { x: this.base, z: 0 }, RUN * 1.5);
      return this.trot();
    }
    // Caught on the sofa with the claws out.
    if (senses.touch && this.ready && this.errand?.kind === 'use' && this.trip!.station.why === 'naughty') {
      this.trip = null;
      this.errand = null;
      this.emit('stopped');
    }
    super.update(...args);
  }

  protected override get front(): Spot {
    return this.attend ?? super.front;
  }

  protected override relax(dt: number): void {
    if (this.attend && this.dashing) return this.dash(dt, this.attend);
    if (this.attend && this.jog !== null) return this.gallop(dt, this.attend, this.jog);
    if (this.attend) {
      if (!this.moveTo(dt, this.attend, RUN, 0.06)) return this.trot();
      return this.rest(dt, 'sit', 0);
    }
    // Back to the player first.
    if (Math.abs(this.pos.x - this.base) > 0.95 && !this.goal) this.goTo(this.base + Math.sign(this.pos.x - this.base) * 0.35, 0.1);
    if (this.activity === 'walk' && this.goal) return super.relax(dt);
    switch (this.mood) {
      case 'offended':
        return this.stay(dt, SULK_SPOT, 'sulk', Math.PI * 0.86);
      case 'lonely':
        return this.stay(dt, SULK_SPOT, 'mope', 0.5);
      case 'sick':
        return this.ail(dt);
      case 'hungry':
        return this.ask(dt);
      case 'sleepy':
        // Too fat for the washer or the sofa: the floor is soft enough.
        if (this.heavy) return this.rest(dt, this.time > 2 || this.asleep ? 'sleep' : 'loaf', 0.3);
        return this.goUse(this.base === roomX('bedroom') ? 'cat-bed' : this.base === 0 ? 'sofa' : this.base === roomX('bath') ? 'washer-top' : this.base === roomX('balcony') && !this.closed.has('hammock') ? 'hammock' : 'cat-bed', 40);
      default:
        return super.relax(dt);
    }
  }

  private dash(dt: number, to: Spot): void {
    const gap = to.x - this.pos.x;
    this.speed = Math.min(DASH, Math.abs(gap) * 9);
    this.pos.x += Math.sign(gap) * Math.min(Math.abs(gap), this.speed * dt);
    this.pos.z += (to.z - this.pos.z) * Math.min(1, dt * 6);
    this.turn(dt, clamp(gap * 4, -1, 1), 10);
    this.trot();
  }

  /** Seen from the side. */
  private gallop(dt: number, at: Spot, speed: number): void {
    this.pos.x = at.x;
    this.pos.z = at.z;
    this.turn(dt, Math.sign(speed || 1) * Math.PI * 0.42, 8);
    if (Math.abs(speed) < 0.08) return this.rest(dt, 'sit', Math.PI * 0.3);
    this.speed = Math.abs(speed);
    this.trot();
  }

  /** Ill: lies low, and now and then shows what is wrong. */
  private ail(dt: number): void {
    this.fidget -= dt;
    if (this.activity === 'itch' && this.time < 2.4) return this.rest(dt, 'itch', 0.2);
    if (this.fidget < 0) {
      this.fidget = this.rng.range(5, 9);
      this.emit('sneeze');
      return this.enter('itch');
    }
    this.rest(dt, 'loaf', 0);
  }

  /** Hungry: sits down as near as it can and complains. */
  private ask(dt: number): void {
    const spot = this.here(BEG_SPOT);
    if (!this.moveTo(dt, spot, WALK * 1.5, 0.08)) return this.trot();
    this.rest(dt, this.askAgain > ASK_EVERY - 2.2 ? 'beg' : 'sit', 0);
    if (this.askAgain > 0) return;
    this.askAgain = ASK_EVERY;
    this.emit('ask');
    // Nobody listens, so it helps itself.
    if (++this.asked % 4 === 0 && this.base === roomX('kitchen') && !this.closed.has('bag')) this.goUse('bag');
  }

  private stay(dt: number, spot: { x: number; z: number }, activity: 'sulk' | 'mope', angle: number): void {
    if (!this.moveTo(dt, this.here(spot), WALK, 0.08)) return this.trot();
    this.rest(dt, activity, angle);
  }

  protected override amuse(): void {
    if (this.rng.next() < 0.5 && this.explore()) return;
    super.amuse();
  }

  /** Picks something in this room to use. */
  private explore(): boolean {
    const naughty = this.mood === 'bored' || this.wild > 0.7;
    const open = STATIONS.filter((s) => roomX(s.room) === this.base && !this.closed.has(s.id)
      && (s.why === 'fun' || s.why === 'nap' || s.why === 'drink' || (naughty && s.why === 'naughty')));
    if (!open.length) return false;
    this.goUse(this.rng.pick(open).id);
    return true;
  }

  /** Keeps clear of the walls when it is called across the flat. */
  override call(spot: { x: number; z: number }): void {
    if (this.mood === 'offended') return this.emit('refuse');
    super.call({ x: clamp(spot.x, this.base - ROOM.x, this.base + ROOM.x), z: spot.z });
  }
}
