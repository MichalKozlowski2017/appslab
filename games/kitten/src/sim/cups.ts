import type { Rng } from '@appslab/core';

/** show: the mouse can be seen. mix: the cups change places. pick: the player chooses. reveal: all cups are up. */
export type Phase = 'show' | 'mix' | 'pick' | 'reveal';

export const CUPS = 3;
const GAP = 0.46;
const SHOW = 1.5;
const REVEAL = 1.5;

/** Three cups and a mouse under one of them. Every round has more and quicker swaps, and the second mistake ends the game. */
export class Cups {
  phase: Phase = 'show';
  /** Rounds won. */
  score = 0;
  mouse: number;
  picked: number | null = null;
  /** Mistakes left before the last one. */
  spare = 1;
  over = false;
  /** Seconds in this phase. */
  time = 0;
  /** Which place each cup has, from the left. */
  private readonly places = Array.from({ length: CUPS }, (_, i) => i);
  private pair: [number, number] = [0, 1];
  private swaps = 0;
  private step = 0;
  private readonly rng: Rng;

  constructor(rng: Rng) {
    this.rng = rng;
    this.mouse = rng.int(0, CUPS - 1);
  }

  private get swapTime(): number {
    return Math.max(0.24, 0.64 - this.score * 0.05);
  }

  update(dt: number): void {
    this.time += dt;
    if (this.phase === 'show' && this.time > SHOW) {
      this.enter('mix');
      this.swaps = Math.min(12, 3 + this.score);
      this.next();
    } else if (this.phase === 'mix') {
      this.step += dt / this.swapTime;
      if (this.step < 1) return;
      const [a, b] = this.pair;
      [this.places[a], this.places[b]] = [this.places[b]!, this.places[a]!];
      this.step = 0;
      if (--this.swaps > 0) this.next();
      else this.enter('pick');
    } else if (this.phase === 'reveal' && this.time > REVEAL) {
      if (this.picked !== this.mouse && this.spare-- <= 0) {
        this.over = true;
        return;
      }
      this.enter('mix');
      this.picked = null;
      this.swaps = Math.min(12, 3 + this.score);
      this.next();
    }
  }

  /** True when the mouse was there. */
  pick(cup: number): boolean {
    if (this.phase !== 'pick') return false;
    this.picked = cup;
    this.enter('reveal');
    if (cup !== this.mouse) return false;
    this.score++;
    return true;
  }

  /** Where a cup is, relative to the middle one, and how high it is held, 0..1. */
  at(cup: number): { x: number; z: number; up: number } {
    const home = (place: number) => (place - (CUPS - 1) / 2) * GAP;
    const x = home(this.places[cup]!);
    const which = this.phase === 'mix' ? this.pair.indexOf(cup) : -1;
    if (which < 0) return { x, z: 0, up: this.lift(cup) };
    const to = home(this.places[this.pair[1 - which]!]!);
    const t = this.step * this.step * (3 - 2 * this.step);
    // They pass each other, one in front and one behind.
    return { x: x + (to - x) * t, z: Math.sin(t * Math.PI) * (which ? 0.17 : -0.17), up: 0 };
  }

  private lift(cup: number): number {
    const span = this.phase === 'show' ? SHOW : this.phase === 'reveal' ? REVEAL : 0;
    if (!span) return 0;
    // The one that was chosen goes first, then the one with the mouse.
    const late = this.phase === 'reveal' && cup !== this.picked ? (cup === this.mouse ? 0.4 : 9) : 0;
    if (this.phase === 'show' && cup !== this.mouse) return 0;
    const t = this.time - late;
    return Math.max(0, Math.min(1, t * 5, (span - this.time) * 5));
  }

  private next(): void {
    const a = this.rng.int(0, CUPS - 1);
    this.pair = [a, (a + this.rng.int(1, CUPS - 1)) % CUPS];
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.time = 0;
  }
}
