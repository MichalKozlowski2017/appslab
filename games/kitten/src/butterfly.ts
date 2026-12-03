import { clamp, damp, type Rng } from '@appslab/core';
import { DoubleSide, Group, Mesh, MeshStandardMaterial, Shape, ShapeGeometry, SphereGeometry } from 'three';
import type { ToySense } from './sim/mind.ts';

const STAYS = 16;

/** Now and then a butterfly comes in, and the kitten cannot help itself. */
export class Butterfly {
  readonly group = new Group();
  private readonly wings: Mesh[] = [];
  private readonly rng: Rng;
  private left = 0;
  private time = 0;
  private x = 0;
  private y = 1.5;
  private base = 0;
  private speed = 0;
  private scares = 0;

  constructor(rng: Rng) {
    this.rng = rng;
    const shape = new Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.02, 0.09, 0.13, 0.1, 0.11, 0.03);
    shape.bezierCurveTo(0.1, 0, 0.06, -0.01, 0.04, -0.01);
    shape.bezierCurveTo(0.1, -0.03, 0.08, -0.1, 0.03, -0.08);
    shape.bezierCurveTo(0.01, -0.07, 0, -0.03, 0, 0);
    const geometry = new ShapeGeometry(shape, 10);
    const material = new MeshStandardMaterial({ color: '#7fa8ff', emissive: '#5a7de0', emissiveIntensity: 0.35, side: DoubleSide, roughness: 0.6 });
    for (const side of [1, -1]) {
      const wing = new Mesh(geometry, material);
      wing.scale.setScalar(1.5);
      wing.scale.x *= side;
      wing.castShadow = true;
      this.wings.push(wing);
    }
    const body = new Mesh(new SphereGeometry(0.014, 12, 10), new MeshStandardMaterial({ color: '#4a3550' }));
    body.scale.set(0.7, 3, 0.7);
    this.group.add(...this.wings, body);
    this.group.visible = false;
  }

  /** In the evening it is a moth. */
  come(base: number, dark: boolean): void {
    const { color, emissive } = this.wings[0]!.material as MeshStandardMaterial;
    color.set(dark ? '#f3e2bd' : '#7fa8ff');
    emissive.set(dark ? '#b08a4a' : '#5a7de0');
    this.base = base;
    this.left = STAYS;
    this.scares = 0;
    this.x = base + (this.rng.next() < 0.5 ? -1.4 : 1.4);
    this.y = 1.7;
  }

  leave(): void {
    this.left = Math.min(this.left, 1.2);
  }

  /** A paw almost had it. The third time it has enough. */
  dodge(): void {
    this.y += 0.8;
    this.time += 1.5;
    if (++this.scares >= 3) this.left = Math.min(this.left, 1.2);
  }

  update(dt: number): ToySense | null {
    this.group.visible = this.left > 0;
    if (this.left <= 0) return null;
    this.left -= dt;
    this.time += dt;
    const t = this.time;
    const leaving = this.left < 1.2;
    const goalX = this.base + (leaving ? 1.8 : Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3) * 0.15);
    const goalY = leaving ? 2.2 : clamp(0.85 + Math.sin(t * 1.4) * 0.4, 0.35, 1.3);
    const before = this.x;
    this.x = damp(this.x, goalX, 2.2, dt);
    this.y = damp(this.y, goalY, 2.2, dt);
    this.speed = damp(this.speed, Math.abs(this.x - before) / Math.max(dt, 1e-3), 8, dt);
    this.group.position.set(this.x, this.y + Math.sin(t * 11) * 0.02, 0.6);
    this.group.rotation.set(-0.5, 0, clamp((before - this.x) * 12, -0.5, 0.5));
    this.wings.forEach((wing, i) => (wing.rotation.y = (i ? -1 : 1) * (0.5 + Math.sin(t * 17) * 0.7)));
    return leaving ? null : { x: this.x, y: this.y, z: 0.6, speed: this.speed * 0.6 };
  }
}
