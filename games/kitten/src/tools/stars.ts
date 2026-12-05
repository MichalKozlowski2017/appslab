import { haptics, type Rng } from '@appslab/core';
import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, type Mesh, MeshBasicMaterial, type Object3D, Plane, Points, PointsMaterial, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { discard } from '../discard.ts';
import { halo } from '../garland.ts';
import { tx } from '../locales/index.ts';
import { roomX, WALL_Z } from '../sim/home.ts';
import type { ToySense } from '../sim/mind.ts';
import type { Pointer } from '../stage.ts';
import type { Tool, World } from './tool.ts';

interface Star { group: Group; tail: Points<BufferGeometry, PointsMaterial>; way: Vector3; spin: number; size: number; age: number; color: Color; caught: number }

export const STARS = 24;
const EVERY = 1.5;
const DUSK = 1.6;
const REACH = 0.34;
const TAIL = 14;
const COLORS = ['#ffe08a', '#ffbcd6', '#bfe0ff', '#c4f5d4', '#ffd0a8'];
/** Over the garden, behind the railing. They go out before they reach the hills. */
const SKY = { z: WALL_Z - 0.5, top: 2.75, bottom: 1.25, width: 0.85 };
const AIR = new Plane(new Vector3(0, 0, 1), -SKY.z);

/** Stars fall over the balcony: each one that is caught plays the next note. */
export class FallingStars implements Tool {
  readonly guide = 'stars';
  hint: string = tx.hints.stars;
  readonly seat = { x: 0, z: 0.1 };
  readonly gaze = new Vector3(roomX('balcony'), 1.6, 2);
  done = false;
  private readonly world: World;
  private readonly rng: Rng;
  /** The sky shines on its face. */
  private readonly light = new Vector3(roomX('balcony') + 0.35, 1, 1);
  private model: Object3D | null = null;
  private stars: Star[] = [];
  private fallen = 0;
  private count = 0;
  private time = 0;
  private lamp: boolean | null = null;
  private gone = false;

  constructor(world: World) {
    this.world = world;
    this.rng = world.stage.rng;
    void new GLTFLoader().loadAsync('models/home/wishing-star.glb').then(({ scene }) => (this.model = scene), () => (this.done = true));
  }

  point(kind: 'down' | 'move' | 'up', { ndc }: Pointer): void {
    if (kind === 'up') return;
    const { raycaster, camera } = this.world.stage;
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(AIR, spot)) return;
    const touched = this.stars.find((s) => !s.caught && s.group.position.distanceTo(spot) < REACH);
    if (touched) this.take(touched);
  }

  update(dt: number): ToySense | null {
    const { flat } = this.world;
    this.time += dt;
    if (this.lamp === null) {
      this.lamp = flat.lit;
      flat.lit = false;
      flat.midnight = true;
    }
    if (this.model && this.fallen < STARS && this.time > DUSK + this.fallen * EVERY) this.fall(this.model);
    for (const star of this.stars) this.move(star, dt);
    this.stars = this.stars.filter((star) => {
      const over = star.caught ? star.caught > 0.5 : star.group.position.y < SKY.bottom;
      if (over) discard(star.group);
      return !over;
    });
    const seen = this.stars.find((s) => !s.caught);
    if (seen) this.gaze.set(seen.group.position.x, seen.group.position.y, 1.5);
    flat.torch = this.light;
    if (this.fallen === STARS && !this.stars.length) this.finish();
    return null;
  }

  stop(): void {
    this.gone = true;
    const { flat, hud } = this.world;
    flat.midnight = false;
    flat.torch = null;
    if (this.lamp !== null) {
      flat.lit = this.lamp;
      hud.setOn('lamp', !this.lamp);
    }
    for (const star of this.stars) discard(star.group);
    this.stars = [];
  }

  private fall(model: Object3D): void {
    const { rng } = this;
    const left = this.fallen++ % 2 === 0;
    const color = COLORS[this.fallen % COLORS.length]!;
    const group = new Group();
    const body = model.clone();
    body.traverse((o) => {
      const mesh = o as Mesh<BufferGeometry, MeshBasicMaterial>;
      if (!mesh.isMesh) return;
      mesh.geometry = mesh.geometry.clone();
      mesh.material = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    });
    const places = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(TAIL * 3, 3)).setAttribute('color', new Float32BufferAttribute(TAIL * 3, 3));
    const tail = new Points(places, new PointsMaterial({ map: halo(), size: 0.6, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    tail.frustumCulled = false;
    group.add(body, tail);
    const across = rng.range(0.25, 1) * SKY.width * (left ? -1 : 1);
    group.position.set(roomX('balcony') + across, SKY.top + 0.2, SKY.z);
    this.world.stage.scene.add(group);
    const way = new Vector3(rng.range(0.14, 0.4) * (left ? 1 : -1), -rng.range(0.42, 0.62), 0);
    this.stars.push({ group, tail, way, spin: rng.range(0.5, 1.1) * (left ? -1 : 1), size: rng.range(0.85, 1.15), age: 0, color: new Color(color), caught: 0 });
  }

  private move(star: Star, dt: number): void {
    const { group, tail, way, color } = star;
    star.age += dt;
    if (star.caught) star.caught += dt;
    else group.position.addScaledVector(way, dt);
    const [body] = group.children as [Object3D];
    body.rotation.z = Math.sin(star.age * star.spin * 2) * 0.35;
    // It goes out over the hills, or flashes when it is caught.
    const low = Math.min(1, (group.position.y - SKY.bottom) / 0.3);
    const size = star.caught ? (1 + star.caught * 2.4) * Math.max(0, 1 - star.caught * 2) : low;
    body.scale.setScalar(Math.max(0.001, size * star.size));
    const { position, color: shine } = tail.geometry.attributes as { position: Float32BufferAttribute; color: Float32BufferAttribute };
    for (let i = 0; i < TAIL; i++) {
      const back = (i / TAIL) * 1.2;
      const angle = (i / TAIL) * Math.PI * 2;
      const burst = 0.12 + 0.75 * Math.sqrt(star.caught);
      if (star.caught) position.setXYZ(i, Math.cos(angle) * burst, Math.sin(angle) * burst, 0.05);
      else position.setXYZ(i, -way.x * back, -way.y * back, -0.06);
      const glow = star.caught ? Math.max(0, 1 - star.caught * 2) : (1 - i / TAIL) ** 1.5 * 0.8 * Math.max(0, size);
      shine.setXYZ(i, color.r * glow, color.g * glow, color.b * glow);
    }
    position.needsUpdate = shine.needsUpdate = true;
  }

  private take(star: Star): void {
    const { voice, hearts, kitten } = this.world;
    star.caught = 0.001;
    voice.note(this.count++ % 8);
    this.hint = tx.starsCaught(this.count);
    haptics.tap();
    if (this.count % 4 === 0) hearts.spawn(kitten.headPoint());
  }

  private finish(): void {
    if (this.done || this.gone) return;
    this.done = true;
    const { hearts, kitten, voice, hud } = this.world;
    hud.say(tx.starsOver, tx.starsCaught(this.count), 5);
    for (let i = 0; i < 4; i++) hearts.spawn(kitten.headPoint());
    voice.jingle();
  }
}

const spot = new Vector3();
