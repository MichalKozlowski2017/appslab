import type { Rng } from '@appslab/core';
import { Color, ConeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';

export interface Puff {
  color: string;
  count?: number;
  size?: number;
  /** Seconds until it is gone. */
  lasts?: number;
  speed?: number;
  /** Upwards at first, then pulled by gravity (negative floats up). */
  up?: number;
  gravity?: number;
  spread?: number;
  /** Not a ball but a hair (above 1) or a petal (below): this many times longer than wide, tumbling in the air. */
  long?: number;
}

interface Speck { age: number; lasts: number; size: number; gravity: number; long: number; at: Vector3; v: Vector3 }

const POOL = 140;

/** Little balls for everything that flies about: foam, dust, crumbs, drops, hair, sparks. One draw call. */
export class Puffs {
  readonly mesh = new InstancedMesh(new SphereGeometry(1, 10, 8), new MeshStandardMaterial({ roughness: 0.55 }), POOL);
  private readonly specks: Speck[] = [];
  private readonly rng: Rng;
  private next = 0;

  constructor(rng: Rng) {
    this.rng = rng;
    this.mesh.frustumCulled = false;
    for (let i = 0; i < POOL; i++) {
      this.specks.push({ age: 1, lasts: 0, size: 0, gravity: 0, long: 1, at: new Vector3(), v: new Vector3() });
      this.mesh.setColorAt(i, color.set('#fff'));
    }
  }

  spawn(point: Vector3, { color: tint, count = 6, size = 0.02, lasts = 0.7, speed = 0.4, up = 0.5, gravity = 1.6, spread = 0.06, long = 1 }: Puff): void {
    const { rng } = this;
    for (let i = 0; i < count; i++) {
      const id = this.next++ % POOL;
      const speck = this.specks[id]!;
      Object.assign(speck, { age: 0, lasts: lasts * rng.range(0.7, 1.2), size: size * rng.range(0.6, 1.3), gravity, long });
      speck.at.copy(point).add(reused.set(rng.range(-spread, spread), rng.range(-spread, spread), rng.range(-spread, spread)));
      speck.v.set(rng.range(-speed, speed), up * rng.range(0.6, 1.3), rng.range(-speed, speed) * 0.6);
      this.mesh.setColorAt(id, color.set(tint));
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }

  update(dt: number): void {
    this.specks.forEach((s, i) => {
      s.age += dt;
      const t = s.lasts > 0 ? s.age / s.lasts : 1;
      const size = t < 1 ? s.size * Math.min(1, t * 8) * Math.min(1, (1 - t) * 3) : 0;
      if (t < 1) {
        s.v.y -= s.gravity * dt;
        s.at.addScaledVector(s.v, dt);
        if (s.at.y < s.size) s.at.y = s.size;
      }
      this.mesh.setMatrixAt(i, matrix.compose(s.at, s.long !== 1 ? tumble.setFromAxisAngle(AXIS, i + s.age * (i % 2 ? 4 : -3)) : still, reused.set(size, size * s.long, size)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Flies over something that should have been cleaned. */
export class Flies {
  readonly group = new Group();
  private time = 0;

  constructor(count = 4) {
    const black = new MeshStandardMaterial({ color: '#3a2a26', roughness: 0.6 });
    for (let i = 0; i < count; i++) {
      const fly = new Mesh(new SphereGeometry(0.011, 10, 8), black);
      this.group.add(fly);
    }
  }

  update(dt: number, here: boolean): void {
    this.time += dt;
    this.group.visible = here;
    this.group.children.forEach((fly, i) => {
      const t = this.time * (2.2 + i * 0.4) + i * 2;
      fly.position.set(Math.sin(t) * 0.28, Math.sin(t * 1.7) * 0.1, Math.cos(t * 0.8) * 0.2);
    });
  }
}

/** They hop over the forehead and between the ears, in the space of the head bone. */
export class Fleas {
  readonly group = new Group();
  private time = 0;

  constructor() {
    const dark = new MeshStandardMaterial({ color: '#4a2417', roughness: 0.35 });
    for (let i = 0; i < 7; i++) this.group.add(new Mesh(new SphereGeometry(0.0135, 12, 9), dark));
    this.group.visible = false;
  }

  update(dt: number, much: number): void {
    this.time += dt;
    this.group.visible = much > 0;
    if (much <= 0) return;
    this.group.children.forEach((flea, i) => {
      flea.visible = i < Math.ceil(much * 7);
      const t = this.time * (0.8 + i * 0.09) + i * 1.37;
      const hop = Math.floor(t);
      const way = Math.min(1, (t - hop) / 0.4);
      perch(flea.position, hop * 7 + i).lerp(perch(reused, hop * 7 + 7 + i), way);
      flea.position.y += way * (1 - way) * 0.6;
    });
  }
}

/** Stuck in a front paw, in the space of its bone. */
export class Thorn {
  readonly group = new Group();
  /** How far it is pulled out, 0..1. */
  pull = 0;
  private readonly spike = new Mesh(new ConeGeometry(0.021, 0.15, 12), new MeshStandardMaterial({ color: '#7a4a22', roughness: 0.6 }));
  private readonly red = new Mesh(new SphereGeometry(0.04, 18, 12), new MeshStandardMaterial({ color: '#ff7f78', roughness: 0.7, transparent: true, opacity: 0.8 }));

  constructor() {
    this.red.scale.set(1, 1, 0.35);
    this.group.position.set(0, 0.03, 0.075);
    this.group.rotation.x = 0.9;
    this.group.add(this.spike, this.red);
    this.spike.castShadow = true;
    this.group.visible = false;
  }

  update(much: number): void {
    this.group.visible = much > 0;
    // It gives way only at the end.
    this.spike.position.y = 0.05 + this.pull ** 3 * 0.16;
    // At first the paw is only red.
    this.spike.visible = much > 0.5 && this.pull < 1;
    this.spike.rotation.z = Math.PI + 0.35;
    this.red.scale.setScalar(0.6 + much * 0.4).z *= 0.35;
  }
}

const chance = (seed: number) => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;

/** A place on the top of the head, always the same one for the same number. */
function perch(to: Vector3, seed: number): Vector3 {
  const around = 0.5 + chance(seed) * 2.14;
  const up = 0.55 + chance(seed + 0.5) * 0.75;
  return to.set(Math.cos(around) * Math.cos(up) * 0.385, 0.225 + Math.sin(up) * 0.3, Math.sin(around) * Math.cos(up) * 0.285);
}

const reused = new Vector3();
const still = new Quaternion();
const tumble = new Quaternion();
const AXIS = new Vector3(0.3, 0.2, 1).normalize();
const matrix = new Matrix4();
const color = new Color();
