import { angleDelta, clamp, damp } from '@appslab/core';

export interface Spot { x: number; z: number }

/** Something on the floor that it keeps off. */
export interface Patch extends Spot { r: number }

/** Further back than this stands the furniture. */
const AISLE = -0.66;

interface Jump extends Spot { fromX: number; fromY: number; fromZ: number; toY: number; height: number; duration: number }

/** A body that walks, turns and jumps. */
export class Walker {
  readonly pos = { x: 0, y: 0, z: 0 };
  /** 0 looks at the player, positive turns to the right side of the screen. */
  heading = 0;
  speed = 0;
  /** Height of what it stands on. */
  ground = 0;
  /** Turned head over heels, in radians. */
  roll = 0;
  /** It walks around these, unless it wants to get right there. */
  shun: readonly Patch[] = [];
  private jump: Jump = { x: 0, z: 0, fromX: 0, fromY: 0, fromZ: 0, toY: 0, height: 0, duration: 1 };

  /** Between pieces of furniture it goes straight in and straight out. */
  private way(to: Spot): Spot {
    const from = this.pos;
    if (Math.min(from.z, to.z) > AISLE || Math.abs(to.x - from.x) < 0.12) return to;
    return { x: from.z < AISLE ? from.x : to.x, z: AISLE + 0.1 };
  }

  /** The next point on the way, past what lies in between. */
  private around(to: Spot): Spot {
    const from = this.pos;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const far = dx * dx + dz * dz;
    for (const { x, z, r } of far > 0.01 ? this.shun : []) {
      const t = clamp(((x - from.x) * dx + (z - from.z) * dz) / far, 0, 1);
      const near = { x: from.x + dx * t - x, z: from.z + dz * t - z };
      const off = Math.hypot(near.x, near.z);
      if (off >= r || Math.hypot(from.x - x, from.z - z) < r * 0.7 || Math.hypot(to.x - x, to.z - z) < r) continue;
      // Right through the middle, it goes behind it.
      const out = off > 0.03 ? { x: near.x / off, z: near.z / off } : { x: 0, z: -1 };
      return { x: x + out.x * (r + 0.08), z: z + out.z * (r + 0.08) };
    }
    return to;
  }

  /** Walks towards a spot. True when it is there. */
  protected moveTo(dt: number, spot: Spot, pace: number, near = 0.03): boolean {
    if (Math.hypot(spot.x - this.pos.x, spot.z - this.pos.z) < near) return true;
    const next = this.around(this.way(spot));
    const dx = next.x - this.pos.x;
    const dz = next.z - this.pos.z;
    const gap = Math.max(0.001, Math.hypot(dx, dz));
    // On the way to another room it runs.
    if (gap > 1.3) pace = Math.max(pace, 2.4);
    const off = this.turn(dt, Math.atan2(dx, dz), 8);
    this.speed = damp(this.speed, Math.min(pace, gap * 5 + 0.08) * clamp(1.2 - off, 0.1, 1), 9, dt);
    const step = Math.min(gap, this.speed * dt);
    this.pos.x += (dx / gap) * step;
    this.pos.z += (dz / gap) * step;
    return false;
  }

  /** Turns towards an angle and returns how far off it still is. */
  protected turn(dt: number, angle: number, rate: number): number {
    const off = angleDelta(this.heading, angle);
    // Kept within half a turn, so "facing the player" always means a heading near zero.
    this.heading = angleDelta(0, this.heading + off * (1 - Math.exp(-rate * dt)));
    return Math.abs(off);
  }

  protected takeOff(x: number, z: number, toY: number, height: number, duration: number): void {
    this.jump = { x, z, toY, height, duration, fromX: this.pos.x, fromY: this.pos.y, fromZ: this.pos.z };
    this.ground = 0;
  }

  /** Moves along the jump. Returns its progress, 1 = landed. */
  protected glide(time: number): number {
    const { x, z, fromX, fromY, fromZ, toY, height, duration } = this.jump;
    const t = clamp(time / duration, 0, 1);
    this.pos.x = fromX + (x - fromX) * t;
    this.pos.z = fromZ + (z - fromZ) * t;
    this.pos.y = fromY + (toY - fromY) * t + height * 4 * t * (1 - t);
    if (t === 1) this.ground = toY;
    return t;
  }
}
