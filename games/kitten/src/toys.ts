import { approach, clamp, damp, type Rng, Spring } from '@appslab/core';
import {
  Box3, Color, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Shape,
  SphereGeometry, Vector2, Vector3,
} from 'three';
import { Flies } from './effects.ts';
import { FOOD_BOWL } from './sim/home.ts';
import type { Food } from './sim/life.ts';
import { contact } from './surfaces.ts';

const KIBBLES = 34;
const POUR_SECONDS = 1.1;
/** Distance in front of the room centre at which the toy swings: in front of the kitten's face, never inside it. */
export const TOY_Z = 0.66;

const FILLING: Record<Food, { color: string; size: [number, number, number] }> = {
  dry: { color: '#b86a34', size: [1, 1, 1] },
  wet: { color: '#a8563f', size: [1.5, 0.9, 1.3] },
  fish: { color: '#f2a58c', size: [1.9, 0.7, 1] },
  treat: { color: '#ffc85c', size: [1, 1, 1] },
};

/** Food bowl in the kitchen: fills up with whatever is served and empties as the kitten eats. */
export class Bowl {
  readonly group = new Group();
  private readonly kibble: InstancedMesh<SphereGeometry, MeshStandardMaterial>;
  private readonly spots: { at: Vector3; delay: number; spin: Quaternion }[] = [];
  private readonly flies = new Flies();
  private kind: Food = 'dry';
  private pour = POUR_SECONDS;
  private shown = 0;

  constructor(rng: Rng) {
    const profile = [[0, 0.02], [0.13, 0.02], [0.17, 0], [0.175, 0.02], [0.15, 0.1], [0.152, 0.112], [0.14, 0.112], [0.12, 0.05], [0, 0.04]];
    const dish = new Mesh(
      new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 48),
      new MeshStandardMaterial({ color: '#5fb3a8', roughness: 0.35, side: 2 }),
    );
    dish.castShadow = dish.receiveShadow = true;
    this.group.add(contact(new Box3().setFromObject(dish)));
    this.kibble = new InstancedMesh(new SphereGeometry(0.024, 10, 8), new MeshStandardMaterial({ roughness: 0.7 }), KIBBLES);
    this.kibble.castShadow = this.kibble.receiveShadow = true;
    this.kibble.frustumCulled = false;
    for (let i = 0; i < KIBBLES; i++) {
      const layer = i / KIBBLES;
      const radius = Math.sqrt(rng.next()) * (0.11 - layer * 0.045);
      const angle = rng.range(0, Math.PI * 2);
      this.spots.push({
        at: new Vector3(Math.cos(angle) * radius, 0.062 + layer * 0.055, Math.sin(angle) * radius),
        delay: layer * 0.7,
        spin: new Quaternion(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1), 1).normalize(),
      });
    }
    this.flies.group.position.y = 0.26;
    this.flies.group.scale.setScalar(0.7);
    this.group.add(dish, this.kibble, this.flies.group);
    this.group.position.set(FOOD_BOWL.x, 0.02, FOOD_BOWL.z);
  }

  fill(kind: Food): void {
    this.kind = kind;
    this.kibble.material.color.set(FILLING[kind].color);
    this.pour = this.shown = 0;
  }

  update(dt: number, food: number, stale: boolean): void {
    this.flies.update(dt, stale);
    this.kibble.material.color.lerp(tint.set(stale ? '#8f9a4c' : FILLING[this.kind].color), 1 - Math.exp(-3 * dt));
    this.pour = Math.min(this.pour + dt, POUR_SECONDS);
    this.shown = food > this.shown ? food : approach(this.shown, food, dt);
    const grain = FILLING[this.kind].size;
    this.spots.forEach(({ at, delay, spin }, i) => {
      const fall = clamp((this.pour - delay) / 0.32, 0, 1);
      const left = fall > 0 && i / KIBBLES < this.shown ? 1 : 0;
      place.set(at.x, at.y + (1 - fall * fall) * 0.7, at.z);
      this.kibble.setMatrixAt(i, matrix.compose(place, spin, size.set(...grain).multiplyScalar(left)));
    });
    this.kibble.instanceMatrix.needsUpdate = true;
  }
}

/** Feathers on a string. The finger holds the stick, the toy dangles above it, so the hand does not cover it. */
export class Wand {
  readonly group = new Group();
  /** Toy position in the world. */
  readonly toy = new Vector3(0, 1, TOY_Z);
  speed = 0;
  private readonly lure = new Group();
  private readonly stick: Mesh;
  private readonly string: Mesh;
  private readonly tip = new Vector3(0, 1.4, 0.6);
  private readonly hand = new Vector3(0.2, 0.7, 0.9);
  private readonly swingX = new Spring(0, 60, 5);
  private readonly swingY = new Spring(1, 90, 9);
  private shown = 0;
  active = false;
  /** Middle of the room it hangs in. */
  base = 0;

  constructor() {
    const wood = new MeshStandardMaterial({ color: '#e0a868', roughness: 0.6 });
    this.stick = new Mesh(new CylinderGeometry(0.008, 0.014, 1, 12), wood);
    this.string = new Mesh(new CylinderGeometry(0.003, 0.003, 1, 6), new MeshStandardMaterial({ color: '#fff3df' }));
    const colors = ['#ff7d6b', '#ffc24d', '#58b8ad'];
    colors.forEach((color, i) => {
      const feather = new Mesh(new SphereGeometry(1, 20, 14), new MeshStandardMaterial({ color, roughness: 0.8 }));
      feather.scale.set(0.034, 0.115, 0.01);
      feather.geometry.translate(0, -0.95, 0);
      feather.rotation.z = (i - 1) * 0.5;
      feather.position.z = (i - 1) * 0.008;
      this.lure.add(feather);
    });
    const knot = new Mesh(new SphereGeometry(0.035, 20, 16), new MeshStandardMaterial({ color: '#fff6ea', roughness: 0.6 }));
    this.lure.add(knot);
    this.group.add(this.stick, this.string, this.lure);
    this.group.traverse((o) => (o.castShadow = true));
    this.group.visible = false;
  }

  toggle(): void {
    this.active = !this.active;
    if (this.active) {
      this.hand.set(this.base + 0.25, 0.75, 0.75);
      this.tip.x = this.hand.x;
      this.swingX.snap(this.base + 0.6);
      this.swingY.snap(1.5);
    }
  }

  /** Finger position on the plane the toy moves in. */
  hold(point: Vector3): void {
    this.hand.set(clamp(point.x, this.base - 0.85, this.base + 0.85), clamp(point.y, -0.25, 1.4), 0.75);
  }

  update(dt: number, caughtAt: Vector3 | null): void {
    this.shown = approach(this.shown, this.active ? 1 : 0, dt * 4);
    this.group.visible = this.shown > 0;
    if (!this.group.visible) return;
    this.tip.x = damp(this.tip.x, this.hand.x, 16, dt);
    this.tip.y = damp(this.tip.y, this.hand.y + 0.68 + (1 - this.shown) * 1.5, 16, dt);
    this.tip.z = TOY_Z + 0.04;
    const from = reused.copy(this.toy);
    this.swingX.target = this.tip.x;
    this.swingY.target = Math.max(0.12, this.tip.y - 0.42);
    this.toy.set(this.swingX.update(dt), Math.max(0.1, this.swingY.update(dt)), TOY_Z);
    if (caughtAt) {
      this.toy.copy(caughtAt);
      this.swingX.snap(caughtAt.x);
      this.swingY.snap(caughtAt.y);
    }
    this.speed = damp(this.speed, from.distanceTo(this.toy) / Math.max(dt, 1e-3), 8, dt);
    this.lure.position.copy(this.toy);
    this.lure.rotation.z = clamp(this.swingX.velocity * -0.35, -1, 1);
    // The stick reaches in from the upper corner, so neither it nor the finger covers the kitten.
    const butt = place.set(this.base + (this.tip.x - this.base) * 0.5 + 1.15, this.tip.y + 0.75, 1.1);
    stretchBetween(this.stick, butt, this.tip);
    stretchBetween(this.string, this.tip, this.toy);
  }
}

/** Little 3D hearts that float up from the stroking hand. */
export class Hearts {
  readonly group = new Group();
  private readonly items: { mesh: Mesh; age: number; from: Vector3; drift: number }[] = [];
  private readonly rng: Rng;
  private next = 0;

  constructor(rng: Rng) {
    this.rng = rng;
    const shape = new Shape();
    shape.moveTo(0, -0.5);
    shape.bezierCurveTo(-0.9, 0.15, -0.5, 0.75, 0, 0.35);
    shape.bezierCurveTo(0.5, 0.75, 0.9, 0.15, 0, -0.5);
    const geometry = new ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 4, curveSegments: 12 });
    geometry.center();
    const material = new MeshStandardMaterial({ color: '#ff5f6d', emissive: '#ff5f6d', emissiveIntensity: 0.25, roughness: 0.35 });
    for (let i = 0; i < 12; i++) {
      const mesh = new Mesh(geometry, material);
      mesh.visible = false;
      this.group.add(mesh);
      this.items.push({ mesh, age: 9, from: new Vector3(), drift: 0 });
    }
  }

  spawn(point: Vector3): void {
    const item = this.items[this.next++ % this.items.length]!;
    item.age = 0;
    item.drift = this.rng.range(-0.22, 0.22);
    item.from.copy(point).add(reused.set(this.rng.range(-0.1, 0.1), 0.05, 0.12));
  }

  update(dt: number): void {
    for (const item of this.items) {
      item.age += dt;
      const t = item.age / 1.5;
      item.mesh.visible = t < 1;
      if (t >= 1) continue;
      const pop = Math.min(1, t * 7) * (1 - Math.max(0, t - 0.75) * 4);
      item.mesh.scale.setScalar(0.075 * pop);
      item.mesh.position.copy(item.from);
      item.mesh.position.x += item.drift * t + Math.sin(t * 7) * 0.02;
      item.mesh.position.y += t * 0.55;
      item.mesh.rotation.y = Math.sin(t * 6 + item.drift * 9) * 0.6;
    }
  }
}

function stretchBetween(mesh: Mesh, a: Vector3, b: Vector3): void {
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  size.copy(b).sub(a);
  mesh.scale.y = size.length();
  mesh.quaternion.setFromUnitVectors(up, size.normalize());
}

const up = new Vector3(0, 1, 0);
const reused = new Vector3();
const place = new Vector3();
const size = new Vector3();
const tint = new Color();
const matrix = new Matrix4();
