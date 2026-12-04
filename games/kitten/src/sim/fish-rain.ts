import type { Rng } from '@appslab/core';

export type Falling = 'fish' | 'gold' | 'cucumber';
export interface Drop { id: number; kind: Falling; x: number; y: number; speed: number }

export const ROUND = 40;
export const WIDTH = 0.62;
const TOP = 2.15;
/** Where the mouth can reach. */
const REACH = { x: 0.27, low: 0.22, high: 0.66 };
export const POINTS: Record<Falling, number> = { fish: 1, gold: 5, cucumber: -3 };

/** Fish fall from the ceiling, and now and then a cucumber, which every cat fears. Positions are relative to the room. */
export class FishRain {
  time = 0;
  score = 0;
  drops: Drop[] = [];
  private nextIn = 0.8;
  private made = 0;
  private readonly rng: Rng;

  constructor(rng: Rng) {
    this.rng = rng;
  }

  get left(): number {
    return Math.max(0, ROUND - this.time);
  }

  get over(): boolean {
    return this.left === 0 && this.drops.length === 0;
  }

  /** `x` is where the mouth is. Returns what it got. */
  update(dt: number, x: number): Drop[] {
    this.time += dt;
    this.nextIn -= dt;
    const pace = Math.min(1, this.time / ROUND);
    if (this.nextIn < 0 && this.left > 0) {
      this.nextIn = 0.95 - 0.45 * pace;
      this.drop(0.75 + 0.6 * pace);
    }
    const caught: Drop[] = [];
    this.drops = this.drops.filter((drop) => {
      drop.y -= drop.speed * dt;
      if (drop.y < REACH.high && drop.y > REACH.low && Math.abs(drop.x - x) < (drop.kind === 'cucumber' ? REACH.x * 0.6 : REACH.x)) {
        caught.push(drop);
        this.score = Math.max(0, this.score + POINTS[drop.kind]);
        return false;
      }
      return drop.y > 0;
    });
    return caught;
  }

  private drop(speed: number): void {
    const { rng } = this;
    const last = this.drops.at(-1)?.x ?? 0;
    const n = ++this.made;
    const kind: Falling = n % 14 === 10 ? 'gold' : n > 3 && rng.chance(0.2) ? 'cucumber' : 'fish';
    // Never further than it can run in time.
    const x = Math.min(WIDTH, Math.max(-WIDTH, last + rng.range(-0.85, 0.85)));
    this.drops.push({ id: n, kind, x, y: TOP, speed: speed * rng.range(0.9, 1.1) });
  }
}
