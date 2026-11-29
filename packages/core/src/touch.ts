/**
 * One finger on one object as a state machine, with no renderer:
 *
 *   idle → pressed → held → released / cancelled
 *                 ↘ dragging ↗
 *
 * Every gesture ends with exactly one outcome (tap, hold, drag or cancel), so a game can tie at most one
 * change of state to it: a tap buys one item, a hold only plays with it, a cancelled gesture changes nothing.
 * Time comes from `tick(dt)` (the scene's clock), so pause and slow motion work and tests are deterministic.
 */

export type TouchState = 'idle' | 'pressed' | 'held' | 'dragging';
export type TouchOutcome = 'tap' | 'hold' | 'drag' | 'cancel';

export interface TouchOptions {
  /** Seconds of a still press before it counts as a hold (not a tap). */
  holdSeconds?: number;
  /** How far (units) the finger may wander and still tap or hold. */
  moveTolerance?: number;
  /** Moving past the tolerance drags the object; otherwise it cancels the gesture (the finger slid away). */
  draggable?: boolean;
}

export type TouchEvent =
  | { type: 'press'; x: number; y: number }
  | { type: 'hold' }
  | { type: 'dragStart'; x: number; y: number }
  | { type: 'drag'; x: number; y: number; dx: number; dy: number; vx: number; vy: number }
  | { type: 'end'; outcome: TouchOutcome; x: number; y: number; vx: number; vy: number };

/** Velocity is measured over this window (s). */
const VELOCITY_WINDOW = 0.1;

export class TouchTracker {
  state: TouchState = 'idle';
  /** Seconds since the press. */
  time = 0;
  readonly holdSeconds: number;
  readonly moveTolerance: number;
  readonly draggable: boolean;
  private start = { x: 0, y: 0 };
  private last = { x: 0, y: 0 };
  private samples: { x: number; y: number; t: number }[] = [];

  constructor(opts: TouchOptions = {}) {
    this.holdSeconds = opts.holdSeconds ?? 0.18;
    this.moveTolerance = opts.moveTolerance ?? 12;
    this.draggable = opts.draggable ?? false;
  }

  get active(): boolean {
    return this.state !== 'idle';
  }

  down(x: number, y: number): TouchEvent[] {
    if (this.active) return [];
    this.state = 'pressed';
    this.time = 0;
    this.start = { x, y };
    this.last = { x, y };
    this.samples = [{ x, y, t: 0 }];
    return [{ type: 'press', x, y }];
  }

  move(x: number, y: number): TouchEvent[] {
    if (!this.active) return [];
    const dx = x - this.last.x;
    const dy = y - this.last.y;
    this.last = { x, y };
    this.sample(x, y);
    if (this.state === 'dragging') {
      const v = this.velocity();
      return [{ type: 'drag', x, y, dx, dy, vx: v.x, vy: v.y }];
    }
    if (Math.hypot(x - this.start.x, y - this.start.y) <= this.moveTolerance) return [];
    if (!this.draggable) return this.finish('cancel');
    this.state = 'dragging';
    const v = this.velocity();
    return [
      { type: 'dragStart', x: this.start.x, y: this.start.y },
      { type: 'drag', x, y, dx: x - this.start.x, dy: y - this.start.y, vx: v.x, vy: v.y },
    ];
  }

  tick(dt: number): TouchEvent[] {
    if (!this.active) return [];
    this.time += dt;
    if (this.state === 'pressed' && this.time >= this.holdSeconds) {
      this.state = 'held';
      return [{ type: 'hold' }];
    }
    return [];
  }

  up(): TouchEvent[] {
    if (!this.active) return [];
    const outcome: TouchOutcome = this.state === 'dragging' ? 'drag' : this.state === 'held' ? 'hold' : 'tap';
    return this.finish(outcome);
  }

  /** The system took the touch away (another gesture, the app went to the background). */
  cancel(): TouchEvent[] {
    if (!this.active) return [];
    return this.finish('cancel');
  }

  private finish(outcome: TouchOutcome): TouchEvent[] {
    const v = this.velocity();
    this.state = 'idle';
    return [{ type: 'end', outcome, x: this.last.x, y: this.last.y, vx: v.x, vy: v.y }];
  }

  private sample(x: number, y: number): void {
    this.samples.push({ x, y, t: this.time });
    while (this.samples.length > 2 && this.time - this.samples[0]!.t > VELOCITY_WINDOW) this.samples.shift();
  }

  private velocity(): { x: number; y: number } {
    const first = this.samples[0];
    const last = this.samples[this.samples.length - 1];
    if (!first || !last || last.t - first.t < 1 / 120) return { x: 0, y: 0 };
    const dt = last.t - first.t;
    return { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt };
  }
}
