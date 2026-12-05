import { clamp, damp, haptics } from '@appslab/core';
import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, type Object3D, Plane, Points, PointsMaterial, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { discard } from '../discard.ts';
import { halo } from '../garland.ts';
import { tx } from '../locales/index.ts';
import type { ToySense } from '../sim/mind.ts';
import type { Pointer } from '../stage.ts';
import { TOY_Z } from '../toys.ts';
import type { Tool, World } from './tool.ts';

interface Fly { at: Vector3; v: Vector3; phase: number; leaves: number }

export const FLIES = 25;
/** Seconds: the lights go out, the swarm flies, it goes home to the jar. */
const DUSK = 0.9;
const EVENING = 45;
const HOME = 2.4;
const COLORS = ['#ffe27a', '#fff3b0', '#d8f58a'].map((c) => new Color(c));
const AIR = new Plane(new Vector3(0, 0, 1), -TOY_Z);

/** A jar of fireflies: it gets dark, they follow the finger, and the kitten follows them. */
export class Fireflies implements Tool {
  readonly guide = 'fireflies';
  readonly hint = tx.hints.fireflies;
  done = false;
  private readonly world: World;
  private readonly group = new Group();
  private readonly glow: Points<BufferGeometry, PointsMaterial>;
  private readonly flies: Fly[];
  private readonly jar = new Vector3();
  private readonly goal = new Vector3();
  private readonly middle = new Vector3();
  private held = false;
  /** Where it caught the last one, until it lets go. */
  private caught: ToySense | null = null;
  private speed = 0;
  private time = 0;
  /** Was the lamp on before? Null until the jar is opened. */
  private lamp: boolean | null = null;
  private gone = false;

  constructor(world: World) {
    this.world = world;
    const { rng, scene } = world.stage;
    this.jar.set(world.mind.base + 0.72, 0.2, 0.34);
    this.goal.set(world.mind.base + 0.2, 1.1, TOY_Z);
    this.middle.copy(this.jar);
    this.flies = Array.from({ length: FLIES }, (_, i) => ({ at: this.jar.clone(), v: new Vector3(), phase: rng.range(0, 20), leaves: DUSK + i * 0.07 }));
    const places = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(FLIES * 3, 3)).setAttribute('color', new Float32BufferAttribute(FLIES * 3, 3));
    const light = { map: halo(), vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false } as const;
    this.glow = new Points(places, new PointsMaterial({ ...light, size: 0.46 }));
    const cores = new Points(places, new PointsMaterial({ ...light, size: 0.12 }));
    this.glow.frustumCulled = cores.frustumCulled = false;
    this.glow.renderOrder = cores.renderOrder = 3;
    this.group.add(this.glow, cores);
    scene.add(this.group);
    void new GLTFLoader().loadAsync('models/home/firefly-jar.glb').then(({ scene: jar }) => this.stand(jar), () => {});
  }

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    this.held = kind !== 'up';
    const { raycaster, camera } = this.world.stage;
    raycaster.setFromCamera(ndc, camera);
    if (!this.held || !raycaster.ray.intersectPlane(AIR, spot)) return;
    const { base } = this.world.mind;
    this.goal.set(clamp(spot.x, base - 0.75, base + 0.75), clamp(spot.y + 0.1, 0.2, 1.35), TOY_Z);
  }

  update(dt: number): ToySense | null {
    const { mind, flat, hearts, kitten, voice } = this.world;
    const before = this.time;
    this.time += dt;
    if (this.lamp === null) {
      this.lamp = flat.lit;
      flat.lit = false;
    }
    if (before < DUSK && this.time >= DUSK) {
      flat.midnight = true;
      voice.jingle();
    }
    const late = this.time > DUSK + EVENING;
    if (this.time > DUSK + EVENING + HOME) this.done = true;
    if (!this.held && !late) this.goal.set(mind.base + Math.sin(this.time * 0.45) * 0.42, 1.12 + Math.sin(this.time * 0.8) * 0.12, TOY_Z);
    if (late) this.goal.copy(this.jar);
    if (!mind.holding) this.caught = null;
    else if (!this.caught) {
      const { x, y } = this.middle;
      this.caught = { x, y, z: TOY_Z, speed: 0.5 };
      this.scatter();
      hearts.spawn(kitten.headPoint());
      haptics.tap();
      voice.jingle();
    }
    const from = spot.copy(this.middle);
    this.fly(dt, late);
    this.speed = damp(this.speed, from.distanceTo(this.middle) / Math.max(dt, 1e-3), 6, dt);
    flat.torch = this.middle;
    if (this.caught) return this.caught;
    if (late || this.time < DUSK + 1.5) return null;
    return { x: this.middle.x, y: this.middle.y - 0.08, z: TOY_Z, speed: Math.max(0.25, this.speed) };
  }

  stop(): void {
    this.gone = true;
    const { flat, hud } = this.world;
    flat.torch = null;
    flat.midnight = false;
    if (this.lamp !== null) {
      flat.lit = this.lamp;
      hud.setOn('lamp', !this.lamp);
    }
    discard(this.group);
  }

  private stand(jar: Object3D): void {
    if (this.gone) return;
    jar.position.set(this.jar.x, 0.03, this.jar.z);
    jar.traverse((o) => (o.castShadow = true));
    this.group.add(jar);
  }

  private fly(dt: number, late: boolean): void {
    const { position, color } = this.glow.geometry.attributes as { position: Float32BufferAttribute; color: Float32BufferAttribute };
    const sum = spotted.set(0, 0, 0);
    let out = 0;
    this.flies.forEach((fly, i) => {
      const { at, v, phase } = fly;
      const t = this.time + phase;
      const away = this.time > fly.leaves;
      if (away) {
        // Each has its own way round the middle.
        const wide = late ? 0.02 : 0.2 + 0.1 * Math.sin(phase * 3);
        aim.set(Math.sin(t * 1.3 + i) * wide, Math.cos(t * 1.7 + phase) * wide * 0.8, Math.sin(t * 1.1 + phase * 2) * wide * 0.7).add(this.goal).sub(at);
        v.addScaledVector(aim, dt * (6 + (i % 5) * 1.6)).multiplyScalar(Math.exp(-dt * 3.2));
        at.addScaledVector(v, dt);
        sum.add(at);
        out++;
      }
      position.setXYZ(i, at.x, at.y, at.z);
      const home = late && at.distanceTo(this.jar) < 0.12;
      const shine = away && !home ? 0.55 + 0.45 * Math.sin(t * 2.6) : 0;
      const { r, g, b } = COLORS[i % COLORS.length]!;
      color.setXYZ(i, r * shine, g * shine, b * shine);
    });
    if (out) this.middle.copy(sum.divideScalar(out));
    position.needsUpdate = color.needsUpdate = true;
  }

  private scatter(): void {
    for (const { at, v } of this.flies) v.add(aim.copy(at).sub(this.middle).normalize().multiplyScalar(1.6));
  }
}

const spot = new Vector3();
const spotted = new Vector3();
const aim = new Vector3();
