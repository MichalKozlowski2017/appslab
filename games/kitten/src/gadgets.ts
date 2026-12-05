import { damp } from '@appslab/core';
import { type Mesh, type MeshStandardMaterial, type Object3D, PointLight, type Scene, Vector3 } from 'three';
import { DUSK_ORDER } from './dusk.ts';

interface Moving { name: string; part: Object3D; home: Vector3; phase: number }

const TURN = Math.PI * 2;
const LAMPS: ReadonlySet<string> = new Set(['shade', 'glow']);
const MOVING: ReadonlySet<string> = new Set(['drum', 'pompom', 'fish1', 'fish2', 'hour', 'minute', 'tail', 'stream', 'flies', 'mobile']);
/** These hang from the ceiling and only glow: the room has its light from them anyway. */
export const CEILING: Readonly<Record<string, string>> = { pendant: '#ffcf7a', lampion: '#ffcf7a', bubbles: '#ffe3b8', 'moon-mobile': '#a87a2c' };
const LAMP_LIGHT = 0.8;
const TORCH_LIGHT = 1.1;

/** Parts of the furniture that move by themselves: fish, clock hands, the drum of the washer, lamps at dusk. */
export class Gadgets {
  private readonly moving = new Map<string, Moving[]>();
  private readonly lamps = new Map<string, Mesh>();
  private readonly light = new PointLight('#ffb765', 0, 3.4, 1.4);
  private readonly keys: { part: Object3D; down: number }[] = [];
  /** Carries the light of the lamp away from it. */
  torch: Vector3 | null = null;
  private time = 0;
  private hour = 0;

  constructor(scene: Scene) {
    scene.add(this.light);
  }

  /** `id` is the place of the furniture: a new piece there replaces the parts of the old one. */
  add(id: string, model: Object3D): void {
    const parts: Moving[] = [];
    this.lamps.delete(id);
    if (model.getObjectByName('key1')) this.keys.length = 0;
    model.traverse((part) => {
      if (MOVING.has(part.name)) parts.push({ name: part.name, part, home: part.position.clone(), phase: parts.length * 2.3 });
      if (LAMPS.has(part.name)) this.lamps.set(id, part as Mesh);
      if (part.name.startsWith('key')) this.keys.push({ part, down: 0 });
    });
    this.moving.set(id, parts);
    const shade = this.lamps.get(id);
    shade?.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.material = (mesh.material as MeshStandardMaterial).clone();
      if (!CEILING[id]) return;
      // After the dusk, which would put the lamp out.
      mesh.material.transparent = true;
      mesh.renderOrder = DUSK_ORDER + 1;
    });
  }

  setHour(now: Date): void {
    this.hour = now.getHours() + now.getMinutes() / 60;
  }

  /** A paw on the piano. Counted from the left. */
  press(key: number): void {
    if (this.keys[key]) this.keys[key].down = 1;
  }

  /** `night` is 0 in daylight, 1 when the lamps should glow. `x` is where the player looks. */
  update(dt: number, night: number, x: number): void {
    this.time += dt;
    for (const parts of this.moving.values()) for (const m of parts) this.move(m, dt);
    for (const key of this.keys) {
      key.down = damp(key.down, 0, 7, dt);
      key.part.rotation.x = key.down * 0.16;
    }
    let nearest = Infinity;
    for (const [id, lamp] of this.lamps) {
      let shown = true;
      lamp.traverseAncestors((o) => (shown &&= o.visible));
      lamp.traverse((o) => {
        const mesh = o as Mesh;
        if (mesh.isMesh) (mesh.material as MeshStandardMaterial).emissive.set(CEILING[id] ?? '#ffa74a').multiplyScalar(night * (CEILING[id] ? 1 : id === 'railing' ? 0.75 : 0.3));
      });
      if (!shown || CEILING[id]) continue;
      lamp.getWorldPosition(at);
      if (Math.abs(at.x - x) >= nearest) continue;
      nearest = Math.abs(at.x - x);
      this.light.position.set(at.x, at.y + 0.05, at.z + 0.34);
    }
    if (this.torch) {
      this.light.position.copy(this.torch);
      this.light.intensity = damp(this.light.intensity, TORCH_LIGHT, 2, dt);
      return;
    }
    const here = Math.max(0, 1 - Math.max(0, nearest - 1.4) / 0.8);
    this.light.intensity = damp(this.light.intensity, LAMP_LIGHT * night * here, 4, dt);
  }

  private move({ name, part, home, phase }: Moving, dt: number): void {
    const t = this.time + phase;
    switch (name) {
      case 'drum':
        part.rotation.z -= dt * 2.4;
        return;
      case 'pompom':
      case 'tail':
        part.rotation.z = Math.sin(t * 1.7) * 0.14;
        return;
      case 'hour':
        part.rotation.z = (-this.hour / 12) * TURN;
        return;
      case 'minute':
        part.rotation.z = -(this.hour % 1) * TURN;
        return;
      case 'stream':
        part.scale.y = 1 + Math.sin(t * 13) * 0.05;
        return;
      case 'flies':
        part.rotation.y += dt * 3;
        return;
      case 'mobile':
        part.rotation.y += dt * 0.25;
        return;
      default: {
        // Fish swim round the bowl.
        const way = name === 'fish1' ? 1 : -1;
        const angle = t * 0.7 * way;
        part.position.set(Math.cos(angle) * 0.1, home.y + Math.sin(t * 1.3) * 0.02, Math.sin(angle) * 0.1);
        part.rotation.y = -angle - (way * Math.PI) / 2;
      }
    }
  }
}

const at = new Vector3();
