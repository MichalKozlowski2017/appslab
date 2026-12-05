import { haptics } from '@appslab/core';
import { BufferGeometry, Color, Group, Line, LineBasicMaterial, type Mesh, type MeshStandardMaterial, type Object3D, Plane, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { discard } from '../discard.ts';
import { tx } from '../locales/index.ts';
import type { ToySense } from '../sim/mind.ts';
import type { Pointer } from '../stage.ts';
import { TOY_Z } from '../toys.ts';
import type { Tool, World } from './tool.ts';

interface Balloon { group: Group; v: Vector3; home: number; phase: number; age: number; color: string }

export const BALLOONS = 7;
const COLORS = ['#ff8f86', '#ffc94f', '#74cdb4', '#8fc3ee', '#c3a6ea', '#ff9fc4', '#ffab6b'];
const CONFETTI = ['#ff7f7a', '#ffd05a', '#7fd0a8', '#8fb8f0', '#f59fd0'];
const STRING = 0.5;
/** Middle of a balloon above its knot. */
const MIDDLE = 0.2;
const REACH = 0.22;
/** A little behind the plane in which the kitten jumps, so that they do not hide its face. */
const DEPTH = TOY_Z - 0.45;
const AIR = new Plane(new Vector3(0, 0, 1), -DEPTH);

/** Balloons float over the rug: the player pops them, and the kitten jumps at their strings. */
export class Balloons implements Tool {
  readonly guide = 'balloons';
  readonly hint = tx.hints.balloons;
  done = false;
  private readonly world: World;
  private balloons: Balloon[] = [];
  private prey: Balloon | null = null;
  /** Where it caught the last one, until it lets go. */
  private caught: ToySense | null = null;
  /** Seconds before it wants the next one, so that the player has a chance. */
  private rest = 2;
  private gone = false;
  private time = 0;

  constructor(world: World) {
    this.world = world;
    void new GLTFLoader().loadAsync('models/home/balloon.glb').then(({ scene }) => {
      if (!this.gone) this.fill(scene);
    }, () => (this.done = true));
  }

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    if (kind !== 'down') return;
    const { raycaster, camera } = this.world.stage;
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(AIR, spot)) return;
    const far = ({ group: { position } }: Balloon) => Math.hypot(position.x - spot.x, position.y + MIDDLE - spot.y);
    const touched = this.balloons.reduce<Balloon | null>((best, b) => (far(b) < REACH && (!best || far(b) < far(best)) ? b : best), null);
    if (touched) this.pop(touched);
  }

  update(dt: number): ToySense | null {
    const { mind } = this.world;
    this.time += dt;
    for (const b of this.balloons) this.float(b, dt);
    if (!mind.holding) this.caught = null;
    else if (this.prey && !this.caught) {
      const { x, y } = this.prey.group.position;
      this.caught = { x, y: y - STRING * 0.6, z: TOY_Z, speed: 0.5 };
      this.pop(this.prey);
      this.rest = 2.5;
    }
    if (this.caught) return this.caught;
    this.rest -= dt;
    if (!this.prey && this.rest < 0) {
      const away = (b: Balloon) => Math.abs(b.group.position.x - mind.pos.x);
      this.prey = this.balloons.reduce<Balloon | null>((best, b) => (b.age > 1 && (!best || away(b) < away(best)) ? b : best), null);
    }
    if (!this.prey) return null;
    const { x, y } = this.prey.group.position;
    return { x, y: y - STRING * 0.6, z: TOY_Z, speed: 0.5 };
  }

  stop(): void {
    this.gone = true;
    for (const b of this.balloons) discard(b.group);
    this.balloons = [];
  }

  /** One after another they blow up and rise. */
  private fill(model: Object3D): void {
    const { stage, mind } = this.world;
    this.balloons = COLORS.slice(0, BALLOONS).map((color, i) => {
      const group = new Group();
      const body = model.clone();
      body.traverse((o) => {
        const mesh = o as Mesh<BufferGeometry, MeshStandardMaterial>;
        if (!mesh.isMesh) return;
        mesh.geometry = mesh.geometry.clone();
        mesh.material = mesh.material.clone();
        mesh.material.color = new Color(color);
        mesh.castShadow = true;
      });
      const thread = new BufferGeometry().setFromPoints(Array.from({ length: 12 }, (_, n) => new Vector3(Math.sin(n * 0.9) * 0.012, (-STRING * n) / 11, 0)));
      group.add(body, new Line(thread, new LineBasicMaterial({ color: '#fff6ea' })));
      const across = (i - (BALLOONS - 1) / 2) / BALLOONS;
      group.position.set(mind.base + across * 1.5, 0.35, DEPTH + (i % 2) * -0.1);
      group.scale.setScalar(0.001);
      stage.scene.add(group);
      return { group, color, v: new Vector3(), home: 0.95 + ((i * 3) % BALLOONS) * 0.09, phase: i * 1.7, age: -i * 0.16 };
    });
    if (!this.balloons.length) this.done = true;
  }

  private float(b: Balloon, dt: number): void {
    const { group: { position, rotation, scale }, v, phase } = b;
    const before = b.age;
    b.age += dt;
    if (b.age < 0) return;
    if (before < 0) this.world.voice.pop();
    const grown = Math.min(1, b.age * 2.2);
    scale.setScalar(Math.max(0.001, grown * (1 + 0.16 * Math.sin(grown * Math.PI))));
    const { base } = this.world.mind;
    v.x += (Math.sin(this.time * 0.5 + phase) * 0.16 - Math.max(0, Math.abs(position.x - base) - 0.5) * Math.sign(position.x - base) * 2.5) * dt;
    v.y += ((b.home + Math.sin(this.time * 1.1 + phase) * 0.05 - position.y) * 2.2 - v.y * 1.6) * dt;
    for (const other of this.balloons) {
      const apart = position.x - other.group.position.x;
      const above = position.y - other.group.position.y;
      const near = Math.hypot(apart, above);
      if (other !== b && near < 0.31 && near > 0.001) {
        v.x += (apart / near) * (0.31 - near) * 9 * dt;
        v.y += (above / near) * (0.31 - near) * 9 * dt;
      }
    }
    v.x *= Math.exp(-0.9 * dt);
    position.addScaledVector(v, dt);
    rotation.z = -v.x * 0.9 + Math.sin(this.time * 1.4 + phase) * 0.04;
    rotation.y = Math.sin(this.time * 0.6 + phase) * 0.3;
  }

  private pop(b: Balloon): void {
    const { puffs, voice } = this.world;
    spot.copy(b.group.position).y += MIDDLE;
    for (const color of [b.color, ...CONFETTI]) puffs.spawn(spot, { color, count: 6, size: 0.017, lasts: 1.1, speed: 0.9, up: 0.9, gravity: 1.9, spread: 0.1 });
    voice.pop();
    haptics.hit();
    // The others feel the bang.
    for (const other of this.balloons) {
      const push = other.group.position.x - b.group.position.x;
      if (Math.abs(push) < 0.6) other.v.x += Math.sign(push || 1) * 0.25;
    }
    discard(b.group);
    this.balloons = this.balloons.filter((o) => o !== b);
    if (this.prey === b) this.prey = null;
    if (this.balloons.length) return;
    this.done = true;
    const { hearts, kitten } = this.world;
    for (let i = 0; i < 4; i++) hearts.spawn(kitten.headPoint());
    voice.jingle();
  }
}

const spot = new Vector3();
