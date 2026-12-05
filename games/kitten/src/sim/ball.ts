import { clamp } from '@appslab/core';

type Triple = readonly [number, number, number];

/** A box that the ball bounces off. */
export interface Block<Id = string> { id: Id; low: Triple; high: Triple; /** What is left of its speed, above 1 for a trampoline. */ bounce?: number }
/** Something the ball ran into, and how fast. */
export interface Hit<Id> { what: Id | 'wall' | 'side' | 'glass' | 'floor'; speed: number }

const GRAVITY = 6.5;
const BOUNCE = 0.74;
/** Closer to the player less of the room can be seen. */
const NARROW = 0.17;
/** The floor slopes a little, so that the ball does not stay between the furniture. */
const SLOPE = 1.4;
const STEP = 1 / 180;
export const TOP_SPEED = 7.5;

/** A rubber ball in a room with furniture. The player looks in through the glass. */
export class RubberBall<Id = string> {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  readonly r: number;
  private readonly blocks: readonly Block<Id>[];
  private readonly room: { low: Triple; high: Triple };

  constructor(r: number, room: { low: Triple; high: Triple }, blocks: readonly Block<Id>[]) {
    this.r = r;
    this.room = room;
    this.blocks = blocks;
  }

  private get middle(): number {
    return (this.room.low[0] + this.room.high[0]) / 2;
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vy, this.vz);
  }

  throw(vx: number, vy: number, vz: number): void {
    const k = Math.min(1, TOP_SPEED / (Math.hypot(vx, vy, vz) || 1));
    Object.assign(this, { vx: vx * k, vy: vy * k, vz: vz * k });
  }

  update(dt: number): Hit<Id>[] {
    const hits: Hit<Id>[] = [];
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= STEP) this.step(Math.min(left, STEP), hits);
    return hits;
  }

  private step(h: number, hits: Hit<Id>[]): void {
    const { r, room: { low, high } } = this;
    this.vy -= GRAVITY * h;
    this.x += this.vx * h;
    this.y += this.vy * h;
    this.z += this.vz * h;
    const hit = (what: Hit<Id>['what'], speed: number) => {
      if (speed > 0.6) hits.push({ what, speed });
    };
    const side = (this.z - low[2]) * NARROW + r;
    if (this.x < low[0] + side || this.x > high[0] - side) {
      hit('side', Math.abs(this.vx));
      this.vx = Math.abs(this.vx) * BOUNCE * (this.x < low[0] + side ? 1 : -1);
      this.x = clamp(this.x, low[0] + side, high[0] - side);
    }
    if (this.z < low[2] + r) {
      hit('wall', -this.vz);
      this.vz = Math.abs(this.vz) * BOUNCE;
      this.z = low[2] + r;
    } else if (this.z > high[2] - r) {
      hit('glass', this.vz);
      this.vz = -Math.abs(this.vz) * 0.6;
      this.z = high[2] - r;
    }
    if (this.y > high[1] - r) {
      hit('wall', this.vy);
      this.vy = -Math.abs(this.vy) * BOUNCE;
      this.y = high[1] - r;
    }
    for (const block of this.blocks) this.meet(block, hit);
    if (this.y >= low[1] + r) return;
    this.y = low[1] + r;
    hit('floor', -this.vy);
    this.vy = this.vy < -0.6 ? -this.vy * BOUNCE : 0;
    const keep = Math.exp(-h * 1.1);
    this.vx *= keep;
    this.vz *= keep;
    if (this.z < -0.35) this.vz += SLOPE * h;
    if (Math.abs(this.x - this.middle) > 0.75) this.vx -= Math.sign(this.x - this.middle) * SLOPE * h;
  }

  private meet({ id, low, high, bounce = BOUNCE }: Block<Id>, hit: (what: Id, speed: number) => void): void {
    const at: Triple = [this.x, this.y, this.z];
    const near = at.map((v, i) => clamp(v, low[i]!, high[i]!));
    let way = at.map((v, i) => v - near[i]!);
    let gap = Math.hypot(...way);
    if (gap >= this.r) return;
    if (gap < 1e-6) {
      // Right inside: out the shortest way, but never into the wall.
      const out = [at[0] - low[0], high[0] - at[0], high[1] - at[1], high[2] - at[2]];
      const least = out.indexOf(Math.min(...out));
      way = [[-1, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]][least]!;
      gap = -out[least]!;
    } else way = way.map((v) => v / gap);
    const [nx, ny, nz] = way as [number, number, number];
    const deep = this.r - gap;
    this.x += nx * deep;
    this.y += ny * deep;
    this.z += nz * deep;
    const into = -(this.vx * nx + this.vy * ny + this.vz * nz);
    if (into <= 0) return;
    hit(id, into);
    // It never comes to rest up there.
    const push = into * (1 + (into > 0.6 ? bounce : 0));
    this.vx += nx * push;
    this.vy += ny * push;
    this.vz += nz * push + (ny > 0.7 ? 0.35 : 0);
    if (ny > 0.7 && Math.abs(this.x - this.middle) > 0.6) this.vx -= Math.sign(this.x - this.middle) * 0.25;
  }
}
