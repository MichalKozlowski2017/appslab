import { Container, Graphics, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { dotTexture, Particles, popIn, pulse, Scene, type View } from '@funfactory/kit2d';
import { tr } from '../sim/i18n.ts';
import { TEMPOS, type Receipt } from '../sim/hunt.ts';
import type { Trip } from '../sim/recipes.ts';
import { sfx } from '../sfx.ts';
import { persist, save, unlocked } from '../state.ts';
import { button, C, HEX, label, money, tickButtons } from '../ui.ts';
import { Backdrop } from '../art.ts';

const PAPER_W = 600;

/** The receipt after the promo hour: what was bought, what it cost and how much was saved. */
export class ReceiptScene extends Scene {
  readonly id = 'receipt';
  private backdrop!: Backdrop;
  private readonly receipt: Receipt;
  private readonly trip: Trip | null;
  private paper = new Container();
  private buttons = new Container();
  private record = false;
  private particles!: Particles;
  private paperH = 0;

  constructor(receipt: Receipt, trip: Trip | null = null) {
    super();
    this.receipt = receipt;
    this.trip = trip;
  }

  override enter(): void {
    this.backdrop = new Backdrop('shop', 0.5);
    this.addChildAt(this.backdrop, 0);
    const r = this.receipt;
    const key = TEMPOS[r.startLevel]!.id;
    this.record = !this.trip && r.saved > 0 && r.saved > (save.bestSaved[key] ?? 0);
    if (this.record) {
      save.bestSaved[key] = r.saved;
      persist();
    }
    this.particles = new Particles(dotTexture(this.game.app.renderer, 8), this.game.rng);
    this.buildPaper();
    this.addChild(this.paper, this.particles.view, this.buttons);
    const again = this.trip
      ? button(this.game, { label: tr('packGroceries'), width: 330, color: HEX.sage, onTap: () => void this.pack() })
      : button(this.game, { label: tr('again'), width: 330, color: HEX.terracotta, onTap: () => void this.again() });
    if (this.trip) this.buttons.addChild(again);
    else {
      // Practice (from the home corner): again, or back home.
      again.x = 110;
      const back = button(this.game, { label: tr('back'), width: 210, color: HEX.muted, onTap: () => void this.home() });
      back.x = -190;
      this.buttons.addChild(again, back);
    }
    sfx(this.game, 'register');
    haptics.success();
    this.game.markReady();
  }

  private buildPaper(): void {
    const r = this.receipt;
    // Same products in one line: "Milk x3" (bought at the checkout: a separate line).
    const grouped = new Map<string, { id: string; checkout: boolean; n: number; regular: number; paid: number }>();
    for (const l of r.lines) {
      const key = `${l.product}|${l.checkout}`;
      const g = grouped.get(key) ?? { id: l.product, checkout: l.checkout, n: 0, regular: 0, paid: 0 };
      g.n++;
      g.regular += l.regular;
      g.paid += l.paid;
      grouped.set(key, g);
    }
    const rows: Text[][] = [];
    const left = -PAPER_W / 2 + 40;
    const right = PAPER_W / 2 - 40;
    let y = 0;
    const content = new Container();
    const add = (t: Text, x: number, anchorX: number) => {
      t.anchor.set(anchorX, 0);
      t.position.set(x, y);
      content.addChild(t);
      return t;
    };
    add(label(this.game, tr('receipt').toUpperCase(), 44, C.ink, '800'), 0, 0.5);
    y += 58;
    add(label(this.game, tr(this.trip ? 'receiptShopTrip' : 'receiptShop'), 24, C.muted, '600'), 0, 0.5);
    y += 54;
    const dash = () => {
      const g = new Graphics();
      for (let x = left; x < right; x += 18) g.rect(x, y, 10, 3).fill({ color: C.line });
      content.addChild(g);
      y += 22;
    };
    dash();
    if (grouped.size === 0) {
      add(label(this.game, tr('receiptNothing'), 28, C.muted, '600'), 0, 0.5);
      y += 48;
    }
    for (const g of grouped.values()) {
      const base = g.n > 1 ? `${tr(g.id)} x${g.n}` : tr(g.id);
      const name = add(label(this.game, g.checkout ? `${base} (${tr('checkout')})` : base, 28, g.checkout ? C.muted : C.ink, '600'), left, 0);
      const paid = add(label(this.game, money(g.paid), 28, C.ink, '700'), right, 1);
      y += 34;
      const row = [name, paid];
      if (g.paid < g.regular) {
        const was = add(label(this.game, money(g.regular), 22, C.muted, '600'), right, 1);
        content.addChild(new Graphics().rect(was.x - was.width, y + 12, was.width, 2).fill({ color: C.muted }));
        row.push(was);
        y += 36;
      } else y += 8;
      rows.push(row);
    }
    dash();
    add(label(this.game, tr('receiptTotal'), 32, C.ink, '800'), left, 0);
    add(label(this.game, money(r.total), 32, C.ink, '800'), right, 1);
    y += 60;
    // A trip shows only what the player has met: savings once there are promos, the pace once it can change.
    const f = this.trip ? unlocked() : null;
    let saved: Container | null = null;
    if (!f || f.promos) {
      add(label(this.game, tr('receiptSaved'), 30, C.sage, '800'), 0, 0.5);
      y += 40;
      saved = add(label(this.game, money(r.saved), 72, C.sage, '800'), 0, 0.5);
      y += 96;
    }
    if (this.record) {
      const rec = add(label(this.game, tr('receiptRecord'), 34, C.terracotta, '800'), 0, 0.5);
      y += 50;
      this.timers.after(0.9, () => {
        void pulse(this.tweens, rec, 0.25, 0.4);
        sfx(this.game, 'done');
        this.particles.burst(this.game.view.width / 2, this.paper.y + rec.y, {
          count: 60,
          speed: [200, 650],
          life: [0.6, 1.3],
          scale: [0.5, 1.1],
          gravity: 700,
          colors: [C.terracotta, C.mustard, C.sage, C.sky, C.berry],
        });
      });
    }
    if (r.bestCombo > 1) {
      add(label(this.game, tr('receiptBestCombo', { n: r.bestCombo }), 24, C.muted, '600'), 0, 0.5);
      y += 34;
    }
    if (!f || f.speedUps) {
      add(label(this.game, tr('receiptTopTempo', { name: tr(`tempo_${TEMPOS[r.topLevel]!.id}`) }), 24, C.muted, '600'), 0, 0.5);
      y += 50;
    }

    const h = y + 70;
    this.paperH = h;
    const paper = new Graphics();
    paper.rect(-PAPER_W / 2, -10, PAPER_W, h).fill({ color: 0xffffff });
    // Torn zigzag bottom edge.
    const teeth = 20;
    const tw = PAPER_W / teeth;
    paper.moveTo(-PAPER_W / 2, h - 10);
    for (let i = 0; i < teeth; i++) paper.lineTo(-PAPER_W / 2 + i * tw + tw / 2, h + 6).lineTo(-PAPER_W / 2 + (i + 1) * tw, h - 10);
    paper.closePath().fill({ color: 0xffffff });
    const shadow = paper.clone();
    shadow.tint = C.ink;
    shadow.alpha = 0.08;
    shadow.position.set(6, 8);
    content.y = 30;
    this.paper.addChild(shadow, paper, content);
    rows.forEach((row, i) => row.forEach((t) => void popIn(this.tweens, t, 0.25, 0.35 + i * 0.07)));
    if (saved) this.timers.after(0.5, () => void pulse(this.tweens, saved, 0.2, 0.3));
  }

  override resize(view: View): void {
    this.backdrop.layout(view);
    const top = view.safe.top + 40;
    const bottom = view.height - view.safe.bottom - 200;
    const k = Math.min(1, (bottom - top) / (this.paperH + 20));
    this.paper.scale.set(k);
    const finalY = top;
    this.tweens.killOf(this.paper);
    this.paper.position.set(view.width / 2, finalY - this.paperH * k);
    // Printing: the paper slides down from the top.
    this.tweens.to(this.paper, { y: finalY }, { duration: 0.7, ease: 'quadOut' });
    this.buttons.position.set(view.width / 2, view.height - view.safe.bottom - 100);
  }

  private async again(): Promise<void> {
    const { TempoScene } = await import('./tempo.ts');
    void this.game.scenes.go(new TempoScene());
  }

  private async pack(): Promise<void> {
    const items = this.receipt.lines.map((l) => l.product);
    if (items.length === 0 && this.trip?.kind === 'self') {
      // Nothing bought: straight to the kitchen with what is at home.
      const { KitchenScene } = await import('./kitchen.ts');
      void this.game.scenes.go(new KitchenScene(this.trip, this.receipt.saved, []));
      return;
    }
    const { PackScene } = await import('./pack.ts');
    void this.game.scenes.go(new PackScene({ trip: this.trip!, saved: this.receipt.saved, items: this.receipt.lines.map((l) => l.product) }));
  }

  private async home(): Promise<void> {
    const { HomeScene } = await import('./home.ts');
    void this.game.scenes.go(new HomeScene());
  }

  override update(dt: number): void {
    tickButtons(this, dt);
    this.particles.update(dt);
  }
}
