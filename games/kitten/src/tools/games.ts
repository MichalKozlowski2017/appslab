import { clamp, damp } from '@appslab/core';
import {
  CircleGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Plane, PlaneGeometry, type Ray, Vector2, Vector3,
} from 'three';
import { discard } from '../discard.ts';
import { tx } from '../locales/index.ts';
import type { GuideId } from '../guides.ts';
import type { ToySense } from '../sim/mind.ts';
import type { Pointer } from '../stage.ts';
import { paintTexture } from '../textures.ts';
import { TOY_Z, type Wand } from '../toys.ts';
import type { Tool, World } from './tool.ts';

const FLOOR = new Plane(new Vector3(0, 1, 0), 0);
const AIR = new Plane(new Vector3(0, 0, 1), -TOY_Z);

/** The toy runs a little above the finger, so the hand does not cover it. */
function above(world: World, { ndc }: Pointer, lift: number): Ray {
  const { raycaster, camera } = world.stage;
  raycaster.setFromCamera(aim.set(ndc.x, ndc.y + lift), camera);
  return raycaster.ray;
}

/** Feathers on a string. */
export class WandGame implements Tool {
  readonly guide = 'wand';
  readonly hint = tx.hints.wand;
  done = false;
  private readonly world: World;
  private readonly wand: Wand;

  constructor(world: World, wand: Wand) {
    this.world = world;
    this.wand = wand;
    wand.base = world.mind.base;
    wand.toggle();
    world.voice.jingle();
  }

  point(kind: 'down' | 'move' | 'up', pointer: Pointer): void {
    if (kind !== 'up' && above(this.world, pointer, 0).intersectPlane(AIR, spot)) this.wand.hold(spot);
  }

  update(): ToySense {
    const { toy, speed } = this.wand;
    return { x: toy.x, y: toy.y, z: toy.z, speed };
  }

  stop(): void {
    if (this.wand.active) this.wand.toggle();
  }
}

/** Something that runs over the floor where the finger goes. */
abstract class FloorGame implements Tool {
  abstract readonly guide: GuideId;
  abstract readonly hint: string;
  done = false;
  protected readonly at = new Vector3();
  protected readonly goal = new Vector3();
  protected readonly world: World;
  protected held = false;
  private speed = 0;
  private readonly reach: number;

  constructor(world: World, reach = 0.85) {
    this.world = world;
    this.reach = reach;
    this.at.set(world.mind.base + 0.3, 0, 0.5);
    this.goal.copy(this.at);
  }

  point(kind: 'down' | 'move' | 'up', pointer: Pointer): void {
    this.held = kind !== 'up';
    if (!above(this.world, pointer, 0.1).intersectPlane(FLOOR, spot)) return;
    this.goal.set(clamp(spot.x, this.world.mind.base - this.reach, this.world.mind.base + this.reach), 0, clamp(spot.z, 0, 0.62));
  }

  /** Moves and returns how fast it goes. */
  protected run(dt: number): number {
    const before = spot.copy(this.at);
    this.at.x = damp(this.at.x, this.goal.x, 18, dt);
    this.at.z = damp(this.at.z, this.goal.z, 18, dt);
    this.speed = damp(this.speed, before.distanceTo(this.at) / Math.max(dt, 1e-3), 8, dt);
    return this.speed;
  }

  abstract update(dt: number): ToySense | null;
  abstract stop(): void;
}

/** A red dot nobody can ever catch. */
export class Laser extends FloorGame {
  readonly guide = 'laser';
  readonly hint = tx.hints.laser;
  private readonly dot = new Group();

  constructor(world: World) {
    super(world);
    const glow = (radius: number, color: string, opacity: number) => {
      const mesh = new Mesh(new CircleGeometry(radius, 32), new MeshBasicMaterial({ color: new Color(color), transparent: true, opacity, depthWrite: false, toneMapped: false }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.036 + this.dot.children.length * 0.002;
      mesh.renderOrder = 2;
      this.dot.add(mesh);
    };
    glow(0.11, '#ff3b3b', 0.28);
    glow(0.055, '#ff1f1f', 0.95);
    glow(0.022, '#ffd9d9', 1);
    this.dot.visible = false;
    world.stage.scene.add(this.dot);
  }

  update(dt: number): ToySense | null {
    const speed = this.run(dt);
    this.dot.visible = this.held;
    this.dot.position.copy(this.at);
    return this.held ? { x: this.at.x, y: 0.02, z: this.at.z, speed, floor: true } : null;
  }

  stop(): void {
    discard(this.dot);
  }
}

const COVER = { width: 1.7, depth: 0.86, z: 0.36, columns: 48, rows: 26 };

/** Something moves under the blanket. */
export class BlanketMouse extends FloorGame {
  readonly guide = 'mouse';
  readonly hint = tx.hints.mouse;
  private readonly blanket: Mesh<PlaneGeometry, MeshStandardMaterial>;
  private readonly flat: Float32Array;
  private time = 0;
  private shown = 0;

  constructor(world: World) {
    super(world, 0.62);
    const map = paintTexture(256, (ctx) => {
      ctx.fillStyle = '#f6b4c4';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = 'rgb(255 250 244 / 0.75)';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(i * 64 + 8, 0, 14, 256);
        ctx.fillRect(0, i * 64 + 8, 256, 14);
      }
      ctx.fillStyle = 'rgb(150 90 160 / 0.35)';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(i * 64 + 36, 0, 6, 256);
        ctx.fillRect(0, i * 64 + 36, 256, 6);
      }
    }, [2, 1]);
    const geometry = new PlaneGeometry(COVER.width, COVER.depth, COVER.columns, COVER.rows).rotateX(-Math.PI / 2);
    this.flat = (geometry.getAttribute('position').array as Float32Array).slice();
    this.blanket = new Mesh(geometry, new MeshStandardMaterial({ map, roughness: 1, side: DoubleSide }));
    this.blanket.position.set(world.mind.base, 0.03, COVER.z);
    this.blanket.castShadow = this.blanket.receiveShadow = true;
    world.stage.scene.add(this.blanket);
  }

  update(dt: number): ToySense | null {
    this.time += dt;
    this.shown = damp(this.shown, 1, 7, dt);
    const { mind } = this.world;
    // Left alone, the mouse still twitches now and then.
    if (!this.held && Math.sin(this.time * 1.3) > 0.9) this.goal.x += Math.sin(this.time * 31) * dt * 1.5;
    const speed = this.run(dt);
    const at = this.blanket.geometry.getAttribute('position');
    const mx = this.at.x - mind.base;
    const mz = this.at.z - COVER.z;
    const tall = mind.holding ? 0.075 : 0.13;
    for (let i = 0; i < at.count; i++) {
      const x = this.flat[i * 3]!;
      const z = this.flat[i * 3 + 2]!;
      const gap = ((x - mx) / 0.15) ** 2 + ((z - mz) / 0.13) ** 2;
      const folds = Math.sin(x * 9 + z * 5) * Math.sin(z * 13 - x * 3) * 0.006;
      const edge = Math.min(1, (COVER.width / 2 - Math.abs(x)) * 12, (COVER.depth / 2 - Math.abs(z)) * 12);
      at.setY(i, (Math.exp(-gap) * tall + folds + 0.006) * edge);
    }
    at.needsUpdate = true;
    this.blanket.geometry.computeVertexNormals();
    this.blanket.scale.set(this.shown, 1, this.shown);
    return { x: this.at.x, y: 0.05, z: this.at.z, speed, floor: true };
  }

  stop(): void {
    discard(this.blanket);
  }
}

const aim = new Vector2();
const spot = new Vector3();
