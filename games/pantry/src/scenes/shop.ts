import { Container, type FederatedPointerEvent, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js';
import { haptics, Rng } from '@appslab/core';
import { alphaMask, type AlphaMask, MATERIALS, popIn, pulse, Scene, squash, Squishy, Touchable, type View } from '@appslab/kit2d';
import { product } from '../sim/catalog.ts';
import { decor } from '../sim/decor.ts';
import { difficulty } from '../sim/difficulty.ts';
import { tr } from '../sim/i18n.ts';
import { LAYOUTS } from '../sim/layouts.ts';
import { materialOf, type MaterialId } from '../sim/materials.ts';
import { price } from '../sim/prices.ts';
import { priceToday, promoOf, type Promo, shopPromos } from '../sim/promos.ts';
import type { Trip } from '../sim/recipes.ts';
import { runToResume, sameTrip, startRun, type DayRun } from '../sim/run.ts';
import { basketOf, type Fixture, type Holder, type LevelParams, placeLevel, progress, putBack, type SceneLayout, type SceneObject, PRODUCT_SIZE } from '../sim/scene.ts';
import { basketReceipt, checkBasket, checkoutNote } from '../sim/shop.ts';
import { peekSeconds } from '../sim/upgrades.ts';
import { pantryGrid } from '../pantry-view.ts';
import { markIntro, save, saveRun, seen } from '../state.ts';
import { landSound, play, pressSound } from '../sounds.ts';
import { button, C, card, emoji, HEX, label, money, tickButtons } from '../ui.ts';
import { artIcon, artTexture } from '../art.ts';

const BASKET_W = 300;
const CHIP_W = 52;
const HINT = 0x4f7a4a;
/** Closest zoom (the whole shop fits at 1). */
const ZOOM_MAX = 2.6;
/** The zoom button goes to this level and back. */
const ZOOM_STEP = 2;
/** Products in the back row of a shelf sit a little in shadow; the rest take the room's warm light. */
const BACK_TINT = 0xe2d5c6;
const WARM_TINT = 0xf8f1e8;

/** Anything in the scene that reacts to touch: a product, a prop, a crate front, a fixture. */
interface Thing {
  /** The scene object (products and props placed by the generator); null for holders and fixtures. */
  obj: SceneObject | null;
  root: Container;
  pic: Sprite | Container;
  squishy: Squishy | null;
  material: MaterialId;
  mask: AlphaMask | null;
}

/**
 * The Hidden Object shop (spec v3.0, owner's notes 2026-11-30): a crowded little market. Products to find stand
 * among look-alikes and props, some deeper on the shelves or inside crates. Pinch (or the magnifier button) to
 * look closer, drag to look around. A tap takes one pack, a hold only squeezes it, a tap in the basket puts it
 * back. Promotions have stickers and shelf tags; leaflet offers are marked too.
 */
export class ShopScene extends Scene {
  readonly id = 'shop';
  private readonly trip: Trip;
  private run!: DayRun;
  private layout!: SceneLayout;
  private objects: SceneObject[] = [];
  private promos: Promo[] = [];
  private readonly world = new Container();
  private readonly objLayer = new Container();
  private things: Thing[] = [];
  private byId = new Map<string, Thing>();
  private touch!: Touchable;
  private pressed: Thing | null = null;
  /** World placement (animated by tweens, applied in update). */
  private readonly cam = { s: 1, x: 0, y: 0 };
  private baseScale = 1;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch: { dist: number; s: number; scene: { x: number; y: number } } | null = null;
  private readonly top = new Container();
  private title!: Text;
  private counter!: Text;
  private counterPill = new Graphics();
  private hint!: Text;
  private hintPill = new Graphics();
  private zoomBtn = new Container();
  private zoomIcon = new Graphics();
  private readonly basketBox = new Container();
  private readonly chips = new Container();
  private emptyText!: Text;
  private info: Text | null = null;
  private readonly fx = new Container();
  private readonly bar = new Container();
  private overlay: Container | null = null;
  private pointer: Container | null = null;
  private tutorial = false;
  private found = 0;

  constructor(trip: Trip) {
    super();
    this.trip = trip;
  }

  private get forMe(): boolean {
    return this.trip.kind === 'self';
  }

  override enter(): void {
    this.setupLevel();
    this.tutorial = !this.forMe && !seen('firstTrip');

    // The scene, in scene units: background, then everything by depth.
    const [bgGroup, bgItem] = this.layout.background.split('/');
    const bg = artTexture(bgGroup!, bgItem!);
    if (bg) {
      const s = new Sprite(bg);
      s.width = this.layout.width;
      s.height = this.layout.height;
      this.world.addChild(s);
    } else this.world.addChild(new Graphics().rect(0, 0, this.layout.width, this.layout.height).fill({ color: C.kraftLight }));
    this.objLayer.sortableChildren = true;
    this.world.addChild(this.objLayer);
    for (const h of this.layout.holders) this.makeHolder(h);
    for (const f of this.layout.fixtures) this.makeFixture(f);
    for (const o of this.objects) this.makeObject(o);
    for (const id of this.run.taken) {
      const t = this.byId.get(id);
      if (t) t.root.visible = false;
    }
    if (new URLSearchParams(location.search).has('anchors')) this.world.addChild(this.debugOverlay());
    this.addChild(this.world);
    this.wireTouch();

    // Top: shop name, progress, the magnifier; a hint under them on the first trip.
    this.title = label(this.game, tr('shopName'), 30, C.ink, '700', { stroke: { color: 0xfff6e8, width: 6 } });
    this.counter = label(this.game, '', 26, C.ink, '700');
    this.hint = label(this.game, this.tutorial ? tr('firstTripHint') : this.forMe ? tr('freeHint') : '', 24, HINT, '700', { wordWrap: true, wordWrapWidth: 560, align: 'center' });
    this.buildZoomButton();
    this.top.addChild(this.counterPill, this.title, this.counter, this.hintPill, this.hint, this.zoomBtn);

    // Bottom: one compact row with the list, the basket and the checkout.
    const basket = artTexture('shop', 'basket');
    if (basket) {
      const s = new Sprite(basket);
      s.anchor.set(0.5);
      s.width = BASKET_W;
      s.height = (BASKET_W * basket.height) / basket.width;
      this.basketBox.addChild(s);
    } else this.basketBox.addChild(new Graphics().roundRect(-BASKET_W / 2, -50, BASKET_W, 100, 30).fill({ color: C.kraft }));
    this.emptyText = label(this.game, tr('basketEmpty'), 17, C.ink, '700', { stroke: { color: 0xfff6e8, width: 4 }, wordWrap: true, wordWrapWidth: 230, align: 'center' });
    this.emptyText.y = -6;
    this.basketBox.addChild(this.chips, this.emptyText);
    const left = this.forMe
      ? button(this.game, { label: tr('callHome'), width: 176, height: 92, fontSize: 28, color: HEX.muted, onTap: () => this.callHome() })
      : button(this.game, { label: tr('listBtn'), width: 176, height: 92, fontSize: 30, color: HEX.muted, onTap: () => this.showList() });
    left.x = -262;
    const pay = button(this.game, { label: tr('toCheckout'), width: 186, height: 92, fontSize: 30, color: HEX.terracotta, onTap: () => this.toCheckout() });
    pay.x = 258;
    this.bar.addChild(left, pay);

    this.addChild(this.top, this.basketBox, this.bar, this.fx);
    this.refresh();
    if (this.tutorial && this.run.taken.length === 0) this.timers.after(1.2, () => this.pointAtOne());
    this.game.markReady();
  }

  /** Today's errand: the same level, seed and promotions after a restart, or a fresh one. */
  private setupLevel(): void {
    const prev = runToResume(save.run, save.day);
    this.run = prev && sameTrip(prev.trip, this.trip) ? prev : startRun(save.day, this.trip);
    if (!this.run.seed) this.run = { ...this.run, seed: this.game.rng.int(1, 2 ** 31 - 1), level: save.level, taken: [] };
    this.layout = LAYOUTS[this.run.seed % LAYOUTS.length]!;
    this.objects = placeLevel(this.layout, this.levelParams(), new Rng(this.run.seed));
    const products = [...new Set(this.objects.filter((o) => o.role !== 'decor').map((o) => o.item))];
    // Leaflet offers join here once the leaflet exists (spec v3.0, phase D).
    this.promos = shopPromos(new Rng(this.run.seed ^ 0x5bd1), products, difficulty(this.run.level).promos);
    // A save from an older shop (other objects) keeps nothing that does not exist any more.
    const ids = new Set(this.objects.map((o) => o.id));
    const taken = (this.run.taken ?? []).filter((id) => ids.has(id));
    this.run = { ...this.run, stage: 'shop', taken, basket: basketOf(this.objects, taken), promos: this.promos };
    saveRun(this.run);
  }

  private levelParams(): LevelParams {
    const d = difficulty(this.run.level);
    const targets = this.forMe ? Object.fromEntries(Object.keys(this.trip.needs).map((id) => [id, this.trip.list[id] ?? 1])) : this.trip.list;
    return { targets, fill: d.fill, decor: d.decor, similar: d.similar, gap: d.gap, minVisible: d.minVisible, minTouch: d.minTouch };
  }

  // ---------- building the scene

  private makeObject(o: SceneObject): void {
    const isProduct = o.role !== 'decor';
    const material = isProduct ? materialOf(o.item) : decor(o.item).material;
    const root = new Container();
    const size = PRODUCT_SIZE * o.scale;
    const t = isProduct ? artTexture('prod', o.item) : artTexture('ho2', o.item);
    let pic: Sprite | Container;
    if (t) {
      const s = new Sprite(t);
      s.anchor.set(0.5, o.hangs ? 0.03 : 0.97);
      s.scale.set(size / Math.max(t.width, t.height));
      s.tint = o.back ? BACK_TINT : WARM_TINT;
      pic = s;
    } else {
      // Missing art: products fall back to their emoji, props to a soft placeholder.
      pic = new Container();
      if (isProduct) {
        const e = emoji(this.game, product(o.item).emoji, size * 0.75);
        e.y = -size * 0.42;
        pic.addChild(e);
      } else pic.addChild(new Graphics().roundRect(-size * 0.3, o.hangs ? 0 : -size * 0.6, size * 0.6, size * 0.6, 12).fill({ color: C.kraft, alpha: 0.8 }));
    }
    pic.rotation = o.rotation;
    if (!o.hangs) root.addChild(new Graphics().ellipse(0, -2, size * 0.34, size * 0.065).fill({ color: 0x3a2a1e, alpha: o.back ? 0.14 : 0.22 }));
    root.addChild(pic);
    const promo = isProduct ? promoOf(this.promos, o.item) : undefined;
    if (promo) this.addPromoMarks(root, size, promo, !o.back && o.surface !== 'basket');
    root.position.set(o.x, o.y);
    root.zIndex = o.z;
    this.objLayer.addChild(root);
    const thing: Thing = { obj: o, root, pic, squishy: new Squishy(pic, MATERIALS[material]), material, mask: pic instanceof Sprite ? alphaMask(pic.texture) : null };
    this.things.push(thing);
    this.byId.set(o.id, thing);
  }

  /** A sticker on the pack and, on the front of a shelf, a little paper tag under it. */
  private addPromoMarks(root: Container, size: number, promo: Promo, tag: boolean): void {
    const k = size / PRODUCT_SIZE;
    const pct = tr('promoTag', { p: Math.round(promo.discount * 100) });
    const sticker = new Container();
    sticker.addChild(new Graphics().circle(0, 0, 21).fill({ color: promo.leaflet ? 0x7fae7a : 0xf2c14e }).stroke({ color: 0xffffff, width: 3 }));
    const t = label(this.game, pct, 15, promo.leaflet ? 0xffffff : 0xb23a22, '800');
    sticker.addChild(t);
    sticker.scale.set(k);
    sticker.position.set(size * 0.3, -size * 0.78);
    sticker.rotation = 0.18;
    root.addChild(sticker);
    if (!tag) return;
    const card = new Container();
    const text = label(this.game, promo.leaflet ? `${pct} ${tr('leafletTag')}` : pct, 14, 0xb23a22, '800');
    const w = text.width + 16;
    card.addChild(new Graphics().roundRect(-w / 2, 0, w, 24, 6).fill({ color: 0xfffaf0 }).stroke({ color: 0xd9553a, width: 2 }), text);
    text.y = 12;
    card.scale.set(Math.max(0.75, k));
    card.position.set(0, 6);
    root.addChild(card);
  }

  private makeHolder(h: Holder): void {
    const [group, item] = h.art.split('/');
    const t = artTexture(group!, item!);
    if (!t) return;
    const k = h.w / t.width;
    // The whole crate behind its goods, and its front part again in front of them.
    const back = new Sprite(t);
    back.anchor.set(0.5, 1);
    back.scale.set(k);
    back.position.set(h.x, h.y);
    back.zIndex = h.z * 1000 - 1;
    const f = t.frame;
    const frontTex = new Texture({ source: t.source, frame: new Rectangle(f.x, f.y + f.height * (1 - h.front), f.width, f.height * h.front) });
    const front = new Sprite(frontTex);
    front.anchor.set(0.5, 1);
    front.scale.set(k);
    const root = new Container();
    root.position.set(h.x, h.y);
    root.zIndex = h.z * 1000 + 900;
    root.addChild(front);
    this.objLayer.addChild(back, root);
    this.things.push({ obj: null, root, pic: front, squishy: null, material: 'hard', mask: alphaMask(frontTex) });
  }

  private makeFixture(fx: Fixture): void {
    const [group, item] = fx.art.split('/');
    const t = artTexture(group!, item!);
    if (!t) return;
    const pic = new Sprite(t);
    pic.anchor.set(0.5, 0.97);
    pic.scale.set(fx.w / t.width);
    const root = new Container();
    root.addChild(pic);
    root.position.set(fx.x, fx.y);
    root.zIndex = fx.z * 1000;
    this.objLayer.addChild(root);
    this.things.push({ obj: null, root, pic, squishy: new Squishy(pic, MATERIALS.springy), material: 'springy', mask: alphaMask(t) });
  }

  private buildZoomButton(): void {
    const bg = new Graphics().circle(0, 0, 44).fill({ color: 0xfff6e8, alpha: 0.94 }).stroke({ color: C.kraftDark, width: 3, alpha: 0.6 });
    this.zoomBtn.addChild(bg, this.zoomIcon);
    this.zoomBtn.eventMode = 'static';
    this.zoomBtn.cursor = 'pointer';
    this.zoomBtn.hitArea = new Rectangle(-48, -48, 96, 96);
    this.zoomBtn.accessibleTitle = tr('zoomIn');
    this.zoomBtn.on('pointertap', () => {
      if (this.overlay) return;
      void squash(this.tweens, this.zoomBtn, 0.12, 0.25);
      haptics.tap();
      play('page', 0.4, 1.4);
      const zoomed = this.cam.s > this.baseScale * 1.3;
      const v = this.game.view;
      this.zoomTo(zoomed ? 1 : ZOOM_STEP, { x: v.width / 2, y: v.height * 0.45 }, true);
    });
    this.drawZoomIcon();
  }

  /** A magnifier with a plus (zoom in) or a minus (back to the whole shop). */
  private drawZoomIcon(): void {
    const zoomed = this.cam.s > this.baseScale * 1.3;
    const g = this.zoomIcon.clear();
    g.circle(-5, -5, 16).stroke({ color: C.ink, width: 5 });
    g.moveTo(7, 7).lineTo(22, 22).stroke({ color: C.ink, width: 7, cap: 'round' });
    g.moveTo(-13, -5).lineTo(3, -5).stroke({ color: C.ink, width: 4, cap: 'round' });
    if (!zoomed) g.moveTo(-5, -13).lineTo(-5, 3).stroke({ color: C.ink, width: 4, cap: 'round' });
  }

  // ---------- camera: zoom and look around

  /** Zoom to `z` (1 = whole shop) keeping the scene point under `focus` (screen units) in place. */
  private zoomTo(z: number, focus: { x: number; y: number }, animate: boolean): void {
    const s = this.baseScale * Math.max(1, Math.min(ZOOM_MAX, z));
    const scene = { x: (focus.x - this.cam.x) / this.cam.s, y: (focus.y - this.cam.y) / this.cam.s };
    const target = this.clamp({ s, x: focus.x - scene.x * s, y: focus.y - scene.y * s });
    this.tweens.killOf(this.cam);
    if (animate) this.tweens.to(this.cam, target, { duration: 0.35, ease: 'sineInOut' });
    else Object.assign(this.cam, target);
    this.timers.after(animate ? 0.36 : 0, () => this.drawZoomIcon());
  }

  /** Keep the shop covering the screen. */
  private clamp(c: { s: number; x: number; y: number }): { s: number; x: number; y: number } {
    const v = this.game.view;
    const w = this.layout.width * c.s;
    const h = this.layout.height * c.s;
    return { s: c.s, x: Math.min(0, Math.max(v.width - w, c.x)), y: Math.min(0, Math.max(v.height - h, c.y)) };
  }

  private applyCamera(): void {
    this.world.scale.set(this.cam.s);
    this.world.position.set(this.cam.x, this.cam.y);
  }

  // ---------- touch

  /** The front-most thing under a point (screen units), by the pictures' alpha. */
  private pick(x: number, y: number): Thing | null {
    const global = this.toGlobal({ x, y });
    const all = this.things.filter((t) => t.root.visible).sort((a, b) => b.root.zIndex - a.root.zIndex);
    for (const t of all) {
      const pic = t.pic;
      if (pic instanceof Sprite && t.mask) {
        if (t.mask.hits(pic, pic.toLocal(global))) return t;
      } else if (pic.getBounds().containsPoint(global.x, global.y)) return t;
    }
    return null;
  }

  private wireTouch(): void {
    // One finger: tap, hold or (when zoomed) drag to look around. Two fingers: pinch to zoom.
    this.world.eventMode = 'static';
    this.world.hitArea = new Rectangle(0, 0, this.layout.width, this.layout.height);
    this.touch = new Touchable(this.world, { space: this, draggable: true, moveTolerance: 14 });
    this.touch.on('press', (p) => {
      if (this.overlay || this.pinch) return;
      this.pressed = this.pick(p.x, p.y);
      const t = this.pressed;
      if (!t) return;
      t.squishy?.press();
      if (t.obj) pressSound(t.material);
    });
    this.touch.on('dragStart', () => {
      this.pressed?.squishy?.release();
      this.pressed = null;
    });
    this.touch.on('drag', (p) => {
      if (this.pinch || this.cam.s <= this.baseScale * 1.01) return;
      this.tweens.killOf(this.cam);
      Object.assign(this.cam, this.clamp({ s: this.cam.s, x: this.cam.x + p.dx, y: this.cam.y + p.dy }));
    });
    this.touch.on('end', (e) => {
      const t = this.pressed;
      this.pressed = null;
      if (!t) return;
      t.squishy?.release();
      if (e.outcome !== 'tap' || this.overlay) return;
      // A tap on a product takes one pack; props, crates and fixtures only answer.
      if (t.obj && t.obj.role !== 'decor' && t.root.visible) this.take(t);
      else if (t.squishy) {
        t.squishy.poke(1);
        landSound(t.material, 0.3);
      }
    });
    this.world.on('pointerdown', this.onPointerDown);
    this.world.on('globalpointermove', this.onPointerMove);
    this.world.on('pointerup', this.onPointerUp);
    this.world.on('pointerupoutside', this.onPointerUp);
    this.world.on('pointercancel', this.onPointerUp);
  }

  private readonly onPointerDown = (e: FederatedPointerEvent): void => {
    this.pointers.set(e.pointerId, { x: e.global.x, y: e.global.y });
    if (this.pointers.size === 2 && !this.overlay) {
      // Two fingers: whatever the first finger started is cancelled (nothing is bought), and the pinch begins.
      this.touch.cancel();
      this.pressed?.squishy?.release();
      this.pressed = null;
      const [a, b] = [...this.pointers.values()];
      const mid = this.toLocal({ x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 });
      this.tweens.killOf(this.cam);
      this.pinch = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y), s: this.cam.s, scene: { x: (mid.x - this.cam.x) / this.cam.s, y: (mid.y - this.cam.y) / this.cam.s } };
    }
  };

  private readonly onPointerMove = (e: FederatedPointerEvent): void => {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, { x: e.global.x, y: e.global.y });
    if (!this.pinch || this.pointers.size < 2) return;
    const [a, b] = [...this.pointers.values()];
    const mid = this.toLocal({ x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 });
    const s = Math.max(this.baseScale, Math.min(this.baseScale * ZOOM_MAX, (this.pinch.s * Math.hypot(a!.x - b!.x, a!.y - b!.y)) / Math.max(1, this.pinch.dist)));
    Object.assign(this.cam, this.clamp({ s, x: mid.x - this.pinch.scene.x * s, y: mid.y - this.pinch.scene.y * s }));
  };

  private readonly onPointerUp = (e: FederatedPointerEvent): void => {
    this.pointers.delete(e.pointerId);
    if (this.pinch && this.pointers.size < 2) {
      this.pinch = null;
      this.drawZoomIcon();
    }
  };

  // ---------- basket

  private take(t: Thing): void {
    const o = t.obj!;
    this.run = { ...this.run, taken: [...this.run.taken, o.id] };
    this.syncBasket();
    play('pop', 0.8);
    haptics.tap();
    this.hidePointer();
    this.fly(t);
    t.root.visible = false;
    this.showInfo(o.item);
    if (this.tutorial) {
      if (this.run.taken.length === 1) this.setHint(tr('holdHint'));
      else if (this.run.taken.length === 2) this.setHint(tr('takeOutHint'));
    }
  }

  private takeOut(productId: string): void {
    if (this.overlay) return;
    const before = this.run.taken;
    const after = putBack(this.objects, before, productId);
    const back = before.find((id) => !after.includes(id));
    this.run = { ...this.run, taken: after };
    this.syncBasket();
    play('pop', 0.6, 0.8);
    haptics.tap();
    const t = back ? this.byId.get(back) : undefined;
    if (t) {
      // Back to its place in the shop.
      t.root.visible = true;
      void popIn(this.tweens, t.root, 0.3);
      this.timers.after(0.2, () => {
        t.squishy?.land(0.6);
        landSound(t.material, 0.4);
      });
    }
  }

  private syncBasket(): void {
    this.run = { ...this.run, basket: basketOf(this.objects, this.run.taken) };
    saveRun(this.run);
    this.refresh();
  }

  /** A copy of the product flies from its place into the basket. */
  private fly(t: Thing): void {
    const o = t.obj!;
    const chip = this.chips.children.find((c) => c.label === o.item) as Container | undefined;
    const from = this.toLocal(t.root.toGlobal({ x: 0, y: -PRODUCT_SIZE * o.scale * 0.5 }));
    const to = chip ? this.toLocal(chip.toGlobal({ x: 0, y: 0 })) : this.toLocal(this.basketBox.toGlobal({ x: 0, y: 0 }));
    const f = artIcon(this.game, 'prod', o.item, PRODUCT_SIZE * o.scale * this.world.scale.x, product(o.item).emoji);
    f.position.copyFrom(from);
    this.fx.addChild(f);
    if (chip) chip.alpha = 0;
    const d = 0.45;
    this.tweens.to(f, { x: to.x }, { duration: d, ease: 'quadInOut' });
    this.tweens.to(f.scale, { x: f.scale.x * 0.5, y: f.scale.y * 0.5 }, { duration: d, ease: 'quadIn' });
    const drop = this.tweens.to(f, { y: to.y }, { duration: d, ease: 'backIn' });
    void drop.done.then(() => {
      f.destroy();
      if (chip && !chip.destroyed) {
        chip.alpha = 1;
        void squash(this.tweens, chip, 0.18, 0.3);
      }
      landSound(t.material, 0.3);
    });
  }

  /** Counter and basket chips. */
  private refresh(): void {
    if (!this.forMe) {
      const p = progress(this.run.basket, this.trip.list);
      this.counter.text = tr('foundCount', { n: p.found, m: p.total });
      if (p.found !== this.found) void pulse(this.tweens, this.counter, 0.12, 0.25);
      this.found = p.found;
      if (p.found === p.total && this.hint.text !== tr('allFound')) this.setHint(tr('allFound'));
    }
    this.counter.visible = this.counterPill.visible = !this.forMe;

    for (const c of [...this.chips.children]) c.destroy({ children: true });
    const entries = Object.entries(this.run.basket);
    this.emptyText.visible = entries.length === 0;
    const perRow = 5;
    const rows = Math.ceil(entries.length / perRow);
    const k = rows > 1 ? 0.78 : 1;
    entries.forEach(([id, n], i) => {
      const chip = this.chip(id, n);
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, entries.length - row * perRow);
      chip.scale.set(k);
      chip.position.set((i % perRow - (inRow - 1) / 2) * CHIP_W * k, rows > 1 ? (row - (rows - 1) / 2) * 44 - 6 : -8);
      this.chips.addChild(chip);
    });
    this.layoutTop();
  }

  private chip(id: string, n: number): Container {
    const c = new Container();
    c.label = id;
    const icon = artIcon(this.game, 'prod', id, 44, product(id).emoji);
    icon.y = -6;
    const qty = label(this.game, `×${n}`, 17, C.ink, '800', { stroke: { color: 0xffffff, width: 4 } });
    qty.x = 14;
    qty.y = 16;
    c.addChild(icon, qty);
    if (promoOf(this.promos, id)) c.addChild(new Graphics().circle(-16, -22, 7).fill({ color: 0xf2c14e }).stroke({ color: 0xffffff, width: 2 }));
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new Rectangle(-CHIP_W / 2, -44, CHIP_W, 88);
    c.on('pointertap', () => this.takeOut(id));
    return c;
  }

  /** Name, size and price (with the promotion, if any) of what was just taken, over the basket. */
  private showInfo(id: string): void {
    this.info?.destroy();
    const promo = promoOf(this.promos, id);
    const text = promo ? tr('productInfoPromo', { name: tr(id), was: money(price(id)), price: money(priceToday(this.promos, id)) }) : tr('productInfo', { name: tr(id), price: money(price(id)) });
    const t = label(this.game, text, 24, promo ? 0xb23a22 : C.ink, '700', { stroke: { color: 0xfff6e8, width: 6 } });
    t.position.set(0, -78);
    this.basketBox.addChild(t);
    this.info = t;
    void popIn(this.tweens, t, 0.2);
    this.timers.after(2, () => {
      if (t.destroyed) return;
      this.tweens.to(t, { alpha: 0 }, { duration: 0.3 });
      this.timers.after(0.32, () => {
        if (this.info === t) this.info = null;
        t.destroy();
      });
    });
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
    const bgPanel = new Graphics().roundRect(-340, -grid.height / 2 - 70, 680, grid.height + 110, 36).fill({ color: C.card });
    const title = label(this.game, tr('pantry'), 34, C.ink, '800');
    title.y = -grid.height / 2 - 36;
    o.addChild(bgPanel, title, grid);
    void popIn(this.tweens, bgPanel, 0.2);
    haptics.tap();
    this.timers.after(peekSeconds(save.upgrades), () => this.closeOverlay());
  }

  private toCheckout(): void {
    if (this.overlay) return;
    if (this.forMe && Object.keys(this.run.basket).length === 0) {
      this.setHint(tr('basketEmpty'));
      return;
    }
    const note = this.forMe ? null : checkoutNote(checkBasket(this.run.basket, this.trip.list));
    if (!note) {
      void this.pay();
      return;
    }
    // A gentle note, never a wall: look at the list, keep looking, or pay as it is.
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
    // The next shop is one level up (counted by the level this trip was played on, so only once).
    save.level = Math.max(save.level, this.run.level + 1);
    saveRun(this.run);
    if (!this.forMe) markIntro('firstTrip');
    const { ReceiptScene } = await import('./receipt.ts');
    void this.game.scenes.go(new ReceiptScene(basketReceipt(this.run.basket, this.promos), this.trip));
  }

  // ---------- helpers

  /** A modal layer over the shop (one at a time); a tap on the dim closes it. */
  private panel(): Container {
    this.closeOverlay();
    this.touch.cancel();
    const o = new Container();
    const dim = new Graphics().rect(-2000, -2000, 4000, 4000).fill({ color: C.ink, alpha: 0.35 });
    dim.eventMode = 'static';
    dim.on('pointertap', () => this.closeOverlay());
    o.addChild(dim);
    o.position.set(this.game.view.width / 2, this.game.view.height / 2);
    this.overlay = o;
    this.addChild(o);
    return o;
  }

  private closeOverlay(): void {
    this.overlay?.destroy({ children: true });
    this.overlay = null;
  }

  private setHint(text: string): void {
    this.hint.text = text;
    this.layoutTop();
    void pulse(this.tweens, this.hint, 0.06, 0.25);
  }

  /** First trip: a hand over one product from the list, once (finding the rest is the game). */
  private pointAtOne(): void {
    const targets = this.things.filter((t) => t.obj?.role === 'target' && t.root.visible && !t.obj.back);
    const next = targets[0];
    if (!next || this.overlay || this.run.taken.length) return;
    const p = new Container();
    const hand = emoji(this.game, '👆', 56);
    p.addChild(hand);
    p.position.set(next.root.x + 26, next.root.y - 6);
    p.zIndex = 1e7;
    this.objLayer.addChild(p);
    this.pointer = p;
    this.tweens.to(hand, { y: -16 }, { duration: 0.45, ease: 'sineInOut', yoyo: true, repeat: -1 });
  }

  private hidePointer(): void {
    this.pointer?.destroy({ children: true });
    this.pointer = null;
  }

  /** ?anchors: surfaces, holders, fixtures and object boxes over the scene, to check a layout on a screenshot. */
  private debugOverlay(): Graphics {
    const g = new Graphics();
    for (const s of this.layout.surfaces) g.moveTo(s.x1, s.y).lineTo(s.x2, s.y).stroke({ color: s.zone === 'hook' ? 0x9b59ff : 0xff2d55, width: 4 });
    for (const h of this.layout.holders) g.rect(h.x - h.w / 2, h.y - h.h, h.w, h.h).stroke({ color: 0x2d7dff, width: 3 }).moveTo(h.x - h.w / 2, h.y - h.h * h.front).lineTo(h.x + h.w / 2, h.y - h.h * h.front).stroke({ color: 0x2d7dff, width: 2 });
    for (const f of this.layout.fixtures) g.rect(f.x - f.w / 2, f.y - f.h, f.w, f.h).stroke({ color: 0x00c2c7, width: 3 });
    for (const o of this.objects) {
      const s = PRODUCT_SIZE * o.scale;
      g.rect(o.x - s / 2, o.hangs ? o.y : o.y - s, s, s).stroke({ color: o.role === 'target' ? 0x22c55e : o.role === 'decor' ? 0x8899aa : 0xffcc00, width: 2 });
    }
    return g;
  }

  private layoutTop(): void {
    const w = this.game.view.width;
    this.title.position.set(w / 2, 34);
    this.counter.position.set(w / 2, 82);
    this.counterPill.clear().roundRect(-(this.counter.width / 2 + 22), 56, this.counter.width + 44, 52, 26).fill({ color: 0xfff6e8, alpha: 0.92 });
    this.counterPill.x = w / 2;
    this.zoomBtn.position.set(w - 62, 74);
    this.hint.position.set(w / 2, 150);
    this.hintPill.clear();
    if (this.hint.text) this.hintPill.roundRect(w / 2 - this.hint.width / 2 - 20, 150 - this.hint.height / 2 - 10, this.hint.width + 40, this.hint.height + 20, 22).fill({ color: 0xfff6e8, alpha: 0.9 });
  }

  override update(dt: number): void {
    tickButtons(this, dt);
    this.touch.update(dt);
    for (const t of this.things) t.squishy?.update(dt);
    this.applyCamera();
  }

  override exit(): void {
    this.touch.destroy();
    this.world.off('pointerdown', this.onPointerDown);
    this.world.off('globalpointermove', this.onPointerMove);
    this.world.off('pointerup', this.onPointerUp);
    this.world.off('pointerupoutside', this.onPointerUp);
    this.world.off('pointercancel', this.onPointerUp);
  }

  override resize(view: View): void {
    // At zoom 1 the shop covers the whole screen (cropped at the top and bottom on tall phones).
    const zoom = this.cam.s / this.baseScale || 1;
    this.baseScale = Math.max(view.width / this.layout.width, view.height / this.layout.height);
    const s = this.baseScale * zoom;
    Object.assign(this.cam, this.clamp({ s, x: (view.width - this.layout.width * s) / 2, y: (view.height - this.layout.height * s) / 2 }));
    this.applyCamera();
    const cx = view.width / 2;
    const bottom = view.height - view.safe.bottom;
    this.top.y = view.safe.top;
    this.layoutTop();
    this.bar.position.set(cx, bottom - 66);
    this.basketBox.position.set(cx, bottom - 70);
    this.overlay?.position.set(cx, view.height / 2);
  }
}
