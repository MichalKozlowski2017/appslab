import { damp, type Rng } from '@appslab/core';
import { Group, type Object3D, type Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const STAYS = 34;

/** A robin that lands on the window sill and pecks about, until a cat comes too close. */
export class Bird {
  readonly group = new Group();
  private readonly body = new Group();
  private readonly wings: Object3D[] = [];
  private readonly rng: Rng;
  private left = 0;
  private time = 0;
  private way = 1;
  private x = 0;
  private goal = 0;
  private hopIn = 1;
  private hop = 0;
  private peck = 0;
  private readonly spot = { x: 0, y: 0, z: 0 };

  constructor(rng: Rng) {
    this.rng = rng;
    void new GLTFLoader().loadAsync('models/home/robin.glb').then(({ scene }) => {
      scene.traverse((o) => (o.castShadow = true));
      this.body.add(scene);
      for (const side of [-1, 1]) this.wings.push(scene.getObjectByName(`wing${side}`)!);
    });
    this.body.scale.setScalar(1.25);
    this.group.add(this.body);
    this.group.visible = false;
  }

  /** Onto the sill, whose middle is at `sill`. */
  come(sill: Vector3): void {
    Object.assign(this.spot, { x: sill.x, y: sill.y, z: sill.z });
    this.left = STAYS;
    this.way = this.rng.next() < 0.5 ? 1 : -1;
    this.x = this.way * 0.95;
    this.goal = this.way * this.rng.range(0.1, 0.4);
    this.time = 0;
  }

  get here(): boolean {
    return this.left > 1.4;
  }

  scare(): void {
    this.left = Math.min(this.left, 1.4);
  }

  /** Where it is, for the kitten's eyes. */
  update(dt: number): Vector3 | null {
    this.group.visible = this.left > 0;
    if (this.left <= 0) return null;
    this.left -= dt;
    this.time += dt;
    const { body, spot } = this;
    const leaving = this.left < 1.4;
    const flying = leaving || this.time < 1.1;
    if (leaving) this.goal = this.way * 1.1;
    this.hopIn -= dt;
    if (!flying && this.hopIn < 0) {
      this.hopIn = this.rng.range(0.7, 2.2);
      if (this.rng.next() < 0.5) this.peck = 1;
      else {
        this.hop = 1;
        this.goal = Math.max(-0.42, Math.min(0.42, this.goal + this.rng.range(-0.22, 0.22)));
      }
    }
    this.hop = Math.max(0, this.hop - dt * 4);
    this.peck = Math.max(0, this.peck - dt * 2.4);
    const before = this.x;
    this.x = damp(this.x, this.goal, flying ? 3.2 : 8, dt);
    const high = leaving ? (1.4 - this.left) * 0.5 : Math.max(0, 1.1 - this.time) * 0.45;
    this.group.position.set(spot.x + this.x, spot.y + high + Math.sin(this.hop * Math.PI) * 0.05, spot.z);
    const turn = Math.abs(this.x - before) > 0.0006 ? (this.x > before ? 1.2 : -1.2) : Math.sin(this.time * 0.7) * 0.7;
    body.rotation.y = damp(body.rotation.y, turn, 9, dt);
    body.rotation.x = Math.sin(this.peck * Math.PI * 2) ** 2 * 0.75;
    this.wings.forEach((wing, i) => {
      const side = i ? 1 : -1;
      wing.rotation.z = flying ? side * (1.1 + Math.sin(this.time * 46) * 0.8) : 0;
    });
    return this.group.position;
  }
}
