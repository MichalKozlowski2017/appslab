import type { Rng } from '@appslab/core';
import { BufferGeometry, Float32BufferAttribute, Points, PointsMaterial } from 'three';
import type { Falling } from './sim/weather.ts';
import { paintTexture } from './textures.ts';

/** The glass of a window, see `windowView` in flat.ts. */
const PANE = { x: 0.6, y: 0.7, count: 46 };
/** `size` is in three.js units for points: about 3.7 times the real size with this camera. */
const LOOKS: Record<Falling, { color: string; size: number; speed: number; sway: number; opacity: number; share: number }> = {
  snow: { color: '#ffffff', size: 0.15, speed: 0.16, sway: 0.06, opacity: 0.95, share: 1 },
  rain: { color: '#dceaf6', size: 0.6, speed: 2.1, sway: 0, opacity: 0.6, share: 1 },
  leaves: { color: '#f08a3c', size: 0.2, speed: 0.13, sway: 0.16, opacity: 0.95, share: 0.3 },
};

/** Snow, rain or leaves outside. Each window is the middle of its pane, `half` is half of its size. */
export class Precipitation {
  readonly points: Points<BufferGeometry, PointsMaterial>;
  private readonly home: [x: number, y: number, speed: number, phase: number][] = [];
  private readonly windows: readonly [x: number, y: number, z: number][];
  private readonly maps = { snow: flake(), rain: drop(), leaves: leaf() };
  private readonly half: typeof PANE;
  private kind: Falling | null = null;
  private time = 0;

  constructor(rng: Rng, windows: readonly [x: number, y: number, z: number][], half = PANE) {
    this.windows = windows;
    this.half = half;
    for (let i = 0; i < half.count; i++) this.home.push([rng.range(-half.x, half.x), rng.range(0, half.y * 2), rng.range(0.7, 1.3), rng.range(0, 7)]);
    const spots = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(half.count * windows.length * 3, 3));
    this.points = new Points(spots, new PointsMaterial({ transparent: true, depthWrite: false }));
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
    Object.assign(material, { size, opacity, map: this.maps[kind] });
    geometry.setDrawRange(0, Math.round(this.half.count * share) * this.windows.length);
  }

  update(dt: number): void {
    if (!this.kind) return;
    this.time += dt;
    const { speed, sway } = LOOKS[this.kind];
    const { half } = this;
    const at = this.points.geometry.getAttribute('position');
    this.home.forEach(([x, y, pace, phase], i) => {
      const fallen = (y + this.time * speed * pace) % (half.y * 2);
      const side = Math.sin(this.time * 0.9 + phase) * sway;
      this.windows.forEach(([wx, wy, wz], w) => at.setXYZ(i * this.windows.length + w, wx + Math.max(-half.x, Math.min(half.x, x + side)), wy + half.y - fallen, wz));
    });
    at.needsUpdate = true;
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
