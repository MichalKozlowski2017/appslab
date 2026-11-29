/**
 * Pantry shelves: one tile per product with how many portions are at home and a warning when it is about
 * to go off. Used before shopping, for the call home in the shop and in the kitchen.
 */
import { Container, Graphics } from 'pixi.js';
import type { Game } from '@funfactory/kit2d';
import { product } from './sim/catalog.ts';
import { tr } from './sim/i18n.ts';
import { have, soonest, type Stock } from './sim/pantry.ts';
import { CATEGORY_COLOR } from './product-art.ts';
import { C, emoji, label } from './ui.ts';
import { save } from './state.ts';
import { artIcon } from './art.ts';

export const TILE_W = 150;
export const TILE_H = 158;

/** Products at home, the ones in `first` first, then by soonest best-before. */
export function pantryProducts(stock: readonly Stock[], day: number, first: readonly string[] = []): string[] {
  const ids = [...new Set(stock.filter((s) => s.portions > 0).map((s) => s.product))];
  const rank = (id: string) => (first.includes(id) ? -1000 : 0) + (soonest(stock, id, day) ?? 999);
  return ids.sort((a, b) => rank(a) - rank(b));
}

/** Words for days left: "today", "tomorrow", "2 days". */
export function daysText(days: number): string {
  return days <= 0 ? tr('expToday') : days === 1 ? tr('expTomorrow') : tr('expDays', { n: days });
}

export function pantryTile(game: Game, stock: readonly Stock[], id: string, day: number, glow = false): Container {
  const c = new Container();
  const p = product(id);
  const bg = new Graphics()
    .roundRect(-TILE_W / 2, -TILE_H / 2 + 5, TILE_W, TILE_H, 22)
    .fill({ color: C.ink, alpha: 0.08 })
    .roundRect(-TILE_W / 2, -TILE_H / 2, TILE_W, TILE_H, 22)
    .fill({ color: CATEGORY_COLOR[p.category] });
  if (glow) bg.roundRect(-TILE_W / 2 - 3, -TILE_H / 2 - 3, TILE_W + 6, TILE_H + 6, 24).stroke({ color: C.sage, width: 6 });
  const icon = artIcon(game, 'prod', id, 84, p.emoji);
  icon.y = -30;
  // In the fridge (or freezer): a small snowflake.
  const cold = (p.chilled && save.upgrades.includes('fridge')) || (save.upgrades.includes('freezer') && ['meat', 'bakery'].includes(p.category));
  const n = have(stock, id);
  const count = label(game, tr('portions', { n }), 26, C.ink, '800');
  count.y = 30;
  c.addChild(bg, icon, count);
  if (cold) {
    const flake = emoji(game, '❄️', 26);
    flake.position.set(-TILE_W / 2 + 22, -TILE_H / 2 + 22);
    c.addChild(flake);
  }
  const days = soonest(stock, id, day);
  if (days !== null && days <= 2) {
    const pill = new Container();
    pill.addChild(new Graphics().roundRect(-62, -16, 124, 32, 12).fill({ color: days <= 0 ? C.danger : C.mustard }));
    pill.addChild(label(game, daysText(days), 20, 0xffffff, '800'));
    pill.y = TILE_H / 2 - 22;
    c.addChild(pill);
  } else {
    const name = label(game, tr(id), 17, C.muted, '700', { wordWrap: true, wordWrapWidth: TILE_W - 12, align: 'center' });
    name.y = 58;
    c.addChild(name);
  }
  return c;
}

/** A grid of pantry tiles, `cols` wide, top-centre at (0, 0). */
export function pantryGrid(game: Game, stock: readonly Stock[], day: number, cols: number, highlight: readonly string[] = []): Container {
  const grid = new Container();
  const ids = pantryProducts(stock, day, highlight);
  const gap = 14;
  ids.forEach((id, i) => {
    const t = pantryTile(game, stock, id, day, highlight.includes(id));
    const col = i % cols;
    const row = Math.floor(i / cols);
    t.position.set((col - (cols - 1) / 2) * (TILE_W + gap), TILE_H / 2 + row * (TILE_H + gap));
    grid.addChild(t);
  });
  if (ids.length === 0) {
    const empty = label(game, tr('pantryEmpty'), 28, C.muted, '700');
    empty.y = 40;
    grid.addChild(empty);
  }
  return grid;
}
