import { Container, Graphics, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { type Button, popIn, pulse, Scene, type View } from '@funfactory/kit2d';
import { product } from '../sim/catalog.ts';
import { tr } from '../sim/i18n.ts';
import { soonest } from '../sim/pantry.ts';
import { listCost, MAX_RECIPES, packsFor, RECIPES, selfTrip } from '../sim/recipes.ts';
import { save } from '../state.ts';
import { sfx } from '../sfx.ts';
import { button, C, card, emoji, fitScale, HEX, label, money, tickButtons } from '../ui.ts';
import { artIcon, Backdrop } from '../art.ts';

const CARD_W = 320;
const CARD_H = 180;

/** Cooking for yourself: pick one or two recipes; the shopping list follows from them. */
export class CookbookScene extends Scene {
  readonly id = 'cookbook';
  private backdrop!: Backdrop;
  private heading!: Text;
  private hint!: Text;
  private grid = new Container();
  private cards: { root: Container; ring: Graphics; id: string }[] = [];
  private picked: string[] = [];
  private back!: Button;
  private next!: Button;

  override enter(): void {
    this.backdrop = new Backdrop('kitchen', 0.6);
    this.addChildAt(this.backdrop, 0);
    this.heading = label(this.game, tr('cookbook'), 52, C.ink, '800');
    this.hint = label(this.game, tr('cookbookHint'), 26, C.muted, '700');
    this.addChild(this.heading, this.hint, this.grid);
    RECIPES.forEach((r, i) => {
      const root = new Container();
      root.addChild(card(CARD_W, CARD_H, C.card, 28));
      const ring = new Graphics();
      root.addChild(ring);
      const dish = artIcon(this.game, 'dish', r.id, 84, r.emoji);
      dish.position.set(-CARD_W / 2 + 56, -30);
      const name = label(this.game, tr(`recipe_${r.id}`), 26, C.ink, '800', { wordWrap: true, wordWrapWidth: 210, lineHeight: 28 });
      name.anchor.set(0, 0.5);
      name.position.set(-CARD_W / 2 + 104, -38);
      const parts = Object.keys(r.ingredients).map((id) => product(id).emoji).join('');
      const icons = emoji(this.game, parts, 26);
      icons.anchor.set(0, 0.5);
      icons.position.set(-CARD_W / 2 + 22, 34);
      // Uses up something that is about to go off at home: a nudge towards cooking without waste.
      const rescue = Object.keys(r.ingredients).filter((id) => {
        const d = soonest(save.pantry, id, save.day);
        return d !== null && d <= 1;
      });
      if (rescue.length) {
        const tag = label(this.game, tr('useSoon', { items: rescue.map((id) => product(id).emoji).join('') }), 20, C.terracotta, '800');
        tag.anchor.set(0, 0.5);
        tag.position.set(-CARD_W / 2 + 22, 66);
        root.addChild(tag);
      }
      const cost = label(this.game, money(listCost(packsFor(r.ingredients))), 24, C.muted, '700');
      cost.anchor.set(1, 0.5);
      cost.position.set(CARD_W / 2 - 18, 66);
      root.addChild(dish, name, icons, cost);
      root.eventMode = 'static';
      root.cursor = 'pointer';
      root.on('pointertap', () => this.toggle(r.id, root));
      this.grid.addChild(root);
      this.cards.push({ root, ring, id: r.id });
      void popIn(this.tweens, root, 0.35, i * 0.03);
    });
    this.back = button(this.game, { label: tr('back'), width: 200, color: HEX.muted, onTap: () => void this.goBack() });
    this.next = button(this.game, { label: tr('shoppingList'), width: 360, color: HEX.terracotta, onTap: () => void this.goNext() });
    this.addChild(this.back, this.next);
    this.refresh();
    this.game.markReady();
  }

  private toggle(id: string, root: Container): void {
    const i = this.picked.indexOf(id);
    if (i >= 0) this.picked.splice(i, 1);
    else {
      if (this.picked.length >= MAX_RECIPES) this.picked.shift();
      this.picked.push(id);
    }
    haptics.tap();
    sfx(this.game, 'rotate', i >= 0 ? 0.9 : 1.15);
    void pulse(this.tweens, root, 0.05);
    this.refresh();
  }

  private refresh(): void {
    for (const c of this.cards) {
      const on = this.picked.includes(c.id);
      c.ring.clear();
      if (on) c.ring.roundRect(-CARD_W / 2 - 4, -CARD_H / 2 - 4, CARD_W + 8, CARD_H + 8, 32).stroke({ color: C.sage, width: 8 });
    }
    this.hint.text = this.picked.length ? tr('pickedN', { n: this.picked.length, max: MAX_RECIPES }) : tr('cookbookHint');
    this.next.setEnabled(this.picked.length > 0);
  }

  private async goBack(): Promise<void> {
    const { DayScene } = await import('./day.ts');
    void this.game.scenes.go(new DayScene());
  }

  private async goNext(): Promise<void> {
    if (!this.picked.length) return;
    const { PantryScene } = await import('./pantry.ts');
    void this.game.scenes.go(new PantryScene(selfTrip(this.picked)));
  }

  override update(dt: number): void {
    tickButtons(this, dt);
  }

  override resize(view: View): void {
    this.backdrop.layout(view);
    const cx = view.width / 2;
    const top = view.safe.top;
    const bottom = view.height - view.safe.bottom;
    this.heading.position.set(cx, top + 80);
    this.hint.position.set(cx, top + 136);
    const rows = Math.ceil(this.cards.length / 2);
    const gridTop = top + 180;
    const room = bottom - 150 - gridTop;
    const k = Math.min(1, room / (rows * (CARD_H + 16)));
    this.cards.forEach((c, i) => {
      fitScale(this.tweens, c.root, k);
      c.root.position.set(cx + (i % 2 === 0 ? -1 : 1) * (CARD_W / 2 + 8) * k, gridTop + (Math.floor(i / 2) + 0.5) * (CARD_H + 16) * k);
    });
    this.back.position.set(cx - 200, bottom - 80);
    this.next.position.set(cx + 110, bottom - 80);
  }
}
