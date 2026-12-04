import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, type Mesh, MeshBasicMaterial, type Object3D, Points, PointsMaterial } from 'three';
import { ROOMS, roomX } from './sim/home.ts';
import { paintTexture } from './textures.ts';

/** Like in the model, see tools/home/extra.py. */
const SPAN = 0.825;
const SPANS = 4;
const BULBS = ['#ffd76a', '#ff9f8d', '#fff1c4', '#a9dccb', '#cdb9ea'].map((c) => new Color(c));

/** A string of lights: one is bought, all rooms have it. In the evening the bulbs shine and twinkle. */
export class Garland {
  private readonly halos: Points;
  private readonly bulbs = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private time = 0;

  constructor(model: Object3D) {
    const glass = model.getObjectByName('glow') as Mesh | undefined;
    if (glass) glass.material = this.bulbs;
    const copies = ROOMS.filter((room) => room !== 'living').map((room) => {
      const copy = model.clone();
      copy.position.set(roomX(room), 0, 0);
      return copy;
    });
    const at: number[] = [];
    for (const room of ROOMS) {
      for (let i = 0; i < SPANS * BULBS.length; i++) {
        const across = (SPAN * (i + 0.5)) / BULBS.length;
        at.push(roomX(room) + across - (SPANS * SPAN) / 2, 0.27 - 0.26 * Math.abs(Math.sin((across / SPAN) * Math.PI)) ** 0.75, 0.08);
      }
    }
    const spots = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setAttribute('color', new Float32BufferAttribute(at.length, 3));
    this.halos = new Points(spots, new PointsMaterial({ map: halo(), size: 1.1, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.halos.frustumCulled = false;
    const all = new Group();
    all.add(...copies, this.halos);
    model.add(all);
  }

  /** `night` is 0 in daylight, 1 when lamps shine. */
  update(dt: number, night: number): void {
    this.time += dt;
    this.halos.visible = night > 0.02;
    this.bulbs.color.setScalar(0.78 + 0.22 * night);
    if (!this.halos.visible) return;
    const color = this.halos.geometry.getAttribute('color');
    for (let i = 0; i < color.count; i++) {
      const { r, g, b } = BULBS[i % BULBS.length]!;
      const strength = night * (0.24 + 0.12 * Math.sin(this.time * 1.3 + i * 2.1));
      color.setXYZ(i, r * strength, g * strength, b * strength);
    }
    color.needsUpdate = true;
  }
}

export const halo = () => paintTexture(64, (ctx) => {
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [stop, alpha] of [[0, 1], [0.25, 0.5], [0.6, 0.12], [1, 0]] as const) fade.addColorStop(stop, `rgb(255 255 255 / ${alpha})`);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
});
