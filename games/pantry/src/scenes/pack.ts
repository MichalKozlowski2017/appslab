import { Container, type FederatedPointerEvent, Graphics, Rectangle, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { dotTexture, Particles, popIn, pulse, Scene, Shaker, squash, type View } from '@funfactory/kit2d';
import { product } from '../sim/catalog.ts';
import { tr } from '../sim/i18n.ts';
import { PhysicsBag, physicsStars } from '../sim/bag-physics.ts';
import type { PackLevel } from '../sim/packing.ts';
import { fairLevel, fairLevelFor, SLACK_ROWS } from '../sim/levels.ts';
import { recipe, type Trip } from '../sim/recipes.ts';
import { bounds, rotated } from '../sim/shape.ts';
import { crackOverlay, productTile, type ProductTile } from '../product-art.ts';
import { sfx } from '../sfx.ts';
import { markIntro, persist, save, seen } from '../state.ts';
import { button, C, card, emoji, HEX, label, tickButtons } from '../ui.ts';
import { Backdrop } from '../art.ts';

interface Item {
  uid: number;
  id: string;
  turns: number;
  tile: ProductTile;
  where: 'tray' | 'bag';
  /** Centre of its tray spot. */
  home: { x: number; y: number };
  crack: Container | null;
}

/** Packing what a shopping trip bought (instead of a practice bag). */
export interface PackTrip {
  trip: Trip;
  saved: number;
  /** What was bought (one entry per pack). */
  items: string[];
}

/** Space between items in the tray. */
const GAP = 22;
/** Seconds everything must lie still before the bag counts as packed. */
const SETTLE_SECONDS = 0.8;

/**
 * Packing a shopping bag with real physics: drag groceries in (they stay upright while held), let go and they
 * fall, tip and lean. Heavy things crack fragile ones after a moment of pressure. Tap an item in the tray to
 * turn it.
 */
export class PackScene extends Scene {
  readonly id = 'pack';
  private backdrop!: Backdrop;
  private level!: PackLevel;
  private bag!: PhysicsBag;
  private items: Item[] = [];
  private cell = 100;
  private trayCell = 64;
  private bagX = 0;
  private bagY = 0;
  private trayTop = 0;

  private readonly world = new Container();
  private readonly bagBack = new Graphics();
  private readonly bagLayer = new Container();
  private readonly bagFront = new Graphics();
  private readonly trayLayer = new Container();
  private readonly ui = new Container();
  private title!: Text;
  private help!: Text;
  private warn!: Text;
  private particles!: Particles;
  private shaker!: Shaker;

  private drag: { item: Item; startX: number; startY: number; moved: boolean; offsetY: number } | null = null;
  private stillFor = 0;
  private warnedSticking = false;
  private result: Container | null = null;
  private ghost: Container | null = null;
  private readonly fromTrip: PackTrip | null;

  constructor(fromTrip: PackTrip | null = null) {
    super();
    this.fromTrip = fromTrip;
  }

  override enter(): void {
    this.backdrop = new Backdrop('kitchen', 0.65);
    this.addChildAt(this.backdrop, 0);
    const index = save.packLevel;
    this.level = this.fromTrip ? fairLevelFor(this.fromTrip.items) : fairLevel(index, 9001 + index * 7919);
    this.bag = new PhysicsBag(this.level.bagW, this.level.bagH + SLACK_ROWS);

    this.world.addChild(this.bagBack, this.bagLayer, this.bagFront);
    this.addChild(this.world, this.trayLayer);
    this.particles = new Particles(dotTexture(this.game.app.renderer, 8), this.game.rng);
    this.addChild(this.particles.view, this.ui);
    this.shaker = new Shaker(this.world, this.game.rng);
    this.shaker.maxOffset = 10;

    const title = this.fromTrip ? this.fromTrip.trip.recipes.map((id) => recipe(id).emoji).join(' ') + ' ' + tr('packGroceries') : tr('packTitle', { n: index + 1 });
    this.title = label(this.game, title, this.fromTrip ? 36 : 48, C.ink, '800');
    // Words only while they are new: how to pack the first time, then once about fragile things.
    const fragile = this.level.items.some((id) => product(id).fragile);
    const helpText = !this.fromTrip || !seen('pack') ? tr('packHelp') : fragile && !seen('fragile') ? tr('fragileHint') : '';
    this.help = label(this.game, helpText, 26, helpText === tr('fragileHint') ? C.terracotta : C.muted, '700', { wordWrap: true, wordWrapWidth: 620, align: 'center' });
    this.warn = label(this.game, '', 30, C.danger, '800');
    this.warn.alpha = 0;
    // Practice bags (from the home corner) have a way back; a shopping trip goes on to the kitchen.
    const menu = button(this.game, { label: tr('back'), width: 170, height: 88, fontSize: 30, color: HEX.muted, onTap: () => void this.toHome() });
    menu.label = 'menuBtn';
    menu.visible = !this.fromTrip;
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
    this.on('pointerup', () => this.up());
    this.on('pointerupoutside', () => this.up());
    if (!seen('pack')) this.timers.after(0.8, () => this.showGhost());
    this.game.markReady();
  }

  // ---------- layout

  override resize(view: View): void {
    this.backdrop.layout(view);
    this.hitArea = new Rectangle(0, 0, view.width, view.height);
    const top = view.safe.top;
    const bottom = view.height - view.safe.bottom;
    this.ui.getChildByLabel('menuBtn')!.position.set(110, top + 70);
    this.ui.getChildByLabel('restartBtn')!.position.set(view.width - 120, top + 70);
    this.title.position.set(view.width / 2, top + 70);
    this.help.position.set(view.width / 2, top + 150);

    const w = this.bag.w;
    const h = this.bag.h;
    const bagRoom = Math.min(view.height * 0.46, bottom - top - 560);
    this.cell = Math.floor(Math.min(104, (view.width - 120) / w, bagRoom / h));
    this.bagX = Math.round((view.width - this.cell * w) / 2);
    this.bagY = Math.round(bottom - 50 - this.cell * h);
    this.trayTop = top + 200;
    this.warn.position.set(view.width / 2, this.bagY - 120);
    this.drawBag();
    for (const item of this.items) this.buildTile(item);
    this.layoutTray(view);
    this.syncBodies();
    if (this.result) this.result.position.set(view.width / 2, view.height / 2);
  }

  private drawBag(): void {
    const w = this.cell * this.bag.w;
    const h = this.cell * this.bag.h;
    const pad = 20;
    const g = this.bagBack.clear();
    g.roundRect(this.bagX + w * 0.16, this.bagY - 84, w * 0.24, 110, 36).stroke({ color: C.kraftDark, width: 14 });
    g.roundRect(this.bagX + w * 0.6, this.bagY - 84, w * 0.24, 110, 36).stroke({ color: C.kraftDark, width: 14 });
    g.roundRect(this.bagX - pad, this.bagY - pad, w + pad * 2, h + pad * 2 + 8, 30).fill({ color: C.kraftDark });
    g.roundRect(this.bagX - pad, this.bagY - pad, w + pad * 2, h + pad * 2, 30).fill({ color: C.kraft });
    g.rect(this.bagX, this.bagY, w, h).fill({ color: C.kraftLight, alpha: 0.55 });
    // Paper folds instead of a grid: nothing snaps to slots any more.
    for (const k of [0.33, 0.66]) g.moveTo(this.bagX + w * k, this.bagY + 6).lineTo(this.bagX + w * k + 6, this.bagY + h).stroke({ color: C.kraftDark, width: 2, alpha: 0.18 });
    // The side edges and the rim are in front of the groceries: they sit in the bag.
    const f = this.bagFront.clear();
    f.rect(this.bagX - pad, this.bagY - pad, pad, h + pad * 2).fill({ color: C.kraft });
    f.rect(this.bagX + w, this.bagY - pad, pad, h + pad * 2).fill({ color: C.kraft });
    f.roundRect(this.bagX - pad, this.bagY - pad, w + pad * 2, 16, 8).fill({ color: C.kraftDark, alpha: 0.6 });
  }

  private layoutTray(view: View): void {
    const tray = this.items.filter((i) => i.where === 'tray' && i !== this.drag?.item);
    const maxW = view.width - 80;
    const bottom = this.bagY - 150;
    let size = Math.min(84, this.cell * 0.75);
    for (let attempt = 0; attempt < 12; attempt++) {
      const rows = this.flow(tray, size, maxW);
      const hh = rows.reduce((s, r) => s + r.h + GAP, 0);
      if (this.trayTop + hh <= bottom || size < 40) break;
      size *= 0.9;
    }
    this.trayCell = size;
    let y = this.trayTop;
    for (const row of this.flow(tray, size, maxW)) {
      let x = (view.width - row.w) / 2;
      for (const it of row.items) {
        const b = bounds(rotated(product(it.id).shape, it.turns));
        it.home = { x: x + (b.w * size) / 2, y: y + row.h / 2 };
        x += b.w * size + GAP;
      }
      y += row.h + GAP;
    }
    const k = this.trayCell / this.cell;
    for (const it of tray) {
      this.tweens.killOf(it.tile);
      this.tweens.killOf(it.tile.scale);
      it.tile.scale.set(k);
      it.tile.rotation = 0;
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

  /** Tile drawn at bag scale with its pivot in the middle (where the physics body's origin is). */
  private buildTile(item: Item): void {
    const old = item.tile;
    const shape = rotated(product(item.id).shape, item.turns);
    const b = bounds(shape);
    const tile = productTile(this.game, item.id, shape, this.cell);
    tile.pivot.set((b.w * this.cell) / 2, (b.h * this.cell) / 2);
    if (old) {
      tile.position.copyFrom(old.position);
      tile.scale.copyFrom(old.scale);
      tile.rotation = old.rotation;
      old.parent?.addChildAt(tile, old.parent.getChildIndex(old));
      old.destroy({ children: true });
    } else this.trayLayer.addChild(tile);
    item.tile = tile;
    if (item.crack) {
      item.crack = crackOverlay(shape, this.cell);
      tile.addChild(item.crack);
    }
  }

  // ---------- physics <-> screen

  private toCells(x: number, y: number) {
    return { x: (x - this.bagX) / this.cell, y: (y - this.bagY) / this.cell };
  }

  private syncBodies(): void {
    for (const it of this.items) {
      if (it.where !== 'bag') continue;
      const body = this.bag.items.get(it.uid)?.body;
      if (!body) continue;
      const p = body.getPosition();
      const state = this.bag.items.get(it.uid)!;
      // Pressure shows as a red tint and a shake; once cracked, the cracks say it all.
      const pressure = state.crushed ? 0 : state.pressure;
      const jitter = pressure > 0 ? (this.game.rng.next() - 0.5) * pressure * 8 : 0;
      it.tile.position.set(this.bagX + p.x * this.cell + jitter, this.bagY + p.y * this.cell);
      it.tile.rotation = body.getAngle();
      it.tile.tint = pressure > 0 ? lerpColor(0xffffff, 0xff8a7a, pressure) : 0xffffff;
    }
  }

  // ---------- input

  private down(e: FederatedPointerEvent): void {
    if (this.drag || this.result) return;
    const p = this.toLocal(e.global);
    // Tray items: their box at tray scale, with some slack for fingers.
    for (const it of this.items) {
      if (it.where !== 'tray') continue;
      const b = bounds(rotated(product(it.id).shape, it.turns));
      const hw = (b.w * this.trayCell) / 2 + 14;
      const hh = (b.h * this.trayCell) / 2 + 14;
      if (Math.abs(p.x - it.home.x) <= hw && Math.abs(p.y - it.home.y) <= hh) {
        this.drag = { item: it, startX: p.x, startY: p.y, moved: false, offsetY: 0 };
        this.hideGhost();
        return;
      }
    }
    // Items in the bag: grabbed right where the finger is.
    const c = this.toCells(p.x, p.y);
    const uid = this.bag.pick(c.x, c.y);
    if (uid !== null) {
      const it = this.items.find((i) => i.uid === uid)!;
      this.drag = { item: it, startX: p.x, startY: p.y, moved: true, offsetY: 0 };
      this.bag.grab(uid, c.x, c.y);
      this.bagLayer.addChild(it.tile); // on top of the other groceries while held
      haptics.tap();
      sfx(this.game, 'pick');
    }
  }

  private move(e: FederatedPointerEvent): void {
    const d = this.drag;
    if (!d) return;
    const p = this.toLocal(e.global);
    if (!d.moved) {
      if (Math.hypot(p.x - d.startX, p.y - d.startY) < 14) return;
      d.moved = true;
      this.takeFromTray(d.item, p.x, p.y);
    }
    const c = this.toCells(p.x, p.y - d.offsetY);
    this.bag.moveTo(c.x, c.y);
  }

  private up(): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    if (d.item.where === 'tray') {
      this.rotateItem(d.item);
      return;
    }
    // Let go over the bag: it falls in. Anywhere else: back to the tray.
    const body = this.bag.items.get(d.item.uid)!.body;
    const x = body.getPosition().x;
    this.bag.release();
    if (x < 0 || x > this.bag.w) this.backToTray(d.item);
    this.stillFor = 0;
    this.warnedSticking = false;
  }

  // ---------- actions

  private takeFromTray(item: Item, x: number, y: number): void {
    const b = bounds(rotated(product(item.id).shape, item.turns));
    // The item hangs above the finger so the finger does not hide it.
    const offsetY = (b.h * this.cell) / 2 + 30;
    this.drag!.offsetY = offsetY;
    const c = this.toCells(x, y - offsetY);
    this.bag.add(item.uid, item.id, item.turns, c.x, c.y);
    this.bag.grab(item.uid, c.x, c.y);
    item.where = 'bag';
    this.bagLayer.addChild(item.tile);
    this.tweens.killOf(item.tile.scale);
    this.tweens.to(item.tile.scale, { x: 1, y: 1 }, { duration: 0.14, ease: 'backOut' });
    haptics.tap();
    sfx(this.game, 'pick');
    this.layoutTray(this.game.view);
  }

  private backToTray(item: Item): void {
    this.bag.remove(item.uid);
    item.where = 'tray';
    if (item.crack) {
      item.crack.destroy({ children: true });
      item.crack = null;
    }
    item.tile.tint = 0xffffff;
    this.trayLayer.addChild(item.tile);
    const from = { x: item.tile.x, y: item.tile.y, r: item.tile.rotation };
    this.layoutTray(this.game.view);
    const to = { ...item.home };
    const k = this.trayCell / this.cell;
    item.tile.position.set(from.x, from.y);
    item.tile.rotation = from.r;
    item.tile.scale.set(1);
    this.tweens.to(item.tile, { x: to.x, y: to.y, rotation: 0 }, { duration: 0.25, ease: 'quadOut' });
    this.tweens.to(item.tile.scale, { x: k, y: k }, { duration: 0.25, ease: 'quadOut' });
    sfx(this.game, 'pick', 0.9);
  }

  private rotateItem(item: Item): void {
    item.turns = (item.turns + 1) % 4;
    this.buildTile(item);
    sfx(this.game, 'rotate');
    haptics.tap();
    this.layoutTray(this.game.view);
    void pulse(this.tweens, item.tile, 0.12);
  }

  // ---------- loop

  override fixedUpdate(dt: number): void {
    if (this.result) return;
    this.bag.step(dt);
  }

  override update(dt: number): void {
    this.particles.update(dt);
    this.shaker.update(dt);
    tickButtons(this, dt);
    if (this.result) return;
    this.syncBodies();
    for (const ev of this.bag.drain()) {
      const it = this.items.find((i) => i.uid === ev.uid);
      if (!it) continue;
      if (ev.type === 'impact') this.onImpact(it, ev.strength);
      else if (ev.type === 'creak') {
        sfx(this.game, 'crunch', 1.6, 0.35);
        haptics.tap();
        this.flashWarn(tr('crushedWarn'));
      } else if (ev.type === 'crush') this.onCrush(it);
    }
    // Fell out over a wall: back to the tray.
    for (const it of this.items) if (it.where === 'bag' && this.bag.lost(it.uid)) this.backToTray(it);
    this.checkDone(dt);
  }

  private onImpact(it: Item, strength: number): void {
    const p = product(it.id);
    sfx(this.game, 'thud', 1.25 - p.weight * 0.15, 0.25 + strength * 0.8);
    if (strength > 0.6 && p.weight >= 3) {
      haptics.hit();
      this.shaker.add(0.2);
    } else if (strength > 0.3) haptics.tap();
    if (strength > 0.4) {
      this.particles.burst(it.tile.x, it.tile.y + 20, {
        count: 4 + Math.round(strength * 8),
        speed: [60, 180],
        angle: -Math.PI / 2,
        spread: Math.PI * 0.9,
        life: [0.25, 0.5],
        scale: [0.4, 0.8],
        gravity: 500,
        colors: [C.kraftLight, C.kraftDark],
      });
    }
  }

  private onCrush(it: Item): void {
    const shape = rotated(product(it.id).shape, it.turns);
    it.crack = crackOverlay(shape, this.cell);
    it.tile.addChild(it.crack);
    sfx(this.game, 'crunch');
    haptics.error();
    this.shaker.add(0.4);
    this.particles.burst(it.tile.x, it.tile.y, { count: 18, speed: [120, 320], life: [0.3, 0.6], scale: [0.4, 0.9], gravity: 700, colors: [0xfff3c4, 0xf6d36b, 0xffffff] });
    this.flashWarn(tr('crushed'));
    void squash(this.tweens, it.tile, 0.12, 0.25);
  }

  /** Everything in the bag, nothing held and all still for a moment: packed. */
  private checkDone(dt: number): void {
    const allIn = this.items.every((i) => i.where === 'bag');
    if (!allIn || this.drag || this.bag.holding !== null || !this.bag.settled()) {
      this.stillFor = 0;
      return;
    }
    this.stillFor += dt;
    if (this.stillFor < SETTLE_SECONDS) return;
    const sticking = this.items.filter((i) => !this.bag.inside(i.uid));
    if (sticking.length) {
      if (!this.warnedSticking) {
        this.warnedSticking = true;
        this.flashWarn(tr('sticksOut'));
        sfx(this.game, 'nope');
        for (const i of sticking) void pulse(this.tweens, i.tile, 0.1);
      }
      return;
    }
    this.finish();
  }

  private showWarn(text: string): void {
    this.warn.text = text;
    this.tweens.killOf(this.warn);
    this.warn.alpha = 1;
  }

  private flashWarn(text: string): void {
    this.showWarn(text);
    void pulse(this.tweens, this.warn, 0.15);
    this.timers.after(1.1, () => this.tweens.to(this.warn, { alpha: 0 }, { duration: 0.2 }));
  }

  // ---------- end of the bag

  /** The first bag: a finger drags the first item into the bag, again and again, until the player does. */
  private showGhost(): void {
    if (this.drag || this.result || this.items.some((i) => i.where === 'bag')) return;
    const first = this.items.find((i) => i.where === 'tray');
    if (!first) return;
    const hand = emoji(this.game, '👆', 90);
    this.ghost = hand;
    this.ui.addChild(hand);
    const loop = () => {
      if (hand.destroyed) return;
      hand.alpha = 1;
      hand.position.set(first.home.x + 30, first.home.y + 50);
      const to = { x: this.bagX + (this.bag.w * this.cell) / 2 + 30, y: this.bagY + (this.bag.h * this.cell) / 2 + 50 };
      this.tweens.to(hand, { x: to.x, y: to.y }, { duration: 1.1, ease: 'quadInOut', delay: 0.3 });
      this.timers.after(1.5, () => !hand.destroyed && this.tweens.to(hand, { alpha: 0 }, { duration: 0.3 }));
      this.timers.after(2.2, loop);
    };
    loop();
  }

  private hideGhost(): void {
    this.ghost?.destroy();
    this.ghost = null;
  }

  private finish(): void {
    if (this.result) return;
    this.hideGhost();
    markIntro('pack');
    if (this.level.items.some((id) => product(id).fragile)) markIntro('fragile');
    const s = physicsStars(this.bag, this.items.length);
    if (!this.fromTrip) {
      const i = this.level.index;
      save.packStars[i] = Math.max(save.packStars[i] ?? 0, s);
      save.packLevel = i + 1;
      persist();
    }
    sfx(this.game, 'done');
    haptics.success();

    const r = new Container();
    const dim = new Graphics().rect(-2000, -2000, 4000, 4000).fill({ color: C.ink, alpha: 0.35 });
    dim.eventMode = 'static';
    r.addChild(dim);
    const panel = card(560, 520, C.card, 40);
    r.addChild(panel);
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
      ? button(this.game, { label: tr('cook'), width: 260, color: HEX.terracotta, onTap: () => void this.cook() })
      : button(this.game, { label: tr('next'), width: 260, color: HEX.sage, onTap: () => void this.nextBag() });
    if (this.fromTrip) {
      next.position.set(0, 180);
      r.addChild(next);
    } else {
      next.position.set(110, 180);
      const back = button(this.game, { label: tr('back'), width: 200, color: HEX.muted, onTap: () => void this.toHome() });
      back.position.set(-140, 180);
      r.addChild(next, back);
    }
    r.position.set(this.game.view.width / 2, this.game.view.height / 2);
    this.addChild(r);
    this.result = r;
    void popIn(this.tweens, panel, 0.35);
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

  private async cook(): Promise<void> {
    const t = this.fromTrip!;
    if (t.trip.kind === 'self') {
      const { KitchenScene } = await import('./kitchen.ts');
      void this.game.scenes.go(new KitchenScene(t.trip, t.saved, t.items));
      return;
    }
    // Paying without everything is allowed: the dish is made anyway, just not quite as planned.
    const complete = Object.entries(t.trip.list).every(([id, n]) => t.items.filter((x) => x === id).length >= n);
    const { CookedScene } = await import('./cooked.ts');
    void this.game.scenes.go(new CookedScene(t.trip, { saved: t.saved, extraCost: 0, complete }));
  }

  private async toHome(): Promise<void> {
    const { HomeScene } = await import('./home.ts');
    void this.game.scenes.go(new HomeScene());
  }
}

function lerpColor(a: number, b: number, t: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 255) + ((((b >> shift) & 255) - ((a >> shift) & 255)) * t));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
