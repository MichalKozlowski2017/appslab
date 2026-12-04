import type { World } from './tools/tool.ts';

const COLORS = ['#ff5f86', '#ff86a3', '#ffa9bf'];
/** Seconds between two petals while it walks, and while it stays where it is. */
const WALKING = 0.07;
const RESTING = 0.55;

/** After a rose from the garden, petals fall behind the kitten for a day. */
export class Petals {
  private readonly world: World;
  private next = 0;
  private count = 0;

  constructor(world: World) {
    this.world = world;
  }

  update(dt: number): void {
    const { life, kitten, mind, puffs, hiding } = this.world;
    if (life.petals <= Date.now() || !kitten.group.visible || hiding || mind.asleep) return;
    this.next = Math.min(this.next, mind.speed > 0.1 ? WALKING : RESTING) - dt;
    if (this.next > 0) return;
    this.next = RESTING;
    puffs.spawn(kitten.headPoint(), { color: COLORS[this.count++ % COLORS.length]!, count: 1, size: 0.034, long: 0.35, speed: 0.2, up: 0.3, gravity: 0.5, spread: 0.16, lasts: 2.8 });
  }
}
