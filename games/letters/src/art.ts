/**
 * Game art made in Flux (style A: squared notebook, ink, glossy 3D stamps) in public/art/<style>/.
 * Every piece is optional: a missing file falls back to the hand-drawn shapes in code (src/sketch.ts).
 * The default style "sketch" takes only the paper from style A and draws the rest. ?style=a puts the glossy
 * Flux pieces (logo, drum, metal stamps, streak sticker) back into the drawn UI; it is not the old look of
 * 2026-11-30 (buttons, keyboard and frames stay drawn). ?style=plain draws even the paper.
 */
import { Assets, Container, Graphics, Sprite, type Texture, TilingSprite } from 'pixi.js';
import { params } from './data.ts';
import { drawPaper } from './ui.ts';

export type ArtName =
  | 'paper'
  | 'stamp-bronze'
  | 'stamp-silver'
  | 'stamp-gold'
  | 'drum'
  | 'logo'
  | 'sticker-streak'
  | SketchArt;
const NAMES: ArtName[] = ['paper', 'stamp-bronze', 'stamp-silver', 'stamp-gold', 'drum', 'logo', 'sticker-streak'];

/** Pen-and-ink doodles from Flux for the drawn style (public/art/sketch/, 2026-12-01), used in every style but plain. */
export type SketchArt = 'menu-hero' | 'icon-training' | 'icon-list' | 'icon-stats' | 'icon-settings' | 'icon-school' | 'promotion-rosette' | 'empty-list';
const SKETCH: SketchArt[] = ['menu-hero', 'icon-training', 'icon-list', 'icon-stats', 'icon-settings', 'icon-school', 'promotion-rosette', 'empty-list'];

const textures = new Map<ArtName, Texture>();

/** Art style from ?style= (default "sketch"); "plain" draws everything in code. */
export const artStyle = (): string => params.get('style') ?? 'sketch';

export async function loadArt(): Promise<void> {
  let style = artStyle();
  if (style === 'plain') return;
  const names: ArtName[] = style === 'sketch' ? ['paper'] : NAMES;
  if (style === 'sketch') style = 'a';
  const jobs: [ArtName, string][] = [...names.map((n): [ArtName, string] => [n, style]), ...SKETCH.map((n): [ArtName, string] => [n, 'sketch'])];
  await Promise.all(
    jobs.map(async ([name, folder]) => {
      for (const ext of ['webp', 'png']) {
        try {
          const tex = await Assets.load<Texture>(`${import.meta.env.BASE_URL}art/${folder}/${name}.${ext}`);
          textures.set(name, tex);
          return;
        } catch {
          // Next extension, or no file: the code-drawn fallback stays.
        }
      }
    }),
  );
}

export const art = (name: ArtName): Texture | null => textures.get(name) ?? null;

/** A sprite of `name` scaled to fit `size` (longer side), centred, or null when the art is missing. */
export function artSprite(name: ArtName, size: number): Sprite | null {
  const tex = art(name);
  if (!tex) return null;
  const s = new Sprite(tex);
  s.anchor.set(0.5);
  s.scale.set(size / Math.max(tex.width, tex.height));
  return s;
}

/** Notebook paper background: the Flux tile when present, otherwise drawn grid and margin. */
export class Paper extends Container {
  private readonly tiles: TilingSprite | null;
  private readonly lines = new Graphics();

  constructor() {
    super();
    const tex = art('paper');
    this.tiles = tex ? new TilingSprite({ texture: tex, width: 720, height: 1600 }) : null;
    if (this.tiles) {
      // One tile is about a third of the screen width: squares similar to the drawn grid.
      this.tiles.tileScale.set(240 / tex!.width);
      this.addChild(this.tiles, this.lines);
    } else this.addChild(this.lines);
  }

  layout(width: number, height: number): void {
    if (this.tiles) {
      this.tiles.width = width;
      this.tiles.height = height;
      // The red margin of a school notebook, over the tiled grid.
      this.lines.clear().moveTo(28, 0).lineTo(28, height).stroke({ color: 0xf2a5a5, width: 3 });
    } else drawPaper(this.lines, width, height);
  }
}
