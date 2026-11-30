import type { Sprite, Texture } from 'pixi.js';

/**
 * A coarse copy of a texture's alpha, for touches on irregular pictures: a tap on the transparent corner of a
 * sprite should reach the object behind it, as in a hidden object scene. Built once per texture (cached).
 */
export class AlphaMask {
  readonly w: number;
  readonly h: number;
  private readonly alpha: Uint8Array;

  constructor(w: number, h: number, alpha: Uint8Array) {
    this.w = w;
    this.h = h;
    this.alpha = alpha;
  }

  /** True where the picture is opaque enough; `u`, `v` across the texture frame, 0..1. */
  at(u: number, v: number): boolean {
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return false;
    return this.alpha[Math.floor(v * this.h) * this.w + Math.floor(u * this.w)]! > 0;
  }

  /** Is a point (in the sprite's parent space or global, see `toLocal`) on an opaque pixel of the sprite? */
  hits(sprite: Sprite, local: { x: number; y: number }): boolean {
    const t = sprite.texture;
    const u = (local.x + sprite.anchor.x * t.width) / t.width;
    const v = (local.y + sprite.anchor.y * t.height) / t.height;
    return this.at(u, v);
  }
}

const cache = new WeakMap<Texture, AlphaMask | null>();

/**
 * The alpha mask of a texture at `res` cells on its longer side (null when the pixels cannot be read, e.g. a
 * texture without an image source; callers then fall back to the bounding box).
 */
export function alphaMask(texture: Texture, res = 64, threshold = 40): AlphaMask | null {
  if (cache.has(texture)) return cache.get(texture)!;
  let mask: AlphaMask | null = null;
  try {
    const source = texture.source.resource as CanvasImageSource | undefined;
    const f = texture.frame;
    const k = res / Math.max(f.width, f.height);
    const w = Math.max(1, Math.round(f.width * k));
    const h = Math.max(1, Math.round(f.height * k));
    if (source && typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(source, f.x, f.y, f.width, f.height, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        const alpha = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) alpha[i] = data[i * 4 + 3]! > threshold ? 1 : 0;
        mask = new AlphaMask(w, h, alpha);
      }
    }
  } catch {
    mask = null;
  }
  cache.set(texture, mask);
  return mask;
}
