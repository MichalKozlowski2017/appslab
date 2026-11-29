/**
 * Grey-prototype product tiles: the item's grid shape as one soft block in its category colour, an emoji
 * in the middle, weight marks in the corner and a small badge on fragile items. Replaced by Flux art later.
 */
import { Container, Graphics, Sprite } from 'pixi.js';
import { artTexture } from './art.ts';
import type { Game } from '@funfactory/kit2d';
import { product, type Category } from './sim/catalog.ts';
import { bounds, type Shape } from './sim/shape.ts';
import { C, emoji, label } from './ui.ts';

export const CATEGORY_COLOR: Record<Category, number> = {
  dairy: 0xd3e9f1,
  bakery: 0xf4d8a6,
  produce: 0xcde4bf,
  pantry: 0xece0cb,
  meat: 0xf3c7bc,
  drinks: 0xcfe0f5,
  sweets: 0xf2cde0,
};

const darker = (c: number, k = 0.82) => {
  const r = ((c >> 16) & 255) * k;
  const g = ((c >> 8) & 255) * k;
  const b = (c & 255) * k;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
};

export function drawShape(g: Graphics, shape: Shape, cell: number, color: number, inset = 5, radius = 18): void {
  const has = (x: number, y: number) => shape.some((c) => c[0] === x && c[1] === y);
  for (const [x, y] of shape) {
    g.roundRect(x * cell + inset, y * cell + inset, cell - inset * 2, cell - inset * 2, radius).fill({ color });
    if (has(x + 1, y)) g.rect(x * cell + cell / 2, y * cell + inset, cell, cell - inset * 2).fill({ color });
    if (has(x, y + 1)) g.rect(x * cell + inset, y * cell + cell / 2, cell - inset * 2, cell).fill({ color });
    if (has(x + 1, y) && has(x, y + 1) && has(x + 1, y + 1)) g.rect(x * cell + cell / 2, y * cell + cell / 2, cell, cell).fill({ color });
  }
}

/**
 * The shape as non-overlapping rectangles (square outer corners), for translucent fills: overlapping pieces
 * of `drawShape` would show darker seams under alpha.
 */
export function drawFlatShape(g: Graphics, shape: Shape, cell: number, color: number, inset = 5): void {
  const has = (x: number, y: number) => shape.some((c) => c[0] === x && c[1] === y);
  for (const [x, y] of shape) {
    const l = has(x - 1, y) ? 0 : inset;
    const r = has(x + 1, y) ? 0 : inset;
    const t = has(x, y - 1) ? 0 : inset;
    const b = has(x, y + 1) ? 0 : inset;
    g.rect(x * cell + l, y * cell + t, cell - l - r, cell - t - b).fill({ color });
  }
}

/** Cell of the shape nearest to its centre (an L's centre can fall outside it). */
function anchorCell(shape: Shape): [number, number] {
  const cx = shape.reduce((s, c) => s + c[0], 0) / shape.length;
  const cy = shape.reduce((s, c) => s + c[1], 0) / shape.length;
  const { w, h } = bounds(shape);
  // Full rectangles: the true centre.
  if (shape.length === w * h) return [cx, cy];
  let best = shape[0]!;
  for (const c of shape) if (Math.hypot(c[0] - cx, c[1] - cy) < Math.hypot(best[0] - cx, best[1] - cy)) best = c;
  return [best[0], best[1]];
}

export interface ProductTile extends Container {
  productId: string;
  shape: Shape;
  body: Graphics;
}

/** Tile for `id` in the given orientation, top-left at (0, 0), `cell` units per grid cell. */
export function productTile(game: Game, id: string, shape: Shape, cell: number): ProductTile {
  const p = product(id);
  const tile = new Container() as ProductTile;
  tile.productId = id;
  tile.shape = shape;
  const color = CATEGORY_COLOR[p.category];
  const shadow = new Graphics();
  drawShape(shadow, shape, cell, darker(color, 0.72));
  shadow.y = 6;
  const body = new Graphics();
  drawShape(body, shape, cell, color);
  tile.body = body;
  tile.addChild(shadow, body);

  const [ax, ay] = anchorCell(shape);
  const big = shape.length >= 4;
  const tex = artTexture('prod', id);
  if (tex) {
    // Real art: the picture fills the item's box (it is the whole item, not a label on it).
    const { w, h } = bounds(shape);
    const art = new Sprite(tex);
    art.anchor.set(0.5);
    const k = Math.min((w * cell * 0.92) / tex.width, (h * cell * 0.92) / tex.height);
    art.scale.set(k);
    art.position.set((w * cell) / 2, (h * cell) / 2);
    body.alpha = 0.55;
    tile.addChild(art);
  } else {
    const icon = emoji(game, p.emoji, cell * (big ? 0.95 : 0.56));
    icon.position.set((ax + 0.5) * cell, (ay + 0.5) * cell);
    tile.addChild(icon);
  }

  // Weight: 1-3 small bars in the lowest, leftmost cell.
  const first = shape[0]!;
  const low = [...shape].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]!;
  const marks = new Graphics();
  for (let i = 0; i < p.weight; i++) marks.roundRect(low[0] * cell + 16 + i * 12, low[1] * cell + cell - 26, 8, 12, 2).fill({ color: C.ink, alpha: 0.45 });
  tile.addChild(marks);

  if (p.fragile) {
    const badge = new Container();
    badge.addChild(new Graphics().circle(0, 0, 15).fill({ color: C.terracotta }));
    const mark = label(game, '!', 22, 0xffffff, '800');
    mark.y = 1;
    badge.addChild(mark);
    badge.position.set(first[0] * cell + cell - 20, first[1] * cell + 20);
    tile.addChild(badge);
  }
  return tile;
}

/** Crack overlay drawn over a crushed item. */
export function crackOverlay(shape: Shape, cell: number): Container {
  const root = new Container();
  const shade = new Graphics();
  drawFlatShape(shade, shape, cell, 0x6b5a4a);
  shade.alpha = 0.35;
  const g = new Graphics();
  root.addChild(shade, g);
  for (const [x, y] of shape) {
    const ox = x * cell;
    const oy = y * cell;
    g.moveTo(ox + cell * 0.2, oy + cell * 0.3)
      .lineTo(ox + cell * 0.45, oy + cell * 0.5)
      .lineTo(ox + cell * 0.35, oy + cell * 0.7)
      .lineTo(ox + cell * 0.7, oy + cell * 0.85)
      .stroke({ color: 0x3a2a1e, width: 4, alpha: 0.9 });
  }
  return root;
}
