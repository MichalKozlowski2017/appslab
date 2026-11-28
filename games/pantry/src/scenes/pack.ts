import { Container, type FederatedPointerEvent, Graphics, Rectangle, Text } from 'pixi.js';
import { haptics, Rng } from '@funfactory/core';
import { dotTexture, Particles, popIn, pulse, Scene, Shaker, squash, type View } from '@funfactory/kit2d';
import { product } from '../sim/catalog.ts';
import { tr } from '../sim/i18n.ts';
import { Bag, levelFor, makeLevel, stars, type PackLevel } from '../sim/packing.ts';
import { recipe, type Trip } from '../sim/recipes.ts';
import { bounds, rotated } from '../sim/shape.ts';
import { crackOverlay, drawFlatShape, productTile, type ProductTile } from '../product-art.ts';
import { sfx } from '../sfx.ts';
import { persist, save } from '../state.ts';
import { button, C, card, emoji, HEX, label, tickButtons } from '../ui.ts';

interface Item {
  uid: number;
  id: string;
  turns: number;
  tile: ProductTile;
  where: 'tray' | 'bag' | 'drag';
  home: { x: number; y: number };
  crack: Container | null;
}

const TEMP_UID = 9999;

/** Packing what a shopping trip bought (instead of a practice bag). */
export interface PackTrip {
  trip: Trip;
  saved: number;
  /** What was bought (one entry per pack). */
  items: string[];
}
/** Space between items in the tray. */
const GAP = 22;

/** Packing a shopping bag: drag items in, tap to rotate, keep fragile things off the bottom. */
export class PackScene extends Scene {
  readonly id = 'pack';
  private level!: PackLevel;
  private bag!: Bag;
  private items: Item[] = [];
  private cell = 104;
  private trayCell = 64;
  private bagX = 0;
  private bagY = 0;
  private trayTop = 0;

  private readonly world = new Container();
  private readonly bagBack = new Graphics();
  private readonly bagLayer = new Container();
  private readonly ghost = new Graphics();
  private readonly bagFront = new Graphics();
  private readonly trayLayer = new Container();
  private readonly dragLayer = new Container();
  private readonly ui = new Container();
  private title!: Text;
  private help!: Text;
  private warn!: Text;
  private particles!: Particles;
  private shaker!: Shaker;

  private drag: { item: Item; startX: number; startY: number; moved: boolean; fromBag: boolean; col: number | null } | null = null;
  private result: Container | null = null;
  private readonly fromTrip: PackTrip | null;

  constructor(fromTrip: PackTrip | null = null) {
    super();
    this.fromTrip = fromTrip;
  }

  override enter(): void {
    const index = save.packLevel;
    this.level = this.fromTrip ? levelFor(this.fromTrip.items) : makeLevel(index, new Rng(9001 + index * 7919));
    this.bag = new Bag(this.level.bagW, this.level.bagH);

    this.world.addChild(this.bagBack, this.bagLayer, this.ghost, this.bagFront);
    this.addChild(this.world, this.trayLayer);
    this.particles = new Particles(dotTexture(this.game.app.renderer, 8), this.game.rng);
    this.addChild(this.particles.view, this.dragLayer, this.ui);
    this.shaker = new Shaker(this.world, this.game.rng);
    this.shaker.maxOffset = 10;

    const title = this.fromTrip ? this.fromTrip.trip.recipes.map((id) => recipe(id).emoji).join(' ') + ' ' + tr('packGroceries') : tr('packTitle', { n: index + 1 });
    this.title = label(this.game, title, this.fromTrip ? 36 : 48, C.ink, '800');
    this.help = label(this.game, tr('packHelp'), 26, C.muted, '600', { wordWrap: true, wordWrapWidth: 620, align: 'center' });
    this.warn = label(this.game, '', 30, C.danger, '800');
    this.warn.alpha = 0;
    const menu = button(this.game, { label: tr('menu'), width: 170, height: 88, fontSize: 30, color: HEX.muted, onTap: () => void this.toMenu() });
    menu.label = 'menuBtn';
    const restart = button(this.game, { label: tr('restart'), width: 190, height: 88, fontSize: 30, color: HEX.mustard, onTap: () => void this.restart() });
    restart.label = 'restartBtn';
    this.ui.addChild(this.title, this.help, this.warn, menu, restart);

    this.level.items.forEach((id, i) => {
      const item: Item = { uid: i + 1, id, turns: 0, tile: null as unknown as ProductTile, where: 'tray', home: { x: 0, y: 0 }, crack: null };
      this.items.push(item);
      this.buildTile(item);
    });

    this.eventMode = 'static';
    this.on('pointerdown', (e) => this.down(e));
    this.on('globalpointermove', (e) => this.move(e));
    this.on('pointerup', (e) => this.up(e));
    this.on('pointerupoutside', (e) => this.up(e));
    this.game.markReady();
  }

  // ---------- layout

  override resize(view: View): void {
    this.hitArea = new Rectangle(0, 0, view.width, view.height);
    const top = view.safe.top;
    const bottom = view.height - view.safe.bottom;
    const menu = this.ui.getChildByLabel('menuBtn')!;
    const restart = this.ui.getChildByLabel('restartBtn')!;
    menu.position.set(110, top + 70);
    restart.position.set(view.width - 120, top + 70);
    this.title.position.set(view.width / 2, top + 70);
    this.help.position.set(view.width / 2, top + 150);

    const { bagW, bagH } = this.level;
    const bagRoom = Math.min(view.height * 0.44, bottom - top - 560);
    this.cell = Math.floor(Math.min(112, (view.width - 120) / bagW, bagRoom / bagH));
    this.bagX = Math.round((view.width - this.cell * bagW) / 2);
    this.bagY = Math.round(bottom - 50 - this.cell * bagH);
    this.trayTop = top + 200;
    this.warn.position.set(view.width / 2, this.bagY - 120);
    this.drawBag();
    this.bagLayer.position.set(this.bagX, this.bagY);
    this.ghost.position.set(this.bagX, this.bagY);
    for (const item of this.items) this.buildTile(item);
    this.layoutTray(view);
    if (this.result) this.result.position.set(view.width / 2, view.height / 2);
  }

  private drawBag(): void {
    const { bagW, bagH } = this.level;
    const w = this.cell * bagW;
    const h = this.cell * bagH;
    const pad = 22;
    const g = this.bagBack.clear();
    // Handles behind the bag.
    g.roundRect(this.bagX + w * 0.16, this.bagY - 84, w * 0.24, 110, 36).stroke({ color: C.kraftDark, width: 14 });
    g.roundRect(this.bagX + w * 0.6, this.bagY - 84, w * 0.24, 110, 36).stroke({ color: C.kraftDark, width: 14 });
    g.roundRect(this.bagX - pad, this.bagY - pad, w + pad * 2, h + pad * 2 + 8, 30).fill({ color: C.kraftDark });
    g.roundRect(this.bagX - pad, this.bagY - pad, w + pad * 2, h + pad * 2, 30).fill({ color: C.kraft });
    g.rect(this.bagX, this.bagY, w, h).fill({ color: C.kraftLight, alpha: 0.55 });
    for (let x = 1; x < bagW; x++) g.moveTo(this.bagX + x * this.cell, this.bagY).lineTo(this.bagX + x * this.cell, this.bagY + h).stroke({ color: C.kraftDark, width: 2, alpha: 0.25 });
    for (let y = 1; y < bagH; y++) g.moveTo(this.bagX, this.bagY + y * this.cell).lineTo(this.bagX + w, this.bagY + y * this.cell).stroke({ color: C.kraftDark, width: 2, alpha: 0.25 });
    // Front lip of the bag: items sink into it a little.
    this.bagFront.clear().roundRect(this.bagX - pad, this.bagY - pad, w + pad * 2, 16, 8).fill({ color: C.kraftDark, alpha: 0.6 });
  }

  private layoutTray(view: View): void {
    const tray = this.items.filter((i) => i.where === 'tray');
    const maxW = view.width - 80;
    const bottom = this.bagY - 150;
    let size = Math.min(84, this.cell * 0.75);
    // Shrink the tray scale until every item fits between the header and the bag.
    for (let attempt = 0; attempt < 12; attempt++) {
      const rows = this.flow(tray, size, maxW);
      const h = rows.reduce((s, r) => s + r.h + GAP, 0);
      if (this.trayTop + h <= bottom || size < 40) break;
      size *= 0.9;
    }
    this.trayCell = size;
    const rows = this.flow(tray, size, maxW);
    let y = this.trayTop;
    for (const row of rows) {
      let x = (view.width - row.w) / 2;
      for (const it of row.items) {
        const b = bounds(rotated(product(it.id).shape, it.turns));
        it.home = { x, y: y + (row.h - b.h * size) / 2 };
        x += b.w * size + GAP;
      }
      y += row.h + GAP;
    }
    const k = this.trayCell / this.cell;
    for (const it of tray) {
      it.tile.scale.set(k);
      this.tweens.killOf(it.tile);
      it.tile.position.set(it.home.x, it.home.y);
    }
  }

  private flow(items: Item[], size: number, maxW: number) {
    const rows: { items: Item[]; w: number; h: number }[] = [];
    let row = { items: [] as Item[], w: 0, h: 0 };
    for (const it of items) {
      const b = bounds(rotated(product(it.id).shape, it.turns));
      const w = b.w * size;
      if (row.items.length && row.w + GAP + w > maxW) {
        rows.push(row);
        row = { items: [], w: 0, h: 0 };
      }
      row.w += (row.items.length ? GAP : 0) + w;
      row.h = Math.max(row.h, b.h * size);
      row.items.push(it);
    }
    if (row.items.length) rows.push(row);
    return rows;
  }

  private buildTile(item: Item): void {
    const old = item.tile;
    const shape = rotated(product(item.id).shape, item.turns);
    const tile = productTile(this.game, item.id, shape, this.cell);
    if (old) {
      tile.position.copyFrom(old.position);
      tile.scale.copyFrom(old.scale);
      old.parent?.addChildAt(tile, old.parent.getChildIndex(old));
      old.destroy({ children: true });
    } else this.trayLayer.addChild(tile);
    item.tile = tile;
    if (item.where === 'bag') {
      const p = this.bag.placed.get(item.uid);
      if (p) tile.position.set(p.x * this.cell, p.y * this.cell);
      tile.scale.set(1);
      if (item.crack) {
        item.crack.destroy({ children: true });
        item.crack = crackOverlay(shape, this.cell);
        tile.addChild(item.crack);
      }
    }
  }

  // ---------- input

  private point(e: FederatedPointerEvent) {
    return this.toLocal(e.global);
  }

  private down(e: FederatedPointerEvent): void {
    if (this.drag || this.result) return;
    const p = this.point(e);
    // Items in the tray: their box in tray units, with a little slack for fingers.
    for (const it of this.items) {
      if (it.where !== 'tray') continue;
      const b = bounds(rotated(product(it.id).shape, it.turns));
      const x = it.tile.x;
      const y = it.tile.y;
      if (p.x >= x - 14 && p.x <= x + b.w * this.trayCell + 14 && p.y >= y - 14 && p.y <= y + b.h * this.trayCell + 14) {
        this.drag = { item: it, startX: p.x, startY: p.y, moved: false, fromBag: false, col: null };
        return;
      }
    }
    // Items in the bag that nothing rests on.
    const gx = Math.floor((p.x - this.bagX) / this.cell);
    const gy = Math.floor((p.y - this.bagY) / this.cell);
    const uid = this.bag.at(gx, gy);
    if (uid > 0) {
      const it = this.items.find((i) => i.uid === uid);
      if (!it) return;
      if (!this.bag.canLift(uid)) {
        sfx(this.game, 'nope');
        void squash(this.tweens, it.tile, 0.06, 0.18);
        return;
      }
      this.drag = { item: it, startX: p.x, startY: p.y, moved: false, fromBag: true, col: null };
    }
  }

  private move(e: FederatedPointerEvent): void {
    const d = this.drag;
    if (!d) return;
    const p = this.point(e);
    if (!d.moved) {
      if (Math.hypot(p.x - d.startX, p.y - d.startY) < 14) return;
      d.moved = true;
      this.lift(d.item);
    }
    const shape = rotated(product(d.item.id).shape, d.item.turns);
    const b = bounds(shape);
    const tx = p.x - (b.w * this.cell) / 2;
    const ty = p.y - b.h * this.cell - 40;
    d.item.tile.position.set(tx, ty);
    const col = Math.round((tx - this.bagX) / this.cell);
    const overBag = p.y > this.bagY - 260 && p.x > this.bagX - this.cell && p.x < this.bagX + this.cell * (this.level.bagW + 1);
    d.col = overBag ? Math.max(0, Math.min(this.level.bagW - b.w, col)) : null;
    this.showGhost(d.item, d.col);
  }

  private up(e: FederatedPointerEvent): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.ghost.clear();
    this.hideWarn();
    if (!d.moved) {
      if (d.fromBag) this.takeOut(d.item);
      else this.rotateItem(d.item);
      return;
    }
    void e;
    if (d.col !== null && this.drop(d.item, d.col)) return;
    if (d.col !== null) {
      sfx(this.game, 'nope');
      this.flashWarn(tr('doesNotFit'));
    }
    this.backToTray(d.item);
  }

  // ---------- actions

  private lift(item: Item): void {
    if (item.where === 'bag') {
      this.bag.remove(item.uid);
      this.refreshCracks(false);
    }
    item.where = 'drag';
    const g = item.tile.getGlobalPosition();
    const local = this.dragLayer.toLocal(g);
    this.dragLayer.addChild(item.tile);
    item.tile.position.copyFrom(local);
    this.tweens.killOf(item.tile.scale);
    this.tweens.to(item.tile.scale, { x: 1, y: 1 }, { duration: 0.14, ease: 'backOut' });
    haptics.tap();
    sfx(this.game, 'pick');
  }

  private showGhost(item: Item, col: number | null): void {
    this.ghost.clear();
    if (col === null) {
      this.hideWarn();
      return;
    }
    const shape = rotated(product(item.id).shape, item.turns);
    const row = this.bag.dropRow(shape, col);
    if (row === null) {
      this.hideWarn();
      return;
    }
    const crushes = this.wouldCrush(item, col);
    drawFlatShape(this.ghost, shape.map(([x, y]) => [x + col, y + row] as const), this.cell, crushes ? C.danger : 0xffffff);
    this.ghost.alpha = crushes ? 0.45 : 0.5;
    if (crushes) this.showWarn(tr('crushedWarn'));
    else this.hideWarn();
  }

  private wouldCrush(item: Item, col: number): boolean {
    const before = new Set(this.bag.crushed());
    if (!this.bag.place(TEMP_UID, item.id, item.turns, col)) return false;
    const after = this.bag.crushed();
    this.bag.remove(TEMP_UID);
    return after.some((u) => !before.has(u));
  }

  private drop(item: Item, col: number): boolean {
    const placed = this.bag.place(item.uid, item.id, item.turns, col);
    if (!placed) return false;
    item.where = 'bag';
    const global = item.tile.getGlobalPosition();
    this.bagLayer.addChild(item.tile);
    item.tile.position.copyFrom(this.bagLayer.toLocal(global));
    const tx = placed.x * this.cell;
    const ty = placed.y * this.cell;
    const fall = Math.max(0.12, Math.min(0.32, Math.abs(ty - item.tile.y) / 2400));
    this.tweens.to(item.tile, { x: tx, y: ty }, { duration: fall, ease: 'quadIn' });
    const p = product(item.id);
    this.timers.after(fall, () => {
      sfx(this.game, 'thud', 1.25 - p.weight * 0.15, 0.7 + p.weight * 0.15);
      if (p.weight >= 3) {
        haptics.hit();
        this.shaker.add(0.25);
      } else haptics.tap();
      void squash(this.tweens, item.tile, 0.08 + p.weight * 0.03, 0.24);
      const b = bounds(placed.shape);
      this.particles.burst(this.bagX + tx + (b.w * this.cell) / 2, this.bagY + ty + b.h * this.cell, {
        count: 6 + p.weight * 3,
        speed: [60, 180],
        angle: -Math.PI / 2,
        spread: Math.PI * 0.9,
        life: [0.25, 0.5],
        scale: [0.4, 0.8],
        gravity: 500,
        colors: [C.kraftLight, C.kraftDark],
      });
      this.refreshCracks(true);
      this.layoutTray(this.game.view);
      if (this.items.every((i) => i.where === 'bag')) this.timers.after(0.5, () => this.finish());
    });
    return true;
  }

  private takeOut(item: Item): void {
    this.bag.remove(item.uid);
    this.refreshCracks(false);
    item.where = 'tray';
    const global = item.tile.getGlobalPosition();
    this.trayLayer.addChild(item.tile);
    item.tile.position.copyFrom(this.trayLayer.toLocal(global));
    sfx(this.game, 'pick', 0.9);
    haptics.tap();
    this.layoutTrayAnimated(item);
  }

  private rotateItem(item: Item): void {
    item.turns = (item.turns + 1) % 4;
    this.buildTile(item);
    sfx(this.game, 'rotate');
    haptics.tap();
    this.layoutTray(this.game.view);
    void pulse(this.tweens, item.tile, 0.12);
  }

  private backToTray(item: Item): void {
    item.where = 'tray';
    const global = item.tile.getGlobalPosition();
    this.trayLayer.addChild(item.tile);
    item.tile.position.copyFrom(this.trayLayer.toLocal(global));
    this.layoutTrayAnimated(item);
  }

  /** Re-flows the tray but lets `moving` glide to its new spot. */
  private layoutTrayAnimated(moving: Item): void {
    const from = { x: moving.tile.x, y: moving.tile.y };
    this.layoutTray(this.game.view);
    const to = { ...moving.home };
    moving.tile.position.set(from.x, from.y);
    moving.tile.scale.set(1);
    const k = this.trayCell / this.cell;
    this.tweens.to(moving.tile, { x: to.x, y: to.y }, { duration: 0.22, ease: 'quadOut' });
    this.tweens.to(moving.tile.scale, { x: k, y: k }, { duration: 0.22, ease: 'quadOut' });
  }

  private refreshCracks(fx: boolean): void {
    const crushed = new Set(this.bag.crushed());
    for (const it of this.items) {
      const now = crushed.has(it.uid);
      if (now && !it.crack) {
        const shape = rotated(product(it.id).shape, it.turns);
        it.crack = crackOverlay(shape, this.cell);
        it.tile.addChild(it.crack);
        if (fx) {
          sfx(this.game, 'crunch');
          haptics.error();
          this.shaker.add(0.4);
          const b = bounds(shape);
          const p = this.bag.placed.get(it.uid)!;
          this.particles.burst(this.bagX + (p.x + b.w / 2) * this.cell, this.bagY + (p.y + b.h / 2) * this.cell, {
            count: 18,
            speed: [120, 320],
            life: [0.3, 0.6],
            scale: [0.4, 0.9],
            gravity: 700,
            colors: [0xfff3c4, 0xf6d36b, 0xffffff],
          });
          this.flashWarn(tr('crushed'));
        }
      } else if (!now && it.crack) {
        it.crack.destroy({ children: true });
        it.crack = null;
      }
    }
  }

  private showWarn(text: string): void {
    this.warn.text = text;
    this.tweens.killOf(this.warn);
    this.warn.alpha = 1;
  }

  private hideWarn(): void {
    if (this.warn.alpha === 0) return;
    this.tweens.killOf(this.warn);
    this.tweens.to(this.warn, { alpha: 0 }, { duration: 0.15 });
  }

  private flashWarn(text: string): void {
    this.showWarn(text);
    void pulse(this.tweens, this.warn, 0.15);
    this.timers.after(1.1, () => this.hideWarn());
  }

  // ---------- end of the bag

  private finish(): void {
    if (this.result) return;
    const s = stars(this.bag, this.items.length);
    if (!this.fromTrip) {
      const i = this.level.index;
      save.packStars[i] = Math.max(save.packStars[i] ?? 0, s);
      save.packLevel = i + 1;
      persist();
    }
    sfx(this.game, 'done');
    haptics.success();

    const r = new Container();
    r.addChild(new Graphics().rect(-2000, -2000, 4000, 4000).fill({ color: C.ink, alpha: 0.35 }));
    r.addChild(card(560, 520, C.card, 40));
    const t = label(this.game, tr('allPacked'), 56, C.ink, '800');
    t.y = -180;
    const sub = label(this.game, tr(s === 3 ? 'starsPerfect' : s === 2 ? 'starsGood' : 'starsOk'), 30, C.muted, '600');
    sub.y = 60;
    r.addChild(t, sub);
    for (let k = 0; k < 3; k++) {
      const star = emoji(this.game, '⭐', 96);
      if (k >= s) {
        star.alpha = 0.25;
        star.tint = 0x8c7a68;
      }
      star.position.set((k - 1) * 120, -50);
      r.addChild(star);
      void popIn(this.tweens, star, 0.4, 0.25 + k * 0.15);
      if (k < s) this.timers.after(0.25 + k * 0.15, () => sfx(this.game, 'ding', 0.8 + k * 0.12, 0.6));
    }
    const next = this.fromTrip
      ? button(this.game, { label: tr('cook'), width: 260, color: HEX.terracotta, onTap: () => void this.cook(s) })
      : button(this.game, { label: tr('next'), width: 260, color: HEX.sage, onTap: () => void this.nextBag() });
    next.position.set(110, 180);
    const menu = button(this.game, { label: tr('menu'), width: 200, color: HEX.muted, onTap: () => void this.toMenu() });
    menu.position.set(-140, 180);
    r.addChild(next, menu);
    r.position.set(this.game.view.width / 2, this.game.view.height / 2);
    this.addChild(r);
    this.result = r;
    void popIn(this.tweens, r.children[1] as Container, 0.35);
    this.particles.burst(this.game.view.width / 2, this.game.view.height / 2 - 200, {
      count: 50,
      speed: [200, 600],
      life: [0.6, 1.2],
      scale: [0.5, 1.1],
      gravity: 600,
      colors: [C.terracotta, C.mustard, C.sage, C.sky, C.berry],
    });
  }

  private async nextBag(): Promise<void> {
    void this.game.scenes.go(new PackScene());
  }

  private async restart(): Promise<void> {
    void this.game.scenes.go(new PackScene(this.fromTrip), { fade: 0.15 });
  }

  private async cook(_stars: number): Promise<void> {
    const t = this.fromTrip!;
    if (t.trip.kind === 'self') {
      const { KitchenScene } = await import('./kitchen.ts');
      void this.game.scenes.go(new KitchenScene(t.trip, t.saved, t.items));
      return;
    }
    const { CookedScene } = await import('./cooked.ts');
    void this.game.scenes.go(new CookedScene(t.trip, { saved: t.saved, extraCost: 0, complete: true }));
  }

  private async toMenu(): Promise<void> {
    const { MenuScene } = await import('./menu.ts');
    void this.game.scenes.go(new MenuScene());
  }

  override update(dt: number): void {
    this.particles.update(dt);
    this.shaker.update(dt);
    tickButtons(this, dt);
  }
}
