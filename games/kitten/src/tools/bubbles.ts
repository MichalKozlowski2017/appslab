import type { Rng } from '@appslab/core';
import { DoubleSide, InstancedMesh, Matrix4, MeshBasicMaterial, Plane, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { DUSK_ORDER } from '../dusk.ts';
import { discard } from '../discard.ts';
import { pl } from '../locales/pl.ts';
import type { ToySense } from '../sim/mind.ts';
import type { Pointer } from '../stage.ts';
import { paintTexture } from '../textures.ts';
import { TOY_Z } from '../toys.ts';
import type { Tool, World } from './tool.ts';

interface Bubble { at: Vector3; size: number; age: number; lasts: number; phase: number; drift: number }

const MOST = 26;
const EVERY = 0.16;
const AIR = new Plane(new Vector3(0, 0, 1), -TOY_Z);

/** Soap bubbles come out of the finger, float away, and the kitten wants every one of them. */
export class Bubbles implements Tool {
  readonly hint = pl.hints.bubbles;
  readonly icon = 'bubble-bottle';
  done = false;
  private readonly world: World;
  private readonly rng: Rng;
  private readonly mesh: InstancedMesh<PlaneGeometry, MeshBasicMaterial>;
  private bubbles: Bubble[] = [];
  private readonly from = new Vector3();
  private blowing = false;
  private nextIn = 0;
  private prey: Bubble | null = null;
  /** Where it caught the last one, until it lets go. */
  private caught: ToySense | null = null;
  private time = 0;

  constructor(world: World) {
    this.world = world;
    this.rng = world.stage.rng;
    this.mesh = new InstancedMesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ map: film(), transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false }), MOST);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = DUSK_ORDER + 3;
    world.stage.scene.add(this.mesh);
    // A first few show what it does.
    this.from.set(world.mind.base + 0.35, 0.75, TOY_Z);
    for (let i = 0; i < 4; i++) this.blow();
  }

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    const { raycaster, camera } = this.world.stage;
    this.blowing = kind !== 'up';
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(AIR, spot)) return;
    this.from.copy(spot).y += 0.16;
    if (kind !== 'down') return;
    const touched = this.bubbles.find((b) => Math.hypot(b.at.x - spot.x, b.at.y - spot.y) < b.size + 0.05);
    if (touched) this.pop(touched);
  }

  update(dt: number): ToySense | null {
    const { mind } = this.world;
    this.time += dt;
    this.nextIn -= dt;
    if (this.blowing && this.nextIn < 0) {
      this.nextIn = EVERY;
      this.blow();
    }
    this.bubbles = this.bubbles.filter((b) => b.age < Infinity);
    for (const b of this.bubbles) {
      b.age += dt;
      b.at.x += (b.drift + Math.sin(this.time * 1.3 + b.phase) * 0.12) * dt;
      // They rise at first and then come down to where a paw can reach.
      b.at.y += ((b.age < 1.4 ? 0.28 : -0.12) - Math.max(0, b.at.y - 1) * 0.45) * dt;
      if (b.age > b.lasts || b.at.y < b.size) this.pop(b, true);
    }
    this.bubbles = this.bubbles.filter((b) => b.age < Infinity);
    if (mind.holding && this.prey && !this.caught) {
      const { at } = this.prey;
      this.caught = { x: at.x, y: at.y, z: TOY_Z, speed: 0.5 };
      this.pop(this.prey);
      this.bubbles = this.bubbles.filter((b) => b !== this.prey);
      this.prey = null;
    }
    this.draw();
    if (!mind.holding) this.caught = null;
    if (this.caught) return this.caught;
    if (!this.prey || !this.bubbles.includes(this.prey)) {
      this.prey = this.bubbles.reduce<Bubble | null>((best, b) => (b.at.y < 1.25 && (!best || Math.abs(b.at.x - mind.pos.x) < Math.abs(best.at.x - mind.pos.x)) ? b : best), null);
    }
    const { prey } = this;
    return prey && { x: prey.at.x, y: prey.at.y, z: TOY_Z, speed: 0.5 };
  }

  stop(): void {
    discard(this.mesh);
    this.mesh.dispose();
  }

  private blow(): void {
    const { rng, bubbles, world } = this;
    if (bubbles.length >= MOST) return;
    const { base } = world.mind;
    const x = Math.min(base + 0.9, Math.max(base - 0.9, this.from.x));
    bubbles.push({
      at: new Vector3(x + rng.range(-0.05, 0.05), this.from.y + rng.range(-0.04, 0.04), TOY_Z + rng.range(-0.08, 0.04)),
      size: rng.range(0.035, 0.095), age: 0, lasts: rng.range(5, 9), phase: rng.range(0, 7), drift: rng.range(-0.1, 0.1),
    });
  }

  private pop(bubble: Bubble, quiet = false): void {
    bubble.age = Infinity;
    this.world.puffs.spawn(bubble.at, { color: '#dff3ff', count: 7, size: 0.011, lasts: 0.45, speed: 0.5, up: 0.25, gravity: 1.2, spread: 0.04 });
    if (!quiet) this.world.voice.pop();
  }

  private draw(): void {
    this.bubbles.forEach((b, i) => {
      const wobble = 1 + Math.sin(this.time * 5 + b.phase) * 0.05;
      const size = b.size * Math.min(1, b.age * 4);
      this.mesh.setMatrixAt(i, matrix.compose(b.at, still, scale.set(size * wobble, size / wobble, 1)));
    });
    this.mesh.count = this.bubbles.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A thin film: rainbow at the rim, almost nothing in the middle, two highlights. */
export const film = () => paintTexture(128, (ctx) => {
  const rim = ctx.createRadialGradient(64, 64, 20, 64, 64, 62);
  for (const [at, color] of [[0, 'rgb(255 255 255 / 0.06)'], [0.6, 'rgb(214 240 255 / 0.2)'], [0.78, 'rgb(255 205 236 / 0.42)'], [0.89, 'rgb(190 226 255 / 0.7)'], [0.96, 'rgb(255 255 255 / 0.95)'], [1, 'rgb(255 255 255 / 0)']] as const) rim.addColorStop(at, color);
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgb(255 255 255 / 0.92)';
  for (const [x, y, w, h] of [[42, 84, 11, 7], [84, 40, 5, 4]] as const) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
});

const matrix = new Matrix4();
const still = new Quaternion();
const scale = new Vector3();
const spot = new Vector3();
