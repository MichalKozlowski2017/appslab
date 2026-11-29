import { Container, Graphics, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { popIn, Scene, type View } from '@funfactory/kit2d';
import { product } from '../sim/catalog.ts';
import { tr } from '../sim/i18n.ts';
import { addPacks, check, consume, cornerShop, type CheckLine } from '../sim/pantry.ts';
import type { Trip } from '../sim/recipes.ts';
import { sfx } from '../sfx.ts';
import { persist, save } from '../state.ts';
import { button, C, emoji, HEX, label, money, tickButtons } from '../ui.ts';
import { artIcon, Backdrop } from '../art.ts';

/**
 * Back home from shopping for yourself: the groceries go into the pantry, then the recipes take what they
 * need. Here it shows whether you remembered your pantry well.
 */
export class KitchenScene extends Scene {
  readonly id = 'kitchen';
  private backdrop!: Backdrop;
  private readonly trip: Trip;
  private readonly saved: number;
  private readonly bought: string[];
  private body = new Container();
  private buttons = new Container();
  private lines: CheckLine[] = [];
  private bodyH = 0;

  constructor(trip: Trip, saved: number, bought: string[]) {
    super();
    this.trip = trip;
    this.saved = saved;
    this.bought = bought;
  }

  override enter(): void {
    this.backdrop = new Backdrop('kitchen', 0.6);
    this.addChildAt(this.backdrop, 0);
    // Unpacking: everything bought goes on the shelves (once, even if this scene is entered again).
    save.pantry = addPacks(save.pantry, this.bought, save.day, save.upgrades);
    // The groceries are home: today's errand is done (a restart must not unpack them twice).
    save.run = null;
    persist();
    this.lines = check(save.pantry, this.trip.needs);
    const missing = this.lines.filter((l) => l.missing > 0);

    const title = label(this.game, tr('kitchen'), 52, C.ink, '800');
    const sub = label(this.game, tr('kitchenHint'), 26, C.muted, '700');
    sub.y = 54;
    this.body.addChild(title, sub);
    let y = 120;
    const w = 620;
    this.lines.forEach((l, i) => {
      const row = new Container();
      const ok = l.missing === 0;
      row.addChild(new Graphics().roundRect(-w / 2, -34, w, 68, 18).fill({ color: ok ? 0xe6f2df : 0xfbe1db }));
      const icon = artIcon(this.game, 'prod', l.product, 54, product(l.product).emoji);
      icon.x = -w / 2 + 44;
      const name = label(this.game, tr(l.product), 26, C.ink, '700');
      name.anchor.set(0, 0.5);
      name.position.set(-w / 2 + 84, -11);
      const detail = label(this.game, tr('needHave', { need: l.need, have: l.have }), 20, C.muted, '700');
      detail.anchor.set(0, 0.5);
      detail.position.set(-w / 2 + 84, 17);
      const mark = label(this.game, ok ? '✓' : tr('missingN', { n: l.missing }), ok ? 40 : 24, ok ? C.sage : C.danger, '800');
      mark.anchor.set(1, 0.5);
      mark.x = w / 2 - 20;
      row.addChild(icon, name, detail, mark);
      row.y = y;
      this.body.addChild(row);
      void popIn(this.tweens, row, 0.3, 0.15 + i * 0.12);
      this.timers.after(0.15 + i * 0.12, () => sfx(this.game, ok ? 'rotate' : 'nope', ok ? 1 + i * 0.05 : 1));
      y += 80;
    });
    const verdict = label(this.game, missing.length ? tr('missingSome') : tr('allThere'), 36, missing.length ? C.danger : C.sage, '800');
    verdict.y = y + 20;
    this.body.addChild(verdict);
    this.bodyH = y + 60;
    this.timers.after(0.3 + this.lines.length * 0.12, () => {
      if (missing.length) haptics.error();
      else {
        haptics.success();
        sfx(this.game, 'done');
      }
    });

    if (missing.length) {
      const shop = cornerShop(Object.fromEntries(missing.map((l) => [l.product, l.missing])));
      const buy = button(this.game, { label: tr('cornerShop', { v: money(shop.cost) }), width: 600, height: 96, fontSize: 32, color: HEX.terracotta, onTap: () => void this.cook(shop.items, shop.cost) });
      buy.y = -110;
      const without = button(this.game, { label: tr('cookWithout'), width: 600, height: 88, fontSize: 30, color: HEX.muted, onTap: () => void this.cook([], 0) });
      without.y = 0;
      this.buttons.addChild(buy, without);
    } else {
      const go = button(this.game, { label: tr('cook'), width: 400, color: HEX.terracotta, onTap: () => void this.cook([], 0) });
      this.buttons.addChild(go);
    }
    this.addChild(this.body, this.buttons);
    this.game.markReady();
  }

  private async cook(extra: string[], extraCost: number): Promise<void> {
    this.buttons.eventMode = 'none';
    if (extra.length) save.pantry = addPacks(save.pantry, extra, save.day, save.upgrades);
    const r = consume(save.pantry, this.trip.needs);
    save.pantry = r.stock;
    persist();
    const complete = Object.keys(r.missing).length === 0;
    const { CookedScene } = await import('./cooked.ts');
    void this.game.scenes.go(new CookedScene(this.trip, { saved: this.saved, extraCost, complete }));
  }

  override update(dt: number): void {
    tickButtons(this, dt);
  }

  override resize(view: View): void {
    this.backdrop.layout(view);
    const top = view.safe.top + 60;
    const bottom = view.height - view.safe.bottom;
    const room = bottom - 260 - top;
    const k = Math.min(1, room / this.bodyH);
    this.body.scale.set(k);
    this.body.position.set(view.width / 2, top);
    this.buttons.position.set(view.width / 2, bottom - 80);
  }
}
