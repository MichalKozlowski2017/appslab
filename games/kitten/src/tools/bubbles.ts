import { clamp, damp, haptics, type Rng, Spring } from '@appslab/core';
import { DoubleSide, InstancedMesh, Matrix4, MeshBasicMaterial, Plane, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { DUSK_ORDER } from '../dusk.ts';
import { discard } from '../discard.ts';
import { tx } from '../locales/index.ts';
import { MIDDLE } from '../sim/acrobat.ts';
import type { ToySense } from '../sim/mind.ts';
import type { Pointer } from '../stage.ts';
import { paintTexture } from '../textures.ts';
import { TOY_Z } from '../toys.ts';
import type { Shot, Tool, World } from './tool.ts';

interface Bubble { at: Vector3; size: number; age: number; lasts: number; phase: number; drift: number }

const MOST = 26;
const EVERY = 0.16;
/** The one at the finger grows from here, in that many seconds. From `CABIN` on the kitten fits in. */
const GROWS = { from: 0.04, to: 0.4, seconds: 1.9 };
const CABIN = 0.3;
/** With the kitten inside. */
const FULL = 0.6;
/** A finger that moves faster blows many small ones instead. */
const STREAM = 1.4;
/** Where the kitten can fly, and for how long. */
const SKY = { side: 0.62, low: 0.75, high: 2.05, seconds: 14 };
const AIR = new Plane(new Vector3(0, 0, 1), -TOY_Z);
/** Behind the film. */
const RIDE_Z = TOY_Z - 0.42;

/** The kitten flies about in its own bubble. */
interface Flight { bubble: Bubble; vx: number; vy: number; roll: number; time: number; /** The kitten is on its way, and then inside. */ called: boolean; aboard: boolean }

/** Soap bubbles come out of the finger, and the kitten wants every one of them. Into a big one it gets in. */
export class Bubbles implements Tool {
  readonly guide = 'bubbles';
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
  readonly shot: Shot;
  /** The one that grows at the finger. */
  private grown: Bubble | null = null;
  private flight: Flight | null = null;
  private readonly squash = new Spring(0, 140, 6);
  /** The finger: where it is, how fast, and whether it pushes the kitten's bubble. */
  private readonly finger = new Vector3();
  private readonly last = new Vector3();
  private pace = 0;
  private pushing = false;
  private pressed = 0;
  private moved = 0;

  constructor(world: World) {
    this.world = world;
    this.shot = { x: world.mind.base, y: 1.08, z: -0.2, width: 2.15, tilt: 0.12 };
    this.rng = world.stage.rng;
    this.mesh = new InstancedMesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ map: film(), transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false }), MOST);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = DUSK_ORDER + 3;
    world.stage.scene.add(this.mesh);
    // A first few show what it does.
    this.from.set(world.mind.base + 0.35, 0.75, TOY_Z);
    for (let i = 0; i < 4; i++) this.blow();
  }

  get hint(): string {
    return this.flight?.aboard ? tx.hints.flight : tx.hints.bubbles;
  }

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    const { raycaster, camera } = this.world.stage;
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(AIR, spot)) return;
    const { finger, flight } = this;
    if (kind === 'down') {
      finger.copy(spot);
      this.last.copy(spot);
      this.pressed = this.moved = this.pace = 0;
      this.pushing = flight !== null && Math.hypot(spot.x - flight.bubble.at.x, spot.y - flight.bubble.at.y) < FULL * 1.15;
      this.blowing = !this.pushing;
      if (this.pushing) return this.squash.kick(-2);
      const touched = this.bubbles.find((b) => Math.hypot(b.at.x - spot.x, b.at.y - spot.y) < b.size + 0.05);
      if (touched) this.pop(touched);
    }
    this.moved += Math.hypot(spot.x - finger.x, spot.y - finger.y);
    finger.copy(spot);
    this.from.copy(spot).y += 0.16;
    if (kind !== 'up') return;
    this.blowing = false;
    if (!this.pushing) return this.letFly();
    this.pushing = false;
    if (this.pressed < 0.3 && this.moved < 0.12) this.burst();
  }

  update(dt: number): ToySense | null {
    const { mind } = this.world;
    this.time += dt;
    this.nextIn -= dt;
    this.pressed += dt;
    this.pace = damp(this.pace, this.finger.distanceTo(this.last) / Math.max(dt, 1e-3), 12, dt);
    if (this.blowing) this.inflate(dt);
    if (this.flight) this.fly(dt, this.flight);
    this.last.copy(this.finger);
    this.bubbles = this.bubbles.filter((b) => b.age < Infinity);
    for (const b of this.bubbles) {
      b.age += dt;
      if (b === this.grown || b === this.flight?.bubble) continue;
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
    this.draw(dt);
    if (this.flight || mind.flying) return null;
    if (!mind.holding) this.caught = null;
    if (this.caught) return this.caught;
    if (!this.prey || !this.bubbles.includes(this.prey)) {
      this.prey = this.bubbles.reduce<Bubble | null>((best, b) => (b !== this.grown && b.at.y < 1.25 && (!best || Math.abs(b.at.x - mind.pos.x) < Math.abs(best.at.x - mind.pos.x)) ? b : best), null);
    }
    const { prey } = this;
    return prey && { x: prey.at.x, y: prey.at.y, z: TOY_Z, speed: 0.5 };
  }

  stop(): void {
    if (this.flight?.called) this.world.mind.release(1);
    discard(this.mesh);
    this.mesh.dispose();
  }

  /** One bubble grows at a finger that waits, small ones stream from a finger that runs. */
  private inflate(dt: number): void {
    const { grown, from } = this;
    const { base } = this.world.mind;
    if (grown) {
      const { size } = grown;
      grown.size = Math.min(GROWS.to, size + ((GROWS.to - GROWS.from) / GROWS.seconds) * dt);
      grown.at.x = damp(grown.at.x, clamp(from.x, base - 0.7, base + 0.7), 14, dt);
      grown.at.y = damp(grown.at.y, from.y + grown.size, 14, dt);
      grown.age = 1;
      if (Math.floor(size * 25) === Math.floor(grown.size * 25)) return;
      haptics.tap();
      if (size < CABIN && grown.size >= CABIN) this.world.voice.trill();
      return;
    }
    if (this.pace > STREAM) {
      if (this.nextIn > 0) return;
      this.nextIn = EVERY;
      this.blow();
      return;
    }
    if (this.pressed < 0.12) return;
    const bubble = this.blow();
    if (!bubble) return;
    bubble.size = GROWS.from;
    this.grown = bubble;
  }

  /** It leaves the finger. The kitten cannot resist a big one. */
  private letFly(): void {
    const { grown, flight } = this;
    this.grown = null;
    // A short tap still gives something.
    if (!grown) {
      if (this.pressed < 0.3 && !flight) for (let i = 0; i < 3; i++) this.blow();
      return;
    }
    grown.age = 0.3;
    if (grown.size < CABIN || flight) return;
    grown.at.y = clamp(grown.at.y, SKY.low, SKY.high - 0.4);
    this.flight = { bubble: grown, vx: 0, vy: 0.25, roll: 0, time: 0, called: false, aboard: false };
    this.prey = null;
  }

  private board(flight: Flight): void {
    const { mind, voice } = this.world;
    if (mind.activity === 'leap') return;
    flight.called = true;
    const { x, y } = flight.bubble.at;
    mind.stunt({ x, y: y - MIDDLE, z: RIDE_Z, height: 0.2, seconds: 0.6, heading: 0, then: () => {
      flight.aboard = true;
      this.squash.kick(6);
      voice.boing();
      haptics.heavy();
      this.fly(0, flight);
    } });
  }

  /** The finger pushes it, the awning sends it back, and after a while it bursts. */
  private fly(dt: number, flight: Flight): void {
    const { world: { mind, flat, voice }, finger, last } = this;
    const { bubble: { at } } = flight;
    if (!flight.called) this.board(flight);
    if (!flight.aboard) return;
    flight.time += dt;
    flight.bubble.size = damp(flight.bubble.size, FULL, 9, dt);
    if (this.pushing && dt > 0) {
      flight.vx += clamp((finger.x - last.x) * 2.2, -1, 1);
      flight.vy += clamp((finger.y - last.y) * 2.2, -1, 1);
    }
    flight.vy += (1.35 - at.y) * 0.35 * dt;
    flight.vx = clamp(damp(flight.vx, Math.sin(this.time * 0.7) * 0.16, 0.7, dt), -3, 3);
    flight.vy = clamp(damp(flight.vy, 0, 0.7, dt), -3, 3);
    at.x += flight.vx * dt;
    at.y += flight.vy * dt;
    for (const [key, v, low, high] of [['x', 'vx', mind.base - SKY.side, mind.base + SKY.side], ['y', 'vy', SKY.low - 0.15, SKY.high]] as const) {
      if (at[key] >= low && at[key] <= high) continue;
      at[key] = clamp(at[key], low, high);
      const hard = Math.abs(flight[v]);
      flight[v] *= -0.7;
      if (hard < 0.5) continue;
      this.squash.kick(-hard * 2.5);
      voice.boing();
      haptics.hit();
      if (key === 'y' && at.y > 1) flat.shake('awning', 0.3);
    }
    flight.roll -= (0.35 + flight.vx * 1.6) * dt;
    const { roll } = flight;
    mind.hang('dangle', { x: at.x + Math.sin(roll) * MIDDLE, y: at.y - Math.cos(roll) * MIDDLE, z: RIDE_Z, roll });
    if (flight.time > SKY.seconds) this.burst();
  }

  /** Down it comes. */
  private burst(): void {
    const { flight, world: { mind, puffs, voice, hearts, kitten } } = this;
    if (!flight?.aboard) return;
    this.flight = null;
    flight.bubble.age = Infinity;
    for (const color of ['#dff3ff', '#ffd3ec', '#ffffff']) puffs.spawn(flight.bubble.at, { color, count: 16, size: 0.02, lasts: 0.7, speed: 1.6, up: 0.5, gravity: 1.2, spread: 0.3 });
    hearts.spawn(kitten.headPoint());
    voice.pop();
    haptics.heavy();
    mind.release(1);
  }

  private blow(): Bubble | null {
    const { rng, bubbles, world } = this;
    if (bubbles.length >= MOST) return null;
    const { base } = world.mind;
    const x = Math.min(base + 0.9, Math.max(base - 0.9, this.from.x));
    const bubble = {
      at: new Vector3(x + rng.range(-0.05, 0.05), this.from.y + rng.range(-0.04, 0.04), TOY_Z + rng.range(-0.08, 0.04)),
      size: rng.range(0.035, 0.095), age: 0, lasts: rng.range(5, 9), phase: rng.range(0, 7), drift: rng.range(-0.1, 0.1),
    };
    bubbles.push(bubble);
    return bubble;
  }

  private pop(bubble: Bubble, quiet = false): void {
    bubble.age = Infinity;
    this.world.puffs.spawn(bubble.at, { color: '#dff3ff', count: 7, size: 0.011, lasts: 0.45, speed: 0.5, up: 0.25, gravity: 1.2, spread: 0.04 });
    if (!quiet) this.world.voice.pop();
  }

  private draw(dt: number): void {
    const squash = this.squash.update(dt);
    this.bubbles.forEach((b, i) => {
      const cabin = b === this.flight?.bubble;
      const wobble = 1 + Math.sin(this.time * 5 + b.phase) * (cabin ? 0.025 : 0.05) + (cabin ? squash * 0.16 : 0);
      const size = b.size * Math.min(1, b.age * 4);
      this.mesh.setMatrixAt(i, matrix.compose(b.at, still, scale.set(size * wobble, size / wobble, 1)));
    });
    this.mesh.count = this.bubbles.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** A thin film: rainbow at the rim, almost nothing in the middle, two highlights. */
export const film = () => paintTexture(256, (ctx) => {
  ctx.scale(2, 2);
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
