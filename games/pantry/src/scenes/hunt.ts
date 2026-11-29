import { Container, Graphics, Rectangle, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { dotTexture, Particles, popIn, pulse, Scene, Shaker, squash, type View, type Button } from '@funfactory/kit2d';
import { product } from '../sim/catalog.ts';
import { tr } from '../sim/i18n.ts';
import { Hunt, OFFER_SECONDS, RIVAL_WARNING, TEMPOS, type HuntEvent, promoPrice } from '../sim/hunt.ts';
import { formatAmount, price } from '../sim/prices.ts';
import type { Trip } from '../sim/recipes.ts';
import { pantryGrid } from '../pantry-view.ts';
import { peekSeconds } from '../sim/upgrades.ts';
import { markIntro, save, seen, unlocked } from '../state.ts';
import type { Features } from '../sim/progress.ts';
import { sfx } from '../sfx.ts';
import { button, C, card, emoji, HEX, label, money, tickButtons } from '../ui.ts';
import { Rng } from '@funfactory/core';
import { artIcon, Backdrop } from '../art.ts';

interface SlotView {
  root: Container;
  bg: Graphics;
  ring: Graphics;
  icon: Container;
  name: Text;
  regular: Text;
  deal: Container;
  badge: Text;
  promo: Text;
  strike: Graphics;
  timer: Graphics;
  tag: Container;
  tagBg: Graphics;
  tagText: Text;
  check: Text;
  cart: Text;
  w: number;
  h: number;
}

const TEMPO_COLORS = [C.sage, C.mustard, C.terracotta, C.berry];

/** The promo hour: tap lit promos for things on the list before they go out or someone else takes them. */
export class HuntScene extends Scene {
  readonly id = 'hunt';
  private backdrop!: Backdrop;
  private hunt!: Hunt;
  private readonly startLevel: number;
  private readonly autoRamp: boolean;
  private readonly trip: Trip | null;
  private tripHint: Text | null = null;
  private bottomBar: Container | null = null;
  private peek: Container | null = null;

  private readonly world = new Container();
  private readonly shelf = new Container();
  private readonly fx = new Container();
  private slots: SlotView[] = [];
  private chips: { root: Container; bg: Graphics; product: string }[] = [];
  private listBox = new Container();
  private listTitle!: Text;
  private timeText!: Text;
  private savedTitle!: Text;
  private savedText!: Text;
  private tempoText!: Text;
  private tempoBar = new Graphics();
  private brakeBtn!: Button;
  private pauseBtn!: Container;
  private offer: Container | null = null;
  private offerBar: Graphics | null = null;
  private pauseLayer: Container | null = null;
  private particles!: Particles;
  private shaker!: Shaker;
  private saved = 0;
  private paused = false;
  private stopBeat: (() => void) | null = null;
  private beat = 0;
  private lastSecond = -1;
  private finished = false;

  /** What the player knows so far (a practice hour has everything). */
  private feat!: Features;
  private intro: Container | null = null;
  private pointer: Container | null = null;

  constructor(startLevel: number, autoRamp: boolean, trip: Trip | null = null) {
    super();
    this.startLevel = startLevel;
    this.autoRamp = autoRamp;
    this.trip = trip;
  }

  /** Shopping for a trip: starts calm; faster only after a yes to "speed up?" (once that is unlocked). */
  static forTrip(trip: Trip): HuntScene {
    return new HuntScene(0, false, trip);
  }

  /** Shopping for yourself (no fixed list). */
  private get free(): boolean {
    return this.trip?.kind === 'self';
  }

  override enter(): void {
    this.backdrop = new Backdrop('shop', 0.55);
    this.addChildAt(this.backdrop, 0);
    this.feat = this.trip ? unlocked() : { promos: true, timed: true, speedUps: true, forMe: true, home: true };
    const opts = this.free ? { free: { wanted: Object.keys(this.trip!.needs) } } : this.trip ? { list: this.trip.list } : {};
    const { promos, timed, speedUps } = this.feat;
    this.hunt = new Hunt(new Rng(this.game.rng.int(1, 2 ** 31)), { startLevel: this.startLevel, autoRamp: this.autoRamp, promos, timed, speedUps, ...opts });
    this.addChild(this.world);
    this.world.addChild(this.shelf, this.listBox);
    this.particles = new Particles(dotTexture(this.game.app.renderer, 8), this.game.rng);
    this.addChild(this.particles.view, this.fx);
    this.shaker = new Shaker(this.world, this.game.rng);
    this.shaker.maxOffset = 12;

    this.timeText = label(this.game, '', 64, C.ink, '800');
    this.savedTitle = label(this.game, tr('saved'), 22, C.muted, '700');
    this.savedText = label(this.game, money(0), 40, C.sage, '800');
    this.tempoText = label(this.game, '', 30, C.ink, '800');
    this.addChild(this.timeText, this.savedTitle, this.savedText, this.tempoText, this.tempoBar);
    this.brakeBtn = button(this.game, { label: tr('brake'), width: 200, height: 88, fontSize: 30, color: HEX.sage, onTap: () => this.hunt.brake() });
    this.addChild(this.brakeBtn);
    this.pauseBtn = button(this.game, { label: 'II', width: 96, height: 88, fontSize: 34, color: HEX.muted, onTap: () => this.setPaused(true) });
    this.addChild(this.pauseBtn);
    // Only what the player has met so far: no savings before promos, no pace before speed-ups, no clock at first.
    this.savedTitle.visible = this.savedText.visible = promos;
    this.tempoText.visible = this.tempoBar.visible = this.brakeBtn.visible = speedUps;
    this.timeText.visible = timed;

    this.listTitle = label(this.game, tr('onList'), 26, C.muted, '700');
    this.listTitle.anchor.set(0, 0.5);
    this.listBox.addChild(this.listTitle);
    if (this.trip) {
      // Shopping trip: the list lives on the shelf cards (a tag with how many are still needed).
      this.listTitle.visible = false;
      this.tripHint = label(this.game, tr(this.free ? 'freeHint' : promos ? 'tripHint' : 'firstTripHint'), 26, C.sage, '800', { wordWrap: true, wordWrapWidth: 640, align: 'center', stroke: { color: 0xffffff, width: 6 } });
      this.listBox.addChild(this.tripHint);
    }
    if (this.free) {
      // Shopping for yourself: a short look at the pantry (time keeps running) and the way to the checkout.
      const bar = new Container();
      const call = button(this.game, { label: tr('callHome'), width: 250, height: 96, fontSize: 34, color: HEX.muted, onTap: () => this.callHome() });
      call.x = -170;
      const pay = button(this.game, { label: tr('toCheckout'), width: 300, height: 96, fontSize: 36, color: HEX.terracotta, onTap: () => this.hunt.checkout() });
      pay.x = 150;
      bar.addChild(call, pay);
      this.bottomBar = bar;
      this.addChild(bar);
    }

    this.hunt.slots.forEach((s) => {
      const v = this.slotView(s.product);
      v.root.eventMode = 'static';
      v.root.cursor = 'pointer';
      v.root.on('pointerdown', () => {
        if (this.paused || this.finished) return;
        // Tap feedback right away (the same events would otherwise wait for the next frame).
        this.hunt.tap(s.index);
        for (const ev of this.hunt.drain()) this.react(ev);
      });
      this.slots.push(v);
      this.shelf.addChild(v.root);
    });
    if (!this.trip) this.buildChips();
    this.refreshTempo();
    this.restartBeat();
    if (this.trip && !this.free && !seen('firstTrip')) this.timers.after(0.6, () => this.pointAtNext());
    if (this.trip && promos && !seen('promos')) this.promoIntro();
    this.game.markReady();
  }

  // ---------- building

  private slotView(id: string): SlotView {
    const w = 210;
    const h = 230;
    const root = new Container();
    const bg = card(w, h, C.card, 26);
    const ring = new Graphics();
    const p = product(id);
    const icon = artIcon(this.game, 'prod', id, 112, p.emoji);
    icon.y = -40;
    const name = label(this.game, tr(id), 22, C.ink, '700', { wordWrap: true, wordWrapWidth: w - 20, align: 'center' });
    name.y = 30;
    const regular = label(this.game, money(price(id)), 26, C.muted, '700');
    regular.y = 72;
    const tag = new Container();
    const tagBg = new Graphics().roundRect(-44, -22, 88, 44, 14).fill({ color: C.sage });
    tag.addChild(tagBg);
    const tagText = label(this.game, '', 26, 0xffffff, '800', { align: 'center', lineHeight: 22 });
    tag.addChild(tagText);
    tag.position.set(-w / 2 + 44, -h / 2 + 24);
    tag.visible = false;
    const check = label(this.game, '✓', 120, C.sage, '800');
    check.y = -30;
    check.visible = false;
    const cart = label(this.game, '', 26, C.ink, '800');
    cart.anchor.set(1, 0.5);
    cart.position.set(w / 2 - 14, -h / 2 + 26);
    cart.visible = false;
    const deal = new Container();
    const badgeBg = new Graphics().roundRect(-56, -26, 112, 52, 16).fill({ color: C.danger });
    const badge = label(this.game, '', 32, 0xffffff, '800');
    const badgeBox = new Container();
    badgeBox.addChild(badgeBg, badge);
    badgeBox.position.set(w / 2 - 50, -h / 2 + 22);
    badgeBox.rotation = 0.12;
    const promo = label(this.game, '', 34, C.danger, '800');
    promo.y = 72;
    const strike = new Graphics();
    const timer = new Graphics();
    deal.addChild(strike, promo, badgeBox, timer);
    deal.visible = false;
    root.addChild(bg, ring, icon, name, regular, deal, tag, check, cart);
    return { root, bg, ring, icon, name, regular, deal, badge, promo, strike, timer, tag, tagBg, tagText, check, cart, w, h };
  }

  private buildChips(): void {
    for (const c of this.chips) c.root.destroy({ children: true });
    this.chips = this.hunt.list.map((id) => this.chip(id));
    this.layoutChips();
  }

  private chip(id: string) {
    const root = new Container();
    const bg = new Graphics();
    const icon = artIcon(this.game, 'prod', id, 56, product(id).emoji);
    icon.x = -44;
    const name = label(this.game, tr(id), 20, C.ink, '700', { wordWrap: true, wordWrapWidth: 90, align: 'left', lineHeight: 22 });
    name.anchor.set(0, 0.5);
    name.x = -14;
    root.addChild(bg, icon, name);
    this.listBox.addChild(root);
    return { root, bg, product: id };
  }

  private layoutChips(): void {
    const step = 168;
    const start = (this.game.view.width - (this.chips.length - 1) * step) / 2;
    this.chips.forEach((c, i) => c.root.position.set(start + i * step, 62));
  }

  // ---------- layout

  override resize(view: View): void {
    this.backdrop.layout(view);
    this.hitArea = new Rectangle(0, 0, view.width, view.height);
    const top = view.safe.top;
    const bottom = view.height - view.safe.bottom;
    this.pauseBtn.position.set(70, top + 64);
    this.timeText.position.set(view.width / 2, top + 64);
    this.savedTitle.position.set(view.width - 110, top + 40);
    this.savedText.position.set(view.width - 110, top + 80);
    this.tempoText.anchor.set(0, 0.5);
    this.tempoText.position.set(40, top + 170);
    this.tempoBar.position.set(40, top + 200);
    this.brakeBtn.position.set(view.width - 130, top + 178);
    this.listBox.position.set(0, top + 250);
    this.listTitle.position.set(40, 6);
    this.tripHint?.position.set(view.width / 2, 10);
    this.layoutChips();

    const shelfTop = this.trip ? top + 310 : top + 400;
    const rows = Math.ceil(this.slots.length / 3);
    // Room under the shelf for the speed-up question (and the call/checkout bar when shopping for yourself).
    const room = bottom - shelfTop - (this.free ? 370 : 250);
    const h = Math.max(150, Math.min(240, Math.floor((room - 20 * rows) / rows)));
    this.slots.forEach((v, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const k = h / v.h;
      v.root.scale.set(Math.min(1, k + 0.05), k);
      v.root.position.set(view.width / 2 + (col - 1) * 226, shelfTop + h / 2 + row * (h + 20));
    });
    this.bottomBar?.position.set(view.width / 2, bottom - 70);
    if (this.offer) this.offer.position.set(view.width / 2, bottom - (this.free ? 250 : this.offerBar ? 110 : 190));
    this.intro?.position.set(view.width / 2, view.height / 2);
    this.peek?.position.set(view.width / 2, view.height / 2);
    if (this.pauseLayer) this.pauseLayer.position.set(view.width / 2, view.height / 2);
  }

  // ---------- loop

  override fixedUpdate(dt: number): void {
    if (this.paused || this.finished) return;
    this.hunt.step(dt);
  }

  override update(dt: number): void {
    tickButtons(this, dt);
    this.particles.update(dt);
    this.shaker.update(dt);
    if (this.finished) return;
    for (const ev of this.hunt.drain()) this.react(ev);
    this.drawSlots();
    const left = Math.ceil(this.hunt.left);
    this.timeText.text = tr('secondsLeft', { n: left });
    this.timeText.style.fill = left <= 10 ? C.danger : C.ink;
    if (left !== this.lastSecond) {
      this.lastSecond = left;
      if (left <= 10 && left > 0 && !this.paused) {
        sfx(this.game, 'tick', 1.4);
        void pulse(this.tweens, this.timeText, 0.12);
      }
    }
    if (this.offer && this.offerBar) {
      const k = Math.max(0, this.hunt.offerLeft / OFFER_SECONDS);
      this.offerBar.clear().roundRect(-250, 96, 500 * k, 10, 5).fill({ color: C.terracotta });
    }
  }

  private drawSlots(): void {
    const listLive = new Set<string>();
    this.hunt.slots.forEach((s, i) => {
      const v = this.slots[i]!;
      const d = s.deal;
      v.deal.visible = !!d;
      v.regular.visible = !d;
      v.ring.clear();
      if (this.free) {
        const need = this.trip!.needs[s.product];
        v.tag.visible = need !== undefined;
        if (need !== undefined && v.tagText.text === '') {
          v.tagText.text = `${tr('needTag', { n: need })}\n${tr('packTag', { n: product(s.product).pack })}`;
          v.tagText.style.fontSize = 19;
          v.tagBg.clear().roundRect(-70, -26, 140, 52, 14).fill({ color: C.sage });
          v.tag.position.set(-v.w / 2 + 70, -v.h / 2 + 28);
        }
        const n = this.hunt.count.get(s.product) ?? 0;
        v.cart.visible = n > 0;
        v.cart.text = tr('inCart', { n });
      } else if (this.trip) {
        const left = this.hunt.need.get(s.product) ?? 0;
        const planned = this.hunt.planned.has(s.product);
        v.tag.visible = planned && left > 0;
        v.tagText.text = `×${left}`;
        v.check.visible = planned && left === 0;
        v.icon.alpha = v.check.visible ? 0.35 : 1;
      }
      if (!d) return;
      const onList = this.hunt.list.includes(s.product);
      if (onList) listLive.add(s.product);
      const k = Math.max(0, d.left / d.life);
      v.timer.clear().roundRect(-v.w / 2 + 16, v.h / 2 - 22, (v.w - 32) * k, 10, 5).fill({ color: k < 0.3 ? C.danger : C.mustard });
      const glow = 0.55 + 0.45 * Math.sin(this.hunt.time * 12);
      v.ring.roundRect(-v.w / 2 - 4, -v.h / 2 - 4, v.w + 8, v.h + 8, 30).stroke({ color: C.promo, width: 8, alpha: glow });
    });
    for (const c of this.chips) {
      const live = listLive.has(c.product);
      c.bg.clear().roundRect(-80, -44, 160, 88, 22).fill({ color: live ? 0xfff1b8 : C.card });
      if (live) c.bg.roundRect(-80, -44, 160, 88, 22).stroke({ color: C.promo, width: 5 });
    }
  }

  // ---------- events

  private react(ev: HuntEvent): void {
    switch (ev.type) {
      case 'spawn': {
        const v = this.slots[ev.slot]!;
        const d = this.hunt.slots[ev.slot]!.deal!;
        const regular = price(this.hunt.slots[ev.slot]!.product);
        v.badge.text = `-${Math.round(d.discount * 100)}%`;
        v.promo.text = money(promoPrice(regular, d.discount));
        v.strike.clear();
        void popIn(this.tweens, v.deal.children[2] as Container, 0.25);
        void squash(this.tweens, v.icon, -0.12, 0.25);
        sfx(this.game, 'blip', 1 + this.hunt.tempo.heat * 0.3, 0.8);
        break;
      }
      case 'rivalComing':
        this.rivalCart(ev.slot);
        break;
      case 'rivalTook': {
        const v = this.slots[ev.slot]!;
        void squash(this.tweens, v.root, 0.1, 0.25);
        sfx(this.game, 'swish');
        if (this.hunt.list.includes(this.hunt.slots[ev.slot]!.product)) this.floatText(v.root, tr('rivalTook'), C.muted);
        break;
      }
      case 'grab':
        this.onGrab(ev);
        break;
      case 'notOnList': {
        const v = this.slots[ev.slot]!;
        sfx(this.game, 'nope');
        haptics.tap();
        void squash(this.tweens, v.root, 0.06, 0.2);
        this.floatText(v.root, tr('notOnList'), C.danger);
        break;
      }
      case 'buy': {
        const v = this.slots[ev.slot]!;
        if (this.pointer) this.timers.after(0.3, () => this.pointAtNext());
        sfx(this.game, 'pick', 1.1);
        haptics.tap();
        void squash(this.tweens, v.root, 0.06, 0.2);
        this.floatText(v.root, money(ev.paid), C.ink, 30);
        this.temptation(ev.product, v.root);
        break;
      }
      case 'alreadyHave': {
        const v = this.slots[ev.slot]!;
        sfx(this.game, 'nope', 1.1);
        void squash(this.tweens, v.root, 0.04, 0.18);
        this.floatText(v.root, tr(this.free ? 'enough' : 'alreadyHave'), C.sage);
        break;
      }
      case 'noDeal':
        void squash(this.tweens, this.slots[ev.slot]!.root, 0.03, 0.15);
        break;
      case 'listChanged':
        this.swapChip(ev.removed, ev.added);
        break;
      case 'offer':
        this.showOffer(this.trip !== null && !seen('speedUp'));
        break;
      case 'offerGone':
        this.hideOffer();
        break;
      case 'tempo':
        this.hideOffer();
        this.refreshTempo();
        this.restartBeat();
        if (ev.by === 'brake') sfx(this.game, 'tempoDown');
        else {
          sfx(this.game, 'tempoUp');
          haptics.hit();
          this.shaker.add(0.3);
        }
        this.toast(tr('tempoUp', { name: tr(`tempo_${TEMPOS[ev.level]!.id}`) }), TEMPO_COLORS[ev.level]!);
        break;
      case 'end':
        void this.end();
        break;
      case 'expire':
        break;
    }
  }

  private onGrab(ev: Extract<HuntEvent, { type: 'grab' }>): void {
    const v = this.slots[ev.slot]!;
    this.saved += ev.saved;
    this.savedText.text = money(this.saved);
    void pulse(this.tweens, this.savedText, 0.2);
    const heat = this.hunt.tempo.heat;
    sfx(this.game, 'ding', 1 + Math.min(ev.combo, 8) * 0.06);
    haptics.tap();
    // The product flies to the savings counter.
    const fly = artIcon(this.game, 'prod', ev.product, 90, product(ev.product).emoji);
    const from = this.fx.toLocal(v.icon.getGlobalPosition());
    fly.position.copyFrom(from);
    this.fx.addChild(fly);
    const to = this.fx.toLocal(this.savedText.getGlobalPosition());
    this.tweens.to(fly, { x: to.x, y: to.y }, { duration: 0.45, ease: 'quadIn' });
    this.tweens.to(fly.scale, { x: 0.3, y: 0.3 }, { duration: 0.45, ease: 'quadIn' });
    this.timers.after(0.46, () => fly.destroy());
    this.particles.burst(from.x, from.y, {
      count: 10 + Math.round(heat * 14),
      speed: [140, 380 + heat * 200],
      life: [0.3, 0.6],
      scale: [0.4, 0.9],
      gravity: 500,
      colors: [C.promo, C.mustard, 0xffffff],
    });
    this.floatText(v.root, `-${formatAmount(ev.saved)}`, C.sage);
    if (ev.combo >= 2) this.floatText(v.root, tr('combo', { n: ev.combo }), C.terracotta, 40);
    if (ev.discount >= 0.4 && heat >= 0.7) {
      this.game.hitstop(0.05);
      this.shaker.add(0.35);
      haptics.hit();
    }
    void squash(this.tweens, v.root, 0.08, 0.22);
    this.temptation(ev.product, v.root);
  }

  /** Shopping for yourself: something off the recipes went into the cart. */
  private temptation(id: string, at: Container): void {
    if (!this.free || id in this.trip!.needs) return;
    this.timers.after(0.25, () => this.floatText(at, tr('forLater'), C.terracotta, 28));
  }

  /** Call home: the pantry for a moment; the clock keeps running, so it costs time. */
  private callHome(): void {
    if (this.peek || this.finished) return;
    const p = new Container();
    const dim = new Graphics().rect(-2000, -2000, 4000, 4000).fill({ color: C.ink, alpha: 0.35 });
    dim.eventMode = 'static';
    dim.on('pointertap', () => this.closePeek());
    const grid = pantryGrid(this.game, save.pantry, save.day, 4, Object.keys(this.trip!.needs));
    const k = Math.min(1, 640 / Math.max(1, grid.width), (this.game.view.height * 0.6) / Math.max(1, grid.height));
    grid.scale.set(k);
    grid.y = -(grid.height * 1) / 2;
    const panel = new Graphics().roundRect(-340, -grid.height / 2 - 70, 680, grid.height + 110, 36).fill({ color: C.card });
    const title = label(this.game, `📞 ${tr('pantry')}`, 34, C.ink, '800');
    title.y = -grid.height / 2 - 36;
    p.addChild(dim, panel, title, grid);
    p.position.set(this.game.view.width / 2, this.game.view.height / 2);
    this.addChild(p);
    this.peek = p;
    void popIn(this.tweens, panel, 0.2);
    sfx(this.game, 'offer', 0.8);
    haptics.tap();
    this.timers.after(peekSeconds(save.upgrades), () => this.closePeek());
  }

  private closePeek(): void {
    if (!this.peek) return;
    const p = this.peek;
    this.peek = null;
    p.eventMode = 'none';
    this.tweens.to(p, { alpha: 0 }, { duration: 0.15 });
    this.timers.after(0.16, () => p.destroy({ children: true }));
  }

  private swapChip(removed: string, added: string): void {
    const i = this.chips.findIndex((c) => c.product === removed);
    if (i < 0) return;
    const old = this.chips[i]!;
    const next = this.chip(added);
    next.root.position.copyFrom(old.root.position);
    this.chips[i] = next;
    void popIn(this.tweens, next.root, 0.3);
    old.root.destroy({ children: true });
  }

  private rivalCart(slot: number): void {
    const v = this.slots[slot]!;
    const target = this.fx.toLocal(v.root.getGlobalPosition());
    const fromLeft = slot % 3 !== 2;
    const cart = emoji(this.game, '🛒', 64);
    cart.position.set(fromLeft ? -60 : this.game.view.width + 60, target.y + 60);
    cart.scale.x = fromLeft ? -1 : 1;
    this.fx.addChild(cart);
    this.tweens.to(cart, { x: target.x + (fromLeft ? -70 : 70), y: target.y + 40 }, { duration: RIVAL_WARNING, ease: 'quadOut' });
    this.timers.after(RIVAL_WARNING + 0.05, () => {
      if (cart.destroyed) return;
      this.tweens.to(cart, { x: fromLeft ? -80 : this.game.view.width + 80, alpha: 0 }, { duration: 0.5, ease: 'quadIn' });
      this.timers.after(0.55, () => cart.destroy());
    });
  }

  private floatText(at: Container, text: string, color: number, size = 32): void {
    const t = label(this.game, text, size, color, '800', { stroke: { color: 0xffffff, width: 6 } });
    const p = this.fx.toLocal(at.getGlobalPosition());
    t.position.set(p.x, p.y - 20);
    this.fx.addChild(t);
    this.tweens.to(t, { y: p.y - 110, alpha: 0 }, { duration: 0.9, ease: 'quadOut' });
    this.timers.after(0.92, () => t.destroy());
  }

  private toast(text: string, color: number): void {
    const t = label(this.game, text, 46, color, '800', { stroke: { color: 0xffffff, width: 8 } });
    t.position.set(this.game.view.width / 2, this.game.view.height * 0.45);
    this.fx.addChild(t);
    void popIn(this.tweens, t, 0.3);
    this.timers.after(0.9, () => this.tweens.to(t, { alpha: 0 }, { duration: 0.3 }));
    this.timers.after(1.25, () => t.destroy());
  }

  private refreshTempo(): void {
    const level = this.hunt.level;
    this.tempoText.text = tr(`tempo_${this.hunt.tempo.id}`);
    this.tempoText.style.fill = TEMPO_COLORS[level]!;
    const g = this.tempoBar.clear();
    for (let i = 0; i < TEMPOS.length; i++) g.roundRect(i * 80, 0, 70, 18, 9).fill({ color: i <= level ? TEMPO_COLORS[i]! : C.line });
    this.brakeBtn.setEnabled(level > 0);
  }

  /** The beat of the hour: faster and fuller with the tempo. */
  private restartBeat(): void {
    this.stopBeat?.();
    const heat = this.hunt.tempo.heat;
    const bpm = 84 + heat * 80;
    this.stopBeat = this.timers.every(60 / bpm / 2, () => {
      if (this.paused || this.finished) return;
      this.beat++;
      const on = this.beat % 2 === 0;
      if (on && heat >= 0.35) sfx(this.game, 'kick', 1, 0.6 + heat * 0.4);
      else if (on) sfx(this.game, 'tick', 0.8, 0.8);
      else if (heat >= 0.35) sfx(this.game, 'hat', 1, heat);
    });
  }

  // ---------- speed-up question

  /** "Speed up?" The first time it explains itself and the shop waits for the answer. */
  private showOffer(intro = false): void {
    this.hideOffer();
    const o = new Container();
    const h = intro ? 330 : 230;
    o.addChild(card(600, h, 0xfff6dd, 36));
    const answered = () => {
      if (!intro) return;
      markIntro('speedUp');
      this.paused = false;
    };
    const t = label(this.game, tr(intro ? 'speedUpFirst' : 'speedUp'), 40, C.ink, '800');
    t.y = -h / 2 + 50;
    o.addChild(t);
    if (intro) {
      const why = label(this.game, tr('speedUpIntro'), 25, C.muted, '700', { wordWrap: true, wordWrapWidth: 540, align: 'center', lineHeight: 32 });
      why.y = -40;
      o.addChild(why);
      this.paused = true;
    }
    const by = h / 2 - 90;
    const yes = button(this.game, { label: tr('speedUpYes'), width: 300, height: 100, color: HEX.terracotta, onTap: () => { this.hunt.acceptOffer(); answered(); } });
    yes.position.set(-110, by);
    const no = button(this.game, { label: tr('speedUpNo'), width: 200, height: 88, fontSize: 32, color: HEX.muted, onTap: () => { this.hunt.declineOffer(); answered(); } });
    no.position.set(160, by);
    this.offerBar = intro ? null : new Graphics();
    if (this.offerBar) o.addChild(this.offerBar);
    o.addChild(yes, no);
    o.position.set(this.game.view.width / 2, this.game.view.height - this.game.view.safe.bottom - (intro ? 190 : 110));
    this.addChild(o);
    this.offer = o;
    void popIn(this.tweens, o, 0.3);
    sfx(this.game, 'offer');
    haptics.tap();
  }

  /** The first trip with promos: the shop waits while the shopkeeper explains them. */
  private promoIntro(): void {
    this.paused = true;
    const o = new Container();
    o.addChild(new Graphics().rect(-2000, -2000, 4000, 4000).fill({ color: C.ink, alpha: 0.35 }));
    o.getChildAt(0).eventMode = 'static';
    o.addChild(card(600, 560, C.card, 40));
    const tag = emoji(this.game, '🏷️', 110);
    tag.y = -180;
    const head = label(this.game, tr('promoIntroTitle'), 44, C.danger, '800');
    head.y = -95;
    const text = label(this.game, tr('promoIntro'), 28, C.ink, '700', { wordWrap: true, wordWrapWidth: 520, align: 'center', lineHeight: 38 });
    text.y = 20;
    const ok = button(this.game, {
      label: tr('promoIntroOk'),
      width: 320,
      color: HEX.terracotta,
      onTap: () => {
        markIntro('promos');
        this.intro?.destroy({ children: true });
        this.intro = null;
        this.paused = false;
      },
    });
    ok.y = 185;
    o.addChild(tag, head, text, ok);
    o.position.set(this.game.view.width / 2, this.game.view.height / 2);
    this.intro = o;
    this.addChild(o);
    void popIn(this.tweens, o.getChildAt(1) as Container, 0.35);
    void popIn(this.tweens, tag, 0.4, 0.2);
  }

  /** The first trip: a finger shows what to tap next, until the list is done. */
  private pointAtNext(): void {
    this.pointer?.destroy();
    this.pointer = null;
    const i = this.hunt.slots.findIndex((s) => (this.hunt.need.get(s.product) ?? 0) > 0);
    if (i < 0 || this.finished) {
      markIntro('firstTrip');
      return;
    }
    const v = this.slots[i]!;
    const hand = emoji(this.game, '👆', 80);
    const at = this.fx.toLocal(v.root.getGlobalPosition());
    hand.position.set(at.x + 50, at.y + 70);
    this.fx.addChild(hand);
    this.pointer = hand;
    const bob = () => {
      if (hand.destroyed) return;
      this.tweens.to(hand, { y: at.y + 40 }, { duration: 0.35, ease: 'quadOut' });
      this.timers.after(0.4, () => !hand.destroyed && this.tweens.to(hand, { y: at.y + 70 }, { duration: 0.35, ease: 'quadIn' }));
      this.timers.after(0.85, bob);
    };
    bob();
  }

  private hideOffer(): void {
    if (!this.offer) return;
    const o = this.offer;
    this.offer = null;
    this.offerBar = null;
    o.eventMode = 'none';
    this.tweens.to(o, { alpha: 0 }, { duration: 0.15 });
    this.timers.after(0.16, () => o.destroy({ children: true }));
  }

  // ---------- pause and end

  private setPaused(on: boolean): void {
    if (this.finished || this.paused === on) return;
    this.paused = on;
    if (!on) {
      this.pauseLayer?.destroy({ children: true });
      this.pauseLayer = null;
      return;
    }
    const p = new Container();
    p.addChild(new Graphics().rect(-2000, -2000, 4000, 4000).fill({ color: C.ink, alpha: 0.4 }));
    p.addChild(card(520, 420, C.card, 40));
    const t = label(this.game, tr('paused'), 56, C.ink, '800');
    t.y = -120;
    const resume = button(this.game, { label: tr('resume'), width: 360, color: HEX.sage, onTap: () => this.setPaused(false) });
    resume.y = 10;
    const quit = button(this.game, { label: tr('quit'), width: 360, height: 96, color: HEX.muted, onTap: () => void this.end() });
    quit.y = 130;
    p.addChild(t, resume, quit);
    p.eventMode = 'static';
    p.position.set(this.game.view.width / 2, this.game.view.height / 2);
    this.addChild(p);
    this.pauseLayer = p;
  }

  private async end(): Promise<void> {
    if (this.finished) return;
    this.finished = true;
    this.stopBeat?.();
    if (this.trip && !this.free) markIntro('firstTrip');
    const receipt = this.hunt.receipt();
    const { ReceiptScene } = await import('./receipt.ts');
    void this.game.scenes.go(new ReceiptScene(receipt, this.trip));
  }

  override exit(): void {
    this.stopBeat?.();
  }
}
