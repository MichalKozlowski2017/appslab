import type { Rng } from '@appslab/core';
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, NormalBlending, Points, PointsMaterial } from 'three';
import type { Falling } from './sim/weather.ts';
import { halo } from './garland.ts';
import { paintTexture } from './textures.ts';

/** The glass of a window, see `windowView` in flat.ts. */
const PANE = { x: 0.6, y: 0.7, count: 46 };
/** `size` is in three.js units for points: about 3.7 times the real size with this camera. */
const LOOKS: Record<Falling, { color: string; size: number; speed: number; sway: number; opacity: number; share: number }> = {
  snow: { color: '#ffffff', size: 0.15, speed: 0.16, sway: 0.06, opacity: 0.95, share: 1 },
  rain: { color: '#dceaf6', size: 0.6, speed: 2.1, sway: 0, opacity: 0.6, share: 1 },
  leaves: { color: '#f08a3c', size: 0.2, speed: 0.13, sway: 0.16, opacity: 0.95, share: 0.3 },
  petals: { color: '#ff9dbd', size: 0.22, speed: 0.1, sway: 0.18, opacity: 0.95, share: 0.4 },
  fireflies: { color: '#ffbe30', size: 0.42, speed: 0, sway: 0.2, opacity: 1, share: 0.4 },
};

/** Snow, rain, leaves, petals or fireflies outside. Each window is the middle of its pane, `half` is half of its size. */
export class Precipitation {
  readonly points: Points<BufferGeometry, PointsMaterial>;
  private readonly home: [x: number, y: number, speed: number, phase: number][] = [];
  private readonly windows: readonly [x: number, y: number, z: number][];
  private readonly maps = { snow: flake(), rain: drop(), leaves: leaf(), petals: leaf(), fireflies: halo() };
  private readonly half: typeof PANE;
  private kind: Falling | null = null;
  private time = 0;

  constructor(rng: Rng, windows: readonly [x: number, y: number, z: number][], half = PANE) {
    this.windows = windows;
    this.half = half;
    for (let i = 0; i < half.count; i++) this.home.push([rng.range(-half.x, half.x), rng.range(0, half.y * 2), rng.range(0.7, 1.3), rng.range(0, 7)]);
    const spots = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(half.count * windows.length * 3, 3));
    spots.setAttribute('color', new Float32BufferAttribute(new Array(half.count * windows.length * 3).fill(1), 3));
    this.points = new Points(spots, new PointsMaterial({ transparent: true, depthWrite: false, vertexColors: true }));
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  get raining(): boolean {
    return this.kind === 'rain';
  }

  set falling(kind: Falling | null) {
    if (kind === this.kind) return;
    this.kind = kind;
    this.points.visible = kind !== null;
    if (!kind) return;
    const { color, size, opacity, share } = LOOKS[kind];
    const { material, geometry } = this.points;
    material.color.set(color);
    Object.assign(material, { size, opacity, map: this.maps[kind], blending: kind === 'fireflies' ? AdditiveBlending : NormalBlending });
    if (kind !== 'fireflies') this.shine(() => 1);
    geometry.setDrawRange(0, Math.round(this.half.count * share) * this.windows.length);
  }

  update(dt: number): void {
    if (!this.kind) return;
    this.time += dt;
    const { speed, sway } = LOOKS[this.kind];
    const { half } = this;
    const at = this.points.geometry.getAttribute('position');
    let spot = 0;
    for (const [x, y, pace, phase] of this.home) {
      // Fireflies hover over the meadow.
      const fallen = this.kind === 'fireflies' ? half.y * 0.95 + y * 0.45 + Math.sin(this.time * 0.6 + phase * 2) * 0.06 : (y + this.time * speed * pace) % (half.y * 2);
      const side = Math.max(-half.x, Math.min(half.x, x + Math.sin(this.time * 0.9 + phase) * sway));
      for (const [wx, wy, wz] of this.windows) at.setXYZ(spot++, wx + side, wy + half.y - fallen, wz);
    }
    at.needsUpdate = true;
    if (this.kind === 'fireflies') this.shine((phase) => Math.max(0, Math.sin(this.time * 1.1 + phase * 3)));
  }

  private shine(light: (phase: number) => number): void {
    const color = this.points.geometry.getAttribute('color');
    let spot = 0;
    for (const [, , , phase] of this.home) {
      const l = light(phase);
      for (let i = 0; i < this.windows.length; i++) color.setXYZ(spot++, l, l, l);
    }
    color.needsUpdate = true;
  }
}

const flake = () => paintTexture(32, (ctx) => {
  const soft = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
  soft.addColorStop(0, '#ffffff');
  soft.addColorStop(0.55, '#ffffff');
  soft.addColorStop(1, 'rgb(255 255 255 / 0)');
  ctx.fillStyle = soft;
  ctx.fillRect(0, 0, 32, 32);
});

const drop = () => paintTexture(64, (ctx) => {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(31, 4, 2, 56);
});

const leaf = () => paintTexture(32, (ctx) => {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(16, 16, 14, 6, 0.7, 0, Math.PI * 2);
  ctx.fill();
});
