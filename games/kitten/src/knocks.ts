import { Spring } from '@appslab/core';
import type { Object3D } from 'three';

interface Knock { spring: Spring; x: number; y: number; /** Seconds it still hangs crooked. */ askew: number; hang: number }

/** Furniture reacts when something runs into it, and comes to rest by itself. */
export class Knocks {
  private readonly items = new Map<Object3D, Knock>();

  /** `push` is how hard, to the left when below 0. `hang`: how far above its origin it is fixed, for what swings. */
  hit(model: Object3D, push: number, hang = 0): void {
    let item = this.items.get(model);
    if (!item) {
      const { x, y } = model.position;
      this.items.set(model, (item = { spring: hang ? new Spring(0, 15, 0.9) : new Spring(0, 900, 7), x, y, askew: 0, hang }));
    }
    item.spring.kick(hang ? push * 1.6 : push * 2);
  }

  /** It stays crooked for a moment. */
  tilt(model: Object3D, angle: number, seconds = 3): void {
    this.hit(model, 0);
    const item = this.items.get(model)!;
    Object.assign(item.spring, { stiffness: 160, damping: 8, target: angle });
    item.askew = seconds;
  }

  /** How far it has swung. */
  angle(model: Object3D): number {
    return this.items.get(model)?.spring.value ?? 0;
  }

  update(dt: number): void {
    for (const [model, item] of this.items) {
      const { spring, x, y, hang } = item;
      if (item.askew > 0 && (item.askew -= dt) <= 0) spring.target = 0;
      const turn = spring.update(dt);
      model.rotation.z = turn;
      // Around the point where it is fixed.
      model.position.x = x + Math.sin(turn) * hang;
      model.position.y = y + (1 - Math.cos(turn)) * hang;
      if (!spring.settled || item.askew > 0) continue;
      model.rotation.z = 0;
      model.position.x = x;
      model.position.y = y;
      this.items.delete(model);
    }
  }
}
