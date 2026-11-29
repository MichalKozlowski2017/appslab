/**
 * Game art: the cartoon3d style made in Flux and prepared by scripts/art.sh into
 * public/art/<style>/<group>/<item>.webp|jpg (groups: prod, dish, npc, up, misc, bg). Missing art falls back to
 * emoji, and playtests can force the emoji placeholders with ?style=emoji.
 */
import { Assets, Container, Sprite, type Texture } from 'pixi.js';
import type { Game, View } from '@funfactory/kit2d';
import { C, emoji } from './ui.ts';
import { Graphics } from 'pixi.js';

export const ART_STYLES = ['emoji', 'cartoon3d'] as const;
export const DEFAULT_STYLE: ArtStyle = 'cartoon3d';
export type ArtStyle = (typeof ART_STYLES)[number];

type Manifest = Record<string, Record<string, string[]>>;
let manifest: Manifest = {};
let style: ArtStyle = 'emoji';
const textures = new Map<string, Texture>();
let loadedUrls: string[] = [];
/** The previous style's files: released only after the screen that shows them is gone (releaseStale). */
let stale: string[] = [];

const url = (s: string, group: string, item: string) => `${import.meta.env.BASE_URL}art/${s}/${group}/${item}.${group === 'bg' ? 'jpg' : 'webp'}`;

export async function loadManifest(): Promise<void> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}art/manifest.json`, { cache: 'no-cache' });
    if (res.ok) manifest = (await res.json()) as Manifest;
  } catch {
    manifest = {};
  }
}

/** Styles that have at least some art, plus emoji. */
export function availableStyles(): ArtStyle[] {
  return ART_STYLES.filter((s) => s === 'emoji' || Object.keys(manifest[s] ?? {}).length > 0);
}

export const currentStyle = (): ArtStyle => style;

/** Switches the style and loads all of its textures. Call releaseStale() once the old screen is gone. */
export async function setStyle(next: string): Promise<void> {
  const s = (ART_STYLES as readonly string[]).includes(next) ? (next as ArtStyle) : 'emoji';
  stale.push(...loadedUrls);
  textures.clear();
  loadedUrls = [];
  style = s;
  if (s === 'emoji') return;
  const jobs: Promise<void>[] = [];
  for (const [group, items] of Object.entries(manifest[s] ?? {})) {
    for (const item of items) {
      const u = url(s, group, item);
      loadedUrls.push(u);
      jobs.push(
        Assets.load<Texture>(u)
          .then((t) => void textures.set(`${group}/${item}`, t))
          .catch(() => undefined),
      );
    }
  }
  await Promise.all(jobs);
}

/** Frees the previous style's textures (nothing on screen may still use them). */
export async function releaseStale(): Promise<void> {
  const urls = stale.filter((u) => !loadedUrls.includes(u));
  stale = [];
  if (urls.length) await Assets.unload(urls).catch(() => undefined);
}

export function artTexture(group: string, item: string): Texture | null {
  return textures.get(`${group}/${item}`) ?? null;
}

/** The art for an item, fitted into a `size` box (centred), or its emoji when the style has none. */
export function artIcon(game: Game, group: string, item: string, size: number, fallback: string): Container {
  const t = artTexture(group, item);
  if (!t) return emoji(game, fallback, size * 0.8);
  const s = new Sprite(t);
  s.anchor.set(0.5);
  const k = size / Math.max(t.width, t.height);
  s.scale.set(k);
  return s;
}

/**
 * A full-screen background picture (cover fit) under a soft cream veil, so the UI on top stays readable.
 * Empty when the style has no picture for `key`.
 */
export class Backdrop extends Container {
  private readonly sprite: Sprite | null;
  private readonly veil = new Graphics();
  private readonly strength: number;

  constructor(key: string, strength = 0.55) {
    super();
    const t = artTexture('bg', key);
    this.strength = strength;
    this.sprite = t ? new Sprite(t) : null;
    if (this.sprite) {
      this.sprite.anchor.set(0.5);
      this.addChild(this.sprite, this.veil);
    }
  }

  layout(view: View): void {
    if (!this.sprite) return;
    const t = this.sprite.texture;
    const k = Math.max(view.width / t.width, view.height / t.height);
    this.sprite.scale.set(k);
    this.sprite.position.set(view.width / 2, view.height / 2);
    this.veil.clear().rect(0, 0, view.width, view.height).fill({ color: C.bg, alpha: this.strength });
  }
}
