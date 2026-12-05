import type { Rng } from '@appslab/core';
import { type Object3D, Vector3 } from 'three';

interface Book { part: Object3D; home: Vector3; v: Vector3; spin: number; down: number | null; back: number; from: Vector3; turn: number }

const FLOOR_Z = [-0.5, 0.3] as const;
/** Books lie about for so long, then they tidy themselves up. */
const LIES = 7;

/** Books that fall off when something runs into their shelf, and later hop back. */
export class Shelf {
  private readonly books: Book[] = [];
  private readonly rng: Rng;
  private readonly model: Object3D;
  /** A book hits the floor. */
  onThud: () => void = () => {};

  constructor(model: Object3D, rng: Rng) {
    this.model = model;
    this.rng = rng;
    model.traverse((part) => {
      if (/^book\d/.test(part.name)) this.books.push({ part, home: part.position.clone(), v: new Vector3(), spin: 0, down: null, back: 1, from: new Vector3(), turn: 0 });
    });
  }

  /** The next ones fall. False when all of them lie on the floor. */
  knock(count: number, push: number): boolean {
    const left = this.books.filter((b) => b.down === null && b.back >= 1).slice(0, count);
    left.forEach((b, i) => {
      b.down = 0;
      b.v.set(push * 0.4 + this.rng.range(-0.45, 0.2), 0.9 + i * 0.35, this.rng.range(1.5, 2.1));
      b.spin = this.rng.range(3, 7) * (i % 2 ? 1 : -1);
    });
    return left.length > 0;
  }

  update(dt: number): void {
    const { position } = this.model;
    for (const b of this.books) {
      const at = b.part.position;
      if (b.down === null) {
        if (b.back >= 1) continue;
        b.back = Math.min(1, b.back + dt / 0.7);
        at.lerpVectors(b.from, b.home, b.back);
        at.y += Math.sin(b.back * Math.PI) * 0.5;
        b.part.rotation.set(0, 0, b.turn * (1 - b.back));
        continue;
      }
      b.down += dt;
      b.v.y -= 7 * dt;
      at.addScaledVector(b.v, dt);
      const floor = 0.05 - position.y;
      const [back, front] = FLOOR_Z;
      if (at.y <= floor) {
        if (b.v.y < -1) this.onThud();
        at.y = floor;
        b.v.set(b.v.x * 0.5, b.v.y < -1.2 ? -b.v.y * 0.28 : 0, b.v.z * 0.5);
        b.spin *= 0.4;
      }
      // In front of the furniture.
      if (at.z + position.z < back) b.v.z = Math.max(b.v.z, 1.2);
      else if (at.z + position.z > front) b.v.z = 0;
      b.part.rotation.z += b.spin * dt;
      if (b.v.y === 0) {
        // Flat on its side.
        const flat = Math.round(b.part.rotation.z / Math.PI - 0.5) * Math.PI + Math.PI / 2;
        b.part.rotation.z += (flat - b.part.rotation.z) * Math.min(1, dt * 12);
      }
      if (b.down < LIES) continue;
      b.down = null;
      b.back = 0;
      b.from.copy(at);
      b.turn = b.part.rotation.z % (Math.PI * 2);
    }
  }
}
