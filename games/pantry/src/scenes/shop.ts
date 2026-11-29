import { Container, Graphics, Rectangle, Sprite, Text } from 'pixi.js';
import { haptics, Rng } from '@funfactory/core';
import { MATERIALS, popIn, pulse, Scene, squash, Squishy, Touchable, type View } from '@funfactory/kit2d';
import { product } from '../sim/catalog.ts';
import { tr } from '../sim/i18n.ts';
import { materialOf, type MaterialId } from '../sim/materials.ts';
import { price } from '../sim/prices.ts';
import type { Trip } from '../sim/recipes.ts';
import { runToResume, sameTrip, startRun, type DayRun } from '../sim/run.ts';
import { addToBasket, type Basket, basketReceipt, checkBasket, checkoutNote, shelfFor, takeFromBasket } from '../sim/shop.ts';
import { peekSeconds } from '../sim/upgrades.ts';
import { pantryGrid } from '../pantry-view.ts';
import { markIntro, save, saveRun, seen } from '../state.ts';
import { landSound, play, pressSound } from '../sounds.ts';
import { button, C, card, emoji, HEX, label, money, tickButtons } from '../ui.ts';
import { artIcon, artTexture, Backdrop } from '../art.ts';

const COLS = 3;
const ROW_H = 230;
/** Where products stand in a row (the shelf's top surface). */
const BASE = 135;
const COL_W = 230;
/** Shelves content size before scaling to the screen. */
const SHELVES_W = 700;
const PRODUCT = 120;
const CHIP_W = 104;
/** The basket picture's width; the props come from the art (shop/plank, shop/basket, shop/tag). */
const BASKET_W = 700;
/** Hints over the shop picture: a deep sage that reads without an outline. */
const HINT = 0x4f7a4a;

interface Slot {
  id: string;
  material: MaterialId;
  root: Container;
  pic: Container;
  tag: Container;
  squishy: Squishy;
  touch: Touchable;
}

/**
 * The calm shop (redesign v2.0): wooden shelves, products with their tags, a basket at the bottom. A tap puts
 * one pack in the basket, a hold only squeezes it, a tap in the basket puts one back. No clock, no promos:
 * the list is remembered (and can be looked at any time); before paying a gentle note says what is missing.
 */
export class ShopScene extends Scene {
  readonly id = 'shop';
  private backdrop!: Backdrop;
  private readonly trip: Trip;
  private run!: DayRun;
  private title!: Text;
  private hint!: Text;
  private readonly shelves = new Container();
  private readonly wall = new Graphics();
  private slots: Slot[] = [];
  private readonly basketBox = new Container();
  private readonly basketBg = new Graphics();
  private readonly chips = new Container();
  private emptyText!: Text;
  private readonly fx = new Container();
  private readonly bar = new Container();
  private overlay: Container | null = null;
  private pointer: Container | null = null;
  /** First trip: needed products are marked and a hand shows what to tap. */
  private tutorial = false;
  private added = 0;

  constructor(trip: Trip) {
    super();
    this.trip = trip;
  }

  private get forMe(): boolean {
    return this.trip.kind === 'self';
  }

  override enter(): void {
    // Continue today's errand (same shelves and basket after a restart), or start it here.
    const prev = runToResume(save.run, save.day);
    this.run = prev && sameTrip(prev.trip, this.trip) ? prev : startRun(save.day, this.trip);
    if (!this.run.shelf.length) this.run = { ...this.run, shelf: shelfFor(this.trip, new Rng(this.game.rng.int(1, 2 ** 31))) };
    this.run = { ...this.run, stage: 'shop' };
    saveRun(this.run);
    this.tutorial = !this.forMe && !seen('firstTrip');

    this.backdrop = new Backdrop('shop', 0.45);
    this.addChildAt(this.backdrop, 0);
    this.title = label(this.game, tr('shopName'), 44, C.ink, '700');
    const hintText = this.tutorial ? tr('firstTripHint') : this.forMe ? tr('freeHint') : '';
    this.hint = label(this.game, hintText, 26, HINT, '700', { wordWrap: true, wordWrapWidth: 640, align: 'center' });
    this.shelves.addChild(this.wall);
    this.run.shelf.forEach((id, i) => this.shelves.addChild(this.makeSlot(id, i).root));
    this.drawWall();

    this.basketBox.addChild(this.basketBg, this.chips);
    this.emptyText = label(this.game, tr('basketEmpty'), 24, C.ink, '700', { wordWrap: true, wordWrapWidth: 480, align: 'center', stroke: { color: 0xfff6e8, width: 5 } });
    this.emptyText.y = -16;
    this.basketBox.addChild(this.emptyText);
    this.drawBasket();

    const left = this.forMe
      ? button(this.game, { label: tr('callHome'), width: 250, height: 96, fontSize: 32, color: HEX.muted, onTap: () => this.callHome() })
      : button(this.game, { label: tr('listBtn'), width: 250, height: 96, fontSize: 34, color: HEX.muted, onTap: () => this.showList() });
    left.x = -175;
    const pay = button(this.game, { label: tr('toCheckout'), width: 320, height: 96, fontSize: 36, color: HEX.terracotta, onTap: () => this.toCheckout() });
    pay.x = 160;
    this.bar.addChild(left, pay);

    this.addChild(this.title, this.hint, this.shelves, this.basketBox, this.bar, this.fx);
    this.refreshBasket();
    if (this.tutorial) this.timers.after(0.6, () => this.pointAtNext());
    this.game.markReady();
  }

  // ---------- shelves

  private makeSlot(id: string, i: number): Slot {
    const material = materialOf(id);
    const root = new Container();
    const pic = this.picture(id);
    // The paper tag hangs from the shelf's front edge; on the first trip the needed ones are marked.
    const tag = this.tagView(this.tutorial && id in this.trip.list);
    tag.y = 20;
    const name = label(this.game, tr(id), 19, C.ink, '700');
    const k = Math.min(1, 150 / Math.max(1, name.width));
    name.scale.set(k);
    name.y = 62;
    const cost = label(this.game, money(price(id)), 22, C.terracotta, '800');
    cost.y = 86;
    root.addChild(tag, pic, name, cost);
    root.hitArea = new Rectangle(-COL_W / 2 + 6, -PRODUCT - 20, COL_W - 12, PRODUCT + 126);
    root.position.set(SHELVES_W / 2 + ((i % COLS) - (COLS - 1) / 2) * COL_W, Math.floor(i / COLS) * ROW_H + BASE);
    const slot: Slot = { id, material, root, pic, tag, squishy: new Squishy(pic, MATERIALS[material]), touch: new Touchable(root, { space: this.shelves }) };
    slot.touch.on('press', () => {
      if (this.overlay) return;
      slot.squishy.press();
      pressSound(material);
    });
    slot.touch.on('end', (e) => {
      slot.squishy.release();
      // A tap buys one pack; a hold only played with it; a slide away does nothing.
      if (e.outcome === 'tap' && !this.overlay) this.buy(slot);
    });
    this.slots.push(slot);
    return slot;
  }

  private picture(id: string): Container {
    const t = artTexture('prod', id);
    if (t) {
      const s = new Sprite(t);
      s.anchor.set(0.5, 0.96);
      s.scale.set(PRODUCT / Math.max(t.width, t.height));
      return s;
    }
    const wrap = new Container();
    const e = emoji(this.game, product(id).emoji, PRODUCT * 0.75);
    e.y = -PRODUCT * 0.42;
    wrap.addChild(e);
    return wrap;
  }

  /** A paper tag (from the art, or drawn), about 176 × 86, hanging down from its top edge. */
  private tagView(marked: boolean): Container {
    const c = new Container();
    const t = artTexture('shop', 'tag');
    if (t) {
      const s = new Sprite(t);
      s.anchor.set(0.5, 0);
      s.width = 176;
      s.height = 86;
      c.addChild(s);
    } else c.addChild(new Graphics().roundRect(-88, 4, 176, 80, 12).fill({ color: 0xfffdf6 }).stroke({ color: C.line, width: 2 }));
    if (marked) c.addChild(new Graphics().roundRect(-92, 0, 184, 90, 16).stroke({ color: C.sage, width: 5 }));
    return c;
  }

  /** The shop's back wall and a wooden shelf under each row. */
  private drawWall(): void {
    const rows = Math.ceil(this.run.shelf.length / COLS);
    const h = rows * ROW_H + 5;
    const g = this.wall.clear();
    g.roundRect(0, -10, SHELVES_W, h + 10, 24).fill({ color: 0xf7e6cc });
    g.roundRect(0, -10, SHELVES_W, h + 10, 24).stroke({ color: 0xc98a52, width: 4, alpha: 0.55 });
    const t = artTexture('shop', 'plank');
    for (let r = 0; r < rows; r++) {
      const y = r * ROW_H + BASE;
      if (t) {
        // The plank's top surface is its upper two thirds: products stand in the middle of it.
        const plank = new Sprite(t);
        plank.anchor.set(0.5, 0.32);
        plank.width = SHELVES_W - 16;
        plank.height = 52;
        plank.position.set(SHELVES_W / 2, y);
        this.shelves.addChildAt(plank, this.shelves.getChildIndex(this.wall) + 1);
      } else {
        g.rect(12, y - 4, SHELVES_W - 24, 20).fill({ color: C.kraft });
        g.rect(12, y + 12, SHELVES_W - 24, 6).fill({ color: C.kraftDark, alpha: 0.7 });
      }
    }
  }

  // ---------- basket

  private buy(slot: Slot): void {
    this.run = { ...this.run, basket: addToBasket(this.run.basket, slot.id) };
    saveRun(this.run);
    slot.squishy.poke(1);
    play('pop', 0.8);
    haptics.tap();
    this.added += 1;
    this.refreshBasket();
    this.fly(slot);
    this.hidePointer();
    if (this.tutorial) {
      // After the first pack: the hold; after the second: taking things back out.
      if (this.added === 1) this.setHint(tr('holdHint'));
      else if (this.added === 2) this.setHint(tr('takeOutHint'));
      this.timers.after(0.9, () => this.pointAtNext());
    }
  }

  private takeOut(id: string): void {
    if (this.overlay) return;
    this.run = { ...this.run, basket: takeFromBasket(this.run.basket, id) };
    saveRun(this.run);
    play('pop', 0.6, 0.8);
    haptics.tap();
    this.refreshBasket();
    const slot = this.slots.find((s) => s.id === id);
    slot?.squishy.land(0.6);
  }

  /** A copy of the product flies from the shelf into its place in the basket. */
  private fly(slot: Slot): void {
    const chip = this.chips.children.find((c) => c.label === slot.id) as Container | undefined;
    const from = this.toLocal(slot.root.toGlobal({ x: 0, y: -PRODUCT / 2 }));
    const to = chip ? this.toLocal(chip.toGlobal({ x: 0, y: -12 })) : this.toLocal(this.basketBox.toGlobal({ x: 0, y: 0 }));
    const f = artIcon(this.game, 'prod', slot.id, PRODUCT * this.shelves.scale.x, product(slot.id).emoji);
    f.position.copyFrom(from);
    this.fx.addChild(f);
    if (chip) chip.alpha = 0;
    const t = 0.42;
    this.tweens.to(f, { x: to.x }, { duration: t, ease: 'quadOut' });
    this.tweens.to(f.scale, { x: f.scale.x * 0.55, y: f.scale.y * 0.55 }, { duration: t, ease: 'quadIn' });
    const drop = this.tweens.to(f, { y: to.y }, { duration: t, ease: 'backIn' });
    void drop.done.then(() => {
      f.destroy();
      if (chip && !chip.destroyed) {
        chip.alpha = 1;
        void squash(this.tweens, chip, 0.18, 0.3);
      }
      landSound(slot.material, 0.3);
    });
  }

  private refreshBasket(): void {
    for (const c of [...this.chips.children]) c.destroy({ children: true });
    const entries = Object.entries(this.run.basket);
    this.emptyText.visible = entries.length === 0;
    const perRow = 6;
    const rows = Math.ceil(entries.length / perRow);
    const k = rows > 2 ? 2 / rows : 1;
    entries.forEach(([id, n], i) => {
      const chip = this.chip(id, n);
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, entries.length - row * perRow);
      chip.scale.set(k * (rows > 1 ? 0.82 : 1));
      const w = CHIP_W * chip.scale.x;
      // Inside the basket: above its front rim.
      chip.position.set((i % perRow - (inRow - 1) / 2) * w, rows > 1 ? (row - (rows - 1) / 2) * 92 * k - 12 : -14);
      this.chips.addChild(chip);
    });
  }

  private chip(id: string, n: number): Container {
    const c = new Container();
    c.label = id;
    const icon = artIcon(this.game, 'prod', id, 72, product(id).emoji);
    icon.y = -14;
    const qty = label(this.game, `×${n}`, 24, C.ink, '800', { stroke: { color: 0xffffff, width: 5 } });
    qty.y = 34;
    // A small "take out" mark.
    const minus = new Graphics().circle(34, -42, 15).fill({ color: C.terracotta });
    const dash = label(this.game, '−', 24, 0xffffff, '800');
    dash.position.set(34, -43);
    c.addChild(icon, qty, minus, dash);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new Rectangle(-CHIP_W / 2, -60, CHIP_W, 116);
    c.on('pointertap', () => this.takeOut(id));
    return c;
  }

  private drawBasket(): void {
    const t = artTexture('shop', 'basket');
    if (t) {
      const s = new Sprite(t);
      s.anchor.set(0.5);
      s.width = BASKET_W;
      s.height = (BASKET_W * t.height) / t.width;
      this.basketBox.addChildAt(s, 0);
      return;
    }
    const g = this.basketBg.clear();
    const w = 680;
    const h = 200;
    g.roundRect(-w / 2 + 6, -h / 2 + 10, w, h, 34).fill({ color: C.ink, alpha: 0.12 });
    g.roundRect(-w / 2, -h / 2, w, h, 34).fill({ color: C.kraft });
    // Wicker: rows of weave.
    for (let y = -h / 2 + 34; y < h / 2 - 10; y += 26) g.roundRect(-w / 2 + 16, y, w - 32, 6, 3).fill({ color: C.kraftDark, alpha: 0.3 });
    g.roundRect(-w / 2 - 8, -h / 2 - 12, w + 16, 28, 14).fill({ color: C.kraftDark });
  }

  // ---------- list, pantry, checkout

  private showList(): void {
    const o = this.panel();
    const entries = Object.entries(this.trip.list);
    const h = 150 + entries.length * 70;
    const paper = card(560, h, 0xfffdf6, 24);
    const title = label(this.game, tr('shoppingList'), 40, C.ink, '700');
    title.y = -h / 2 + 50;
    o.addChild(paper, title);
    entries.forEach(([id, n], i) => {
      const y = -h / 2 + 120 + i * 70;
      const icon = artIcon(this.game, 'prod', id, 56, product(id).emoji);
      icon.position.set(-200, y);
      const name = label(this.game, n > 1 ? `${tr(id)} ×${n}` : tr(id), 30, C.ink, '600');
      name.anchor.set(0, 0.5);
      name.position.set(-150, y);
      o.addChild(icon, name);
    });
    const close = button(this.game, { label: tr('hideList'), width: 320, height: 88, fontSize: 30, color: HEX.sage, onTap: () => this.closeOverlay() });
    close.y = h / 2 + 70;
    o.addChild(close);
    play('page');
    void popIn(this.tweens, paper, 0.25);
  }

  /** For yourself: a short look at the pantry at home (a longer one with the board on the fridge). */
  private callHome(): void {
    const o = this.panel();
    const grid = pantryGrid(this.game, save.pantry, save.day, 4, Object.keys(this.trip.needs));
    const k = Math.min(1, 640 / Math.max(1, grid.width), (this.game.view.height * 0.6) / Math.max(1, grid.height));
    grid.scale.set(k);
    grid.y = -grid.height / 2;
    const bg = new Graphics().roundRect(-340, -grid.height / 2 - 70, 680, grid.height + 110, 36).fill({ color: C.card });
    const title = label(this.game, tr('pantry'), 34, C.ink, '800');
    title.y = -grid.height / 2 - 36;
    o.addChild(bg, title, grid);
    void popIn(this.tweens, bg, 0.2);
    haptics.tap();
    this.timers.after(peekSeconds(save.upgrades), () => this.closeOverlay());
  }

  private toCheckout(): void {
    if (this.overlay) return;
    const note = this.forMe ? null : checkoutNote(checkBasket(this.run.basket, this.trip.list));
    if (Object.keys(this.run.basket).length === 0 && this.forMe) {
      this.setHint(tr('basketEmpty'));
      return;
    }
    if (!note) {
      void this.pay();
      return;
    }
    // A gentle note, never a wall: look at the list, go back to the shelves, or pay as it is.
    const o = this.panel();
    o.addChild(card(600, 530, C.card, 36));
    const text = label(this.game, tr(note.key, { n: note.n }), 32, C.ink, '700', { wordWrap: true, wordWrapWidth: 520, align: 'center', lineHeight: 42 });
    text.y = -180;
    o.addChild(text);
    if (note.key === 'extraSome') {
      const yes = button(this.game, { label: tr('payYes'), width: 400, height: 96, fontSize: 34, color: HEX.terracotta, onTap: () => void this.pay() });
      yes.y = -20;
      const back = button(this.game, { label: tr('backToShelves'), width: 400, height: 96, fontSize: 32, color: HEX.sage, onTap: () => this.closeOverlay() });
      back.y = 100;
      o.addChild(yes, back);
    } else {
      const look = button(this.game, { label: tr('showList'), width: 400, height: 96, fontSize: 34, color: HEX.terracotta, onTap: () => this.showList() });
      look.y = -60;
      const back = button(this.game, { label: tr('backToShelves'), width: 400, height: 96, fontSize: 32, color: HEX.sage, onTap: () => this.closeOverlay() });
      back.y = 52;
      const anyway = button(this.game, { label: tr('payAnyway'), width: 300, height: 88, fontSize: 28, color: HEX.muted, onTap: () => void this.pay() });
      anyway.y = 166;
      o.addChild(look, back, anyway);
    }
    play('page', 0.6);
  }

  private async pay(): Promise<void> {
    this.closeOverlay();
    this.run = { ...this.run, stage: 'pack' };
    saveRun(this.run);
    if (!this.forMe) markIntro('firstTrip');
    const { ReceiptScene } = await import('./receipt.ts');
    void this.game.scenes.go(new ReceiptScene(basketReceipt(this.run.basket), this.trip));
  }

  // ---------- helpers

  /** A modal layer over the shop (one at a time); a tap on the dim closes it. */
  private panel(): Container {
    this.closeOverlay();
    const o = new Container();
    const dim = new Graphics().rect(-2000, -2000, 4000, 4000).fill({ color: C.ink, alpha: 0.35 });
    dim.eventMode = 'static';
    dim.on('pointertap', () => this.closeOverlay());
    o.addChild(dim);
    o.position.set(this.game.view.width / 2, this.game.view.height / 2);
    this.overlay = o;
    this.addChild(o);
    for (const s of this.slots) s.touch.cancel();
    return o;
  }

  private closeOverlay(): void {
    this.overlay?.destroy({ children: true });
    this.overlay = null;
  }

  private setHint(text: string): void {
    this.hint.text = text;
    void pulse(this.tweens, this.hint, 0.06, 0.25);
  }

  /** First trip: a hand over the next product still missing from the basket. */
  private pointAtNext(): void {
    this.hidePointer();
    const next = this.slots.find((s) => (this.run.basket[s.id] ?? 0) < (this.trip.list[s.id] ?? 0));
    if (!next || this.overlay) return;
    const hand = emoji(this.game, '👆', 64);
    const p = new Container();
    p.addChild(hand);
    p.position.set(next.root.x + 40, next.root.y - 20);
    this.shelves.addChild(p);
    this.pointer = p;
    this.tweens.to(hand, { y: -18 }, { duration: 0.45, ease: 'sineInOut', yoyo: true, repeat: -1 });
  }

  private hidePointer(): void {
    this.pointer?.destroy({ children: true });
    this.pointer = null;
  }

  override update(dt: number): void {
    tickButtons(this, dt);
    for (const s of this.slots) {
      s.touch.update(dt);
      s.squishy.update(dt);
    }
  }

  override exit(): void {
    for (const s of this.slots) s.touch.destroy();
  }

  override resize(view: View): void {
    this.backdrop.layout(view);
    const cx = view.width / 2;
    const top = view.safe.top;
    const bottom = view.height - view.safe.bottom;
    this.title.position.set(cx, top + 52);
    this.hint.position.set(cx, top + 108);
    this.bar.position.set(cx, bottom - 64);
    const basketY = bottom - 140 - 112;
    this.basketBox.position.set(cx, basketY);
    const shelvesTop = top + 150;
    const rows = Math.ceil(this.run.shelf.length / COLS);
    const room = basketY - 140 - shelvesTop;
    const k = Math.min(1, room / (rows * ROW_H + 15), (view.width - 20) / SHELVES_W);
    this.shelves.scale.set(k);
    this.shelves.position.set(cx - (SHELVES_W * k) / 2, shelvesTop + 10 * k);
    this.overlay?.position.set(cx, view.height / 2);
  }
}
