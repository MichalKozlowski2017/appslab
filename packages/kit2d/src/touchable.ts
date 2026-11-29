import type { Container, FederatedPointerEvent } from 'pixi.js';
import { Emitter, TouchTracker, type TouchEvent, type TouchOptions, type TouchOutcome } from '@funfactory/core';

export interface TouchableEvents {
  [key: string]: unknown;
  press: { x: number; y: number };
  hold: void;
  dragStart: { x: number; y: number };
  drag: { x: number; y: number; dx: number; dy: number; vx: number; vy: number };
  /** Exactly one per gesture: what the gesture turned out to be. */
  end: { outcome: TouchOutcome; x: number; y: number; vx: number; vy: number };
}

export interface TouchableOptions extends TouchOptions {
  /** Coordinates are reported in this container's space (default: the target's parent). */
  space?: Container;
}

/**
 * A touchable object: tap, hold (play without an effect), drag, or cancel, decided by `TouchTracker`.
 * Holds are timed by the scene clock, so call `update(dt)` every frame.
 */
export class Touchable extends Emitter<TouchableEvents> {
  readonly target: Container;
  readonly tracker: TouchTracker;
  private readonly space: Container | undefined;
  private pointer: number | null = null;

  constructor(target: Container, opts: TouchableOptions = {}) {
    super();
    this.target = target;
    this.tracker = new TouchTracker(opts);
    this.space = opts.space;
    target.eventMode = 'static';
    target.cursor = 'pointer';
    target.on('pointerdown', this.onDown);
    target.on('globalpointermove', this.onMove);
    target.on('pointerup', this.onUp);
    target.on('pointerupoutside', this.onUp);
    target.on('pointercancel', this.onCancel);
  }

  get active(): boolean {
    return this.tracker.active;
  }

  update(dt: number): void {
    this.dispatch(this.tracker.tick(dt));
  }

  /** Ends a running gesture as cancelled (e.g. a dialog opened over it). */
  cancel(): void {
    this.pointer = null;
    this.dispatch(this.tracker.cancel());
  }

  destroy(): void {
    this.target.off('pointerdown', this.onDown);
    this.target.off('globalpointermove', this.onMove);
    this.target.off('pointerup', this.onUp);
    this.target.off('pointerupoutside', this.onUp);
    this.target.off('pointercancel', this.onCancel);
    this.clear();
  }

  private local(e: FederatedPointerEvent): { x: number; y: number } {
    const space = this.space ?? this.target.parent ?? this.target;
    const p = space.toLocal(e.global);
    return { x: p.x, y: p.y };
  }

  private readonly onDown = (e: FederatedPointerEvent): void => {
    if (this.pointer !== null) return;
    this.pointer = e.pointerId;
    const p = this.local(e);
    this.dispatch(this.tracker.down(p.x, p.y));
  };

  private readonly onMove = (e: FederatedPointerEvent): void => {
    if (e.pointerId !== this.pointer) return;
    const p = this.local(e);
    this.dispatch(this.tracker.move(p.x, p.y));
  };

  private readonly onUp = (e: FederatedPointerEvent): void => {
    if (e.pointerId !== this.pointer) return;
    this.pointer = null;
    this.dispatch(this.tracker.up());
  };

  private readonly onCancel = (e: FederatedPointerEvent): void => {
    if (e.pointerId !== this.pointer) return;
    this.cancel();
  };

  private dispatch(events: TouchEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'end') this.pointer = null;
      switch (ev.type) {
        case 'press':
          this.emit('press', { x: ev.x, y: ev.y });
          break;
        case 'hold':
          this.emit('hold');
          break;
        case 'dragStart':
          this.emit('dragStart', { x: ev.x, y: ev.y });
          break;
        case 'drag':
          this.emit('drag', { x: ev.x, y: ev.y, dx: ev.dx, dy: ev.dy, vx: ev.vx, vy: ev.vy });
          break;
        case 'end':
          this.emit('end', { outcome: ev.outcome, x: ev.x, y: ev.y, vx: ev.vx, vy: ev.vy });
          break;
      }
    }
  }
}
