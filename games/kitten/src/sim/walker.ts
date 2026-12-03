import { angleDelta, clamp, damp } from '@appslab/core';

export interface Spot { x: number; z: number }

interface Jump extends Spot { fromX: number; fromY: number; fromZ: number; toY: number; height: number; duration: number }

/** A body that walks, turns and jumps. */
export class Walker {
  readonly pos = { x: 0, y: 0, z: 0 };
  /** 0 looks at the player, positive turns to the right side of the screen. */
  heading = 0;
  speed = 0;
  /** Height of what it stands on. */
  ground = 0;
  private jump: Jump = { x: 0, z: 0, fromX: 0, fromY: 0, fromZ: 0, toY: 0, height: 0, duration: 1 };

  /** Walks towards a spot. True when it is there. */
  protected moveTo(dt: number, spot: Spot, pace: number, near = 0.03): boolean {
    const dx = spot.x - this.pos.x;
    const dz = spot.z - this.pos.z;
    const gap = Math.hypot(dx, dz);
    if (gap < near) return true;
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
