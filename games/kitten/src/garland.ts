import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, type Mesh, MeshBasicMaterial, type Object3D, Points, PointsMaterial } from 'three';
import { DUSK_ORDER } from './dusk.ts';
import { ROOMS, type RoomId, roomX } from './sim/home.ts';
import { paintTexture } from './textures.ts';

/** Like in the model, see tools/home/extra.py. */
const SPAN = 0.825;
const SPANS = 4;
const BULBS = ['#ffd76a', '#ff9f8d', '#fff1c4', '#a9dccb', '#cdb9ea'].map((c) => new Color(c));

const RAIL = { width: 3.26, count: 30 };
const RAIL_BULBS = ['#ff7f7a', '#ffd05a', '#7fd0a8', '#8fb8f0', '#f59fd0'].map((c) => new Color(c));

/** Bulbs that shine and twinkle in the evening. `at` holds their places. */
class Twinkle {
  readonly halos: Points;
  private readonly bulbs = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true });
  private readonly colors: readonly Color[];
  private time = 0;

  constructor(model: Object3D, at: number[], colors: readonly Color[]) {
    this.colors = colors;
    const glass = model.getObjectByName('glow') as Mesh | undefined;
    if (glass) {
      glass.material = this.bulbs;
      glass.renderOrder = DUSK_ORDER + 1;
    }
    const spots = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setAttribute('color', new Float32BufferAttribute(at.length, 3));
    this.halos = new Points(spots, new PointsMaterial({ map: halo(), size: 1.1, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.halos.frustumCulled = false;
    this.halos.renderOrder = DUSK_ORDER + 2;
  }

  /** `night` is 0 in daylight, 1 when lamps shine. */
  update(dt: number, night: number): void {
    this.time += dt;
    this.halos.visible = night > 0.02;
    this.bulbs.color.setScalar(0.78 + 0.22 * night);
    if (!this.halos.visible) return;
    const color = this.halos.geometry.getAttribute('color');
    for (let i = 0; i < color.count; i++) {
      const { r, g, b } = this.colors[i % this.colors.length]!;
      const strength = night * (0.24 + 0.12 * Math.sin(this.time * 1.3 + i * 2.1));
      color.setXYZ(i, r * strength, g * strength, b * strength);
    }
    color.needsUpdate = true;
  }
}

/** On the balcony it hangs from the bar of the awning. */
const hang = (room: RoomId) => (room === 'balcony' ? { y: -0.2, z: 0.6 } : { y: 0, z: 0 });

/** A string of lights: one is bought, all rooms have it. */
export function garland(model: Object3D): Twinkle {
  const copies = ROOMS.filter((room) => room !== 'living').map((room) => {
    const copy = model.clone();
    copy.position.set(roomX(room), hang(room).y, hang(room).z);
    return copy;
  });
  const at: number[] = [];
  for (const room of ROOMS) {
    for (let i = 0; i < SPANS * BULBS.length; i++) {
      const across = (SPAN * (i + 0.5)) / BULBS.length;
      at.push(roomX(room) + across - (SPANS * SPAN) / 2, hang(room).y + 0.27 - 0.26 * Math.abs(Math.sin((across / SPAN) * Math.PI)) ** 0.75, hang(room).z + 0.08);
    }
  }
  const lights = new Twinkle(model, at, BULBS);
  for (const copy of copies) {
    const glass = copy.getObjectByName('glow') as Mesh | undefined;
    if (!glass) continue;
    const { material, renderOrder } = model.getObjectByName('glow') as Mesh;
    Object.assign(glass, { material, renderOrder });
  }
  model.add(new Group().add(...copies, lights.halos));
  return lights;
}

/** The lights on the snowy railing, like in tools/home/balcony.py. */
export function railLights(model: Object3D): Twinkle {
  const at: number[] = [];
  for (let i = 0; i < RAIL.count; i++) {
    const across = (i + 0.5) / RAIL.count - 0.5;
    at.push(across * RAIL.width, 0.8 - 0.07 * Math.abs(Math.sin(across * 4 * Math.PI)), 0.1);
  }
  const lights = new Twinkle(model, at, RAIL_BULBS);
  model.add(lights.halos);
  return lights;
}

/** Warm bulbs under the awning on the balcony, like in tools/home/packs.py. */
const AWNING = { width: 3.26 - 0.1, count: 27 };
const AWNING_BULBS = ['#ffd76a', '#fff1c4', '#ffb35c'].map((c) => new Color(c));

export function awningLights(model: Object3D): Twinkle {
  const at: number[] = [];
  for (let i = 0; i < AWNING.count; i++) {
    const drop = 0.04 + 0.06 * Math.abs(Math.sin((i * Math.PI) / 3));
    at.push(-AWNING.width / 2 + (AWNING.width * i) / (AWNING.count - 1), -drop - 0.026, 0.32);
  }
  const lights = new Twinkle(model, at, AWNING_BULBS);
  model.add(lights.halos);
  return lights;
}

export type { Twinkle };

export const halo = () => paintTexture(64, (ctx) => {
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [stop, alpha] of [[0, 1], [0.25, 0.5], [0.6, 0.12], [1, 0]] as const) fade.addColorStop(stop, `rgb(255 255 255 / ${alpha})`);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
});
