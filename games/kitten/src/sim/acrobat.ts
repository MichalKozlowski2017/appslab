import { clamp } from '@appslab/core';
import { type Activity, Mind, ROOM } from './mind.ts';

/** From the paws to the middle of the body, around which it turns in the air. */
export const MIDDLE = 0.36;

/** One leap of a wild game. Positions are those of the paws. */
export interface Leg {
  x: number;
  y: number;
  z: number;
  /** How far above the straight line it flies, and how long. */
  height: number;
  seconds: number;
  /** Somersaults on the way, backwards when below 0. */
  turns?: number;
  heading?: number;
  then?(): void;
}

/** How it is held, see `hang`. */
export interface Hold { x: number; y: number; z: number; heading?: number; roll?: number }

/** A body that games throw about: it flies from one thing to the next, and hangs. */
export class Acrobat extends Mind {
  private legs: Leg[] = [];
  private readonly from = { x: 0, y: 0, z: 0, heading: 0 };
  private held = false;

  /** In the air between two things. */
  get flying(): boolean {
    return this.legs.length > 0;
  }

  /** In the hands of a game, which has to `release` it. */
  get hung(): boolean {
    return this.held;
  }

  override get busy(): boolean {
    return this.flying || this.held || super.busy;
  }

  /** One leap after another. The last one has to end on the floor, or somewhere where `then` makes it hang. */
  stunt(...legs: Leg[]): void {
    this.drop();
    this.unhand();
    this.goal = null;
    this.legs = legs;
    this.launch();
  }

  /** Stays exactly there, in this pose, until it is released. */
  hang(activity: Activity, { x, y, z, heading = 0, roll = 0 }: Hold): void {
    if (!this.held) {
      this.drop();
      this.unhand();
      this.held = true;
    }
    if (this.activity !== activity) this.enter(activity);
    Object.assign(this.pos, { x, y, z });
    Object.assign(this, { heading, roll, speed: 0, ground: 0 });
  }

  /** Lets go, also in mid air: down to the floor, in sight. Whatever was to happen at the end of the leap does not. */
  release(turns = 0): void {
    const [leg] = this.legs;
    const landing = this.legs.length === 1 && leg!.y === 0 && !leg!.then;
    if (this.held || (leg && !landing)) this.stunt(this.down(turns));
  }

  /** A leap from where it is to the floor. */
  down(turns = 0, x = this.pos.x, from = this.pos.y): Leg {
    return { x: this.inside(x), y: 0, z: clamp(this.pos.z, ROOM.back + 0.25, ROOM.front), height: 0.16, seconds: 0.42 + Math.max(0, from) * 0.16, turns, heading: 0 };
  }

  /** Everything is forgotten, for whoever puts it somewhere else. */
  protected unhand(): void {
    this.legs = [];
    this.held = this.holding = false;
    this.roll = 0;
  }

  /** True while somebody else moves the body. */
  protected airborne(dt: number): boolean {
    if (this.held) {
      this.now += dt;
      this.time += dt;
      this.care();
      return true;
    }
    const [leg] = this.legs;
    if (!leg) return false;
    this.now += dt;
    this.time += dt;
    this.care();
    const { from } = this;
    const t = clamp(this.time / leg.seconds, 0, 1);
    this.roll = -Math.PI * 2 * (leg.turns ?? 0) * t;
    this.heading = from.heading + ((leg.heading ?? from.heading) - from.heading) * t;
    this.pos.x = from.x + (leg.x - from.x) * t + Math.sin(this.roll) * MIDDLE;
    this.pos.y = from.y + (leg.y - from.y) * t + leg.height * 4 * t * (1 - t) + (1 - Math.cos(this.roll)) * MIDDLE;
    this.pos.z = from.z + (leg.z - from.z) * t;
    if (t < 1) return true;
    this.roll = 0;
    this.legs.shift();
    this.ground = leg.y;
    const { legs } = this;
    if (leg.then) leg.then();
    else this.emit('stunt');
    // It was caught, or sent somewhere else.
    if (this.held || this.legs !== legs) return true;
    if (legs.length) this.launch();
    else {
      this.unhand();
      this.ground = this.pos.y = 0;
      this.enter('sit');
    }
    return true;
  }

  private launch(): void {
    Object.assign(this.from, this.pos, { heading: this.heading });
    this.ground = 0;
    this.enter('leap');
    this.emit('leap');
  }
}
