import type { Container } from 'pixi.js';
import { clamp, Spring } from '@funfactory/core';
import type { Material } from './material.ts';
import { restScale } from './juice.ts';
import { motion } from './motion.ts';

/**
 * Makes a picture react to touch by its material: it sinks while pressed, springs back on release, rocks
 * after a poke or a landing, leans and stretches while dragged.
 *
 * Put the target's anchor (or pivot) where it touches the ground, so a squish keeps it standing on the
 * table. Deform only the picture, never the object that takes the touches: the touch area stays still.
 * Call `update(dt)` every frame from the scene.
 */
export class Squishy {
  readonly target: Container;
  material: Material;
  private readonly sx: Spring;
  private readonly sy: Spring;
  private readonly rot: Spring;
  private pressure = 0;
  private holding = false;
  private stretch = { x: 0, y: 0 };
  private time = 0;
  private side = 1;

  constructor(target: Container, material: Material) {
    this.target = target;
    this.material = material;
    this.sx = new Spring(1, material.stiffness, material.damping);
    this.sy = new Spring(1, material.stiffness, material.damping);
    this.rot = new Spring(0, material.stiffness * 0.6, material.damping * 0.6);
    restScale(target);
  }

  /** The finger is down: start sinking. */
  press(): void {
    this.holding = true;
  }

  /** The finger is up: spring back (the bounce comes from the spring itself). */
  release(): void {
    if (!this.holding) return;
    this.holding = false;
    this.kickWobble(this.pressure * 0.6);
    this.pressure = 0;
  }

  /** A quick tap: a short squish and a rock, even before the press had time to sink. */
  poke(strength = 1): void {
    const m = this.material;
    const w = Math.sqrt(m.stiffness);
    this.sx.kick((m.press.x - 1) * w * 1.2 * strength);
    this.sy.kick((m.press.y - 1) * w * 1.2 * strength);
    this.kickWobble(strength);
  }

  /** Put down after a drag or a fall; `speed` about 0..1.5. */
  land(speed = 1): void {
    this.dragged(0, 0);
    this.poke(clamp(speed, 0.3, 1.5));
  }

  /** Movement while carried (units/s): lean against the motion and stretch a little along it. */
  dragged(vx: number, vy: number): void {
    const m = this.material;
    this.rot.target = -clamp(vx / 1000, -1.5, 1.5) * m.lean;
    const s = Math.min(1.5, Math.hypot(vx, vy) / 1000);
    this.stretch = { x: -m.stretch * s * 0.5, y: m.stretch * s };
  }

  get settled(): boolean {
    return !this.holding && this.sx.settled && this.sy.settled && this.rot.settled;
  }

  update(dt: number): void {
    const m = this.material;
    this.time += dt;
    if (this.holding) this.pressure = Math.min(1, this.pressure + dt / Math.max(0.01, m.sink));
    this.sx.target = 1 + (m.press.x - 1) * this.pressure + this.stretch.x;
    this.sy.target = 1 + (m.press.y - 1) * this.pressure + this.stretch.y;
    this.sx.update(dt);
    this.sy.update(dt);
    this.rot.update(dt);
    const base = restScale(this.target);
    if (motion.reduced) {
      // A still confirmation instead of movement.
      this.target.scale.set(base.x, base.y);
      this.target.rotation = 0;
      this.target.alpha = this.holding ? 0.7 : 1;
      return;
    }
    this.target.alpha = 1;
    const tremble = this.holding ? m.tremble * this.pressure * Math.sin(this.time * 55) : 0;
    this.target.scale.set(base.x * this.sx.value, base.y * this.sy.value);
    this.target.rotation = this.rot.value + tremble;
  }

  private kickWobble(strength: number): void {
    const m = this.material;
    if (m.wobble <= 0 || strength <= 0) return;
    // Alternate the side so repeated pokes rock back and forth.
    this.side = -this.side;
    this.rot.kick(this.side * m.wobble * Math.sqrt(m.stiffness * 0.6) * strength);
  }
}
