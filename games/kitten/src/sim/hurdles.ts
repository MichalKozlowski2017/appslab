import { damp } from '@appslab/core';
import { ROOMS, roomX } from './home.ts';
import type { Resident } from './resident.ts';

/** The kitten runs along this line in front of the furniture. Distances in metres, speeds in metres per second. */
export const TRACK = 0.24;
/** It turns round this far from the middle of the flat. */
export const TURN = 7.4;
export const START = { x: 0.8, z: TRACK };
/** Two in every room, but none near the ends, where the kitten turns. */
export const BARS: readonly number[] = ROOMS.flatMap((room) => [roomX(room) - 0.9, roomX(room) + 0.9]).slice(1, -1);
/** Hurdles it may knock over before the run ends. */
export const SPARE = 3;
/** A jump, and how high the paws must be over a bar. */
export const JUMP = { length: 1.15, height: 0.46, clear: 0.14 } as const;
/** Seconds in which the kitten gets ready. */
const READY = 0.9;
/** A tap this long before the landing still counts for the next jump. */
const EARLY = 0.15;
/** Any earlier one trips it up for this long: hammering away does not help. */
const TANGLED = 0.3;
const STUMBLE = 0.7;

/** Faster with every hurdle, up to what a finger can still follow. */
export const pace = (score: number): number => Math.min(3.5, 1.75 + score * 0.045);

export type RaceEvent = 'over' | 'bump' | 'turn';

/** A run through the whole flat and back. The player only says when to jump. */
export class Race {
  score = 0;
  bumps = 0;
  way: 1 | -1 = -1;
  /** The hurdle it has just met. */
  bar = 0;
  private readonly mind: Resident;
  private x: number;
  private time = 0;
  private speed = 0;
  private asked = 0;
  private tangled = 0;
  private stumble = 0;
  private lands = 0;

  constructor(mind: Resident) {
    this.mind = mind;
    this.x = roomX('balcony') + START.x;
  }

  get over(): boolean {
    return this.bumps >= SPARE;
  }

  get started(): boolean {
    return this.time > 0;
  }

  jump(): void {
    if (this.mind.activity === 'leap' && this.lands > EARLY) this.tangled = this.lands + TANGLED;
    else this.asked = EARLY;
  }

  /** `standing`: whether a hurdle is there, or lies on the floor. */
  update(dt: number, standing: (bar: number) => boolean): RaceEvent | null {
    const { mind } = this;
    const flying = mind.activity === 'leap';
    if (!this.started && (flying || mind.occupied || mind.ground > 0 || Math.hypot(mind.pos.x - this.x, mind.pos.z - TRACK) > 0.15)) return null;
    this.time += dt;
    for (const clock of ['asked', 'tangled', 'stumble', 'lands'] as const) this[clock] -= dt;
    const want = this.time < READY || this.over ? 0 : pace(this.score) * (this.stumble > 0 ? 0.45 : 1);
    this.speed = damp(this.speed, want, 7, dt);
    const before = this.x;
    this.x = flying ? mind.pos.x : before + this.way * this.speed * dt;
    if (!flying) {
      mind.attend = { x: this.x, z: TRACK };
      // Between two jumps it must never stand still, or it would sit down.
      mind.jog = this.over ? 0 : this.way * Math.max(0.12, this.speed);
    } else mind.attend = { x: mind.pos.x, z: TRACK };
    if (this.over) return null;
    const ahead = BARS.some((x) => (x - this.x) * this.way > 0);
    if (this.asked > 0 && this.tangled <= 0 && !flying && this.time > READY && ahead) {
      this.asked = 0;
      this.lands = JUMP.length / Math.max(1.2, this.speed);
      mind.vault(this.way * JUMP.length, JUMP.height, this.lands);
    }
    const bar = BARS.findIndex((x) => (before < x && x <= this.x) || (this.x <= x && x < before));
    if (bar >= 0 && standing(bar)) {
      this.bar = bar;
      if (mind.pos.y > JUMP.clear) {
        this.score++;
        return 'over';
      }
      this.bumps++;
      this.stumble = STUMBLE;
      return 'bump';
    }
    if (flying || this.x * this.way < TURN) return null;
    this.way = this.way === 1 ? -1 : 1;
    return 'turn';
  }
}
