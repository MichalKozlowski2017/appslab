import { Container, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { popIn, Scene, squash, type View } from '@funfactory/kit2d';
import { tr } from '../sim/i18n.ts';
import { neighborOfDay, neighborTrip, recipe } from '../sim/recipes.ts';
import { product } from '../sim/catalog.ts';
import { soonest, spoil, wasteValue } from '../sim/pantry.ts';
import { pantryProducts } from '../pantry-view.ts';
import { persist } from '../state.ts';
import { sfx } from '../sfx.ts';
import { save } from '../state.ts';
import { button, C, card, emoji, fitScale, HEX, label, money, tickButtons } from '../ui.ts';
import { artIcon, Backdrop } from '../art.ts';

/** The start of a day: shopping for today's neighbour, or for yourself. */
export class DayScene extends Scene {
  readonly id = 'day';
  private backdrop!: Backdrop;
  private heading!: Text;
  private sub!: Text;
  private neighborCard!: Container;
  private selfCard!: Container;
  private back!: Container;
  private notice: Container | null = null;

  override enter(): void {
    this.backdrop = new Backdrop('street', 0.5);
    this.addChildAt(this.backdrop, 0);
    // Morning check of the pantry: what went off overnight is thrown away (once per day).
    if (save.spoilDay !== save.day) {
      const r = spoil(save.pantry, save.day);
      save.pantry = r.stock;
      save.lastSpoiled = r.spoiled;
      const lost = wasteValue(r.spoiled);
      save.wasted += lost;
      // Wasted food costs real savings.
      save.piggy = Math.max(0, save.piggy - lost);
      save.spoilDay = save.day;
      persist();
    }
    const n = neighborOfDay(save.day);
    const dish = recipe(n.recipe);
    this.heading = label(this.game, tr('forWhom'), 56, C.ink, '800');
    this.sub = label(this.game, `${tr('dayN', { n: save.day + 1 })}  ·  ${tr('piggy', { v: money(save.piggy) })}`, 26, C.muted, '700');
    this.addChild(this.heading, this.sub);

    // Neighbour: who, what they ask for, the dish.
    this.neighborCard = new Container();
    this.neighborCard.addChild(card(620, 380, C.card, 40));
    const tag = label(this.game, tr(`for_${n.id}`), 30, C.terracotta, '800');
    tag.y = -150;
    const face = artIcon(this.game, 'npc', n.id, 160, n.emoji);
    face.position.set(-200, -30);
    const name = label(this.game, tr(`neighbor_${n.id}`), 38, C.ink, '800');
    name.anchor.set(0, 0.5);
    name.position.set(-120, -90);
    const line = label(this.game, `„${tr(`request_${n.id}`)}”`, 27, C.ink, '600', { wordWrap: true, wordWrapWidth: 400, lineHeight: 34 });
    line.anchor.set(0, 0);
    line.position.set(-120, -60);
    const want = label(this.game, tr('wants', { dish: tr(`recipe_${dish.id}`) }), 30, C.sage, '800', { wordWrap: true, wordWrapWidth: 420 });
    want.anchor.set(0, 0.5);
    want.position.set(-120, 120);
    const plate = artIcon(this.game, 'dish', dish.id, 84, dish.emoji);
    plate.position.set(-200, 118);
    this.neighborCard.addChild(tag, face, name, line, want, plate);
    this.tappable(this.neighborCard, async () => {
      const { ListScene } = await import('./list.ts');
      void this.game.scenes.go(new ListScene(neighborTrip(n)));
    });

    this.selfCard = new Container();
    this.selfCard.addChild(card(620, 260, C.card, 40));
    const me = label(this.game, tr('forMe'), 40, C.ink, '800');
    me.anchor.set(0, 0.5);
    me.position.set(-120, -40);
    const hint = label(this.game, tr('forMeHint'), 26, C.muted, '600', { wordWrap: true, wordWrapWidth: 400 });
    hint.anchor.set(0, 0);
    hint.position.set(-120, 0);
    const book = emoji(this.game, '📖', 100);
    book.x = -210;
    this.selfCard.addChild(me, hint, book);
    const soon = pantryProducts(save.pantry, save.day).filter((id) => (soonest(save.pantry, id, save.day) ?? 99) <= 1);
    if (soon.length) {
      const use = label(this.game, tr('useSoon', { items: soon.map((id) => product(id).emoji).join('') }), 24, C.terracotta, '800');
      use.anchor.set(0, 0.5);
      use.position.set(-120, 90);
      this.selfCard.addChild(use);
    }
    if (save.lastSpoiled.length) {
      const n = new Container();
      n.addChild(card(620, 120, 0xfbe1db, 28, false));
      const head = label(this.game, tr('spoiledOvernight'), 24, C.danger, '800');
      head.anchor.set(0, 0.5);
      head.position.set(-280, -24);
      const what = label(this.game, [...new Set(save.lastSpoiled.map((s) => product(s.product).emoji))].join(' '), 34, C.ink, '700');
      what.anchor.set(0, 0.5);
      what.position.set(-280, 24);
      const cost = label(this.game, tr('wasteFromPiggy', { v: money(wasteValue(save.lastSpoiled)) }), 24, C.danger, '800');
      cost.anchor.set(1, 0.5);
      cost.position.set(280, 24);
      n.addChild(head, what, cost);
      this.notice = n;
      this.addChild(n);
      void popIn(this.tweens, n, 0.4, 0.4);
    }
    this.tappable(this.selfCard, async () => {
      const { CookbookScene } = await import('./cookbook.ts');
      void this.game.scenes.go(new CookbookScene());
    });

    this.back = new Container();
    const menuBtn = button(this.game, { label: tr('menu'), width: 220, color: HEX.muted, onTap: () => void this.menu() });
    menuBtn.x = -150;
    const homeBtn = button(this.game, { label: tr('homeBtn'), width: 260, color: HEX.sage, onTap: () => void this.home() });
    homeBtn.x = 130;
    this.back.addChild(menuBtn, homeBtn);
    this.addChild(this.neighborCard, this.selfCard, this.back);
    void popIn(this.tweens, this.neighborCard, 0.45, 0.05);
    void popIn(this.tweens, this.selfCard, 0.45, 0.15);
    this.game.markReady();
  }

  private tappable(c: Container, go: () => void): void {
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.on('pointertap', () => {
      haptics.tap();
      sfx(this.game, 'pick');
      void squash(this.tweens, c, 0.05, 0.2);
      this.timers.after(0.12, go);
    });
  }

  private async home(): Promise<void> {
    const { HomeScene } = await import('./home.ts');
    void this.game.scenes.go(new HomeScene('day'));
  }

  private async menu(): Promise<void> {
    const { MenuScene } = await import('./menu.ts');
    void this.game.scenes.go(new MenuScene());
  }

  override update(dt: number): void {
    tickButtons(this, dt);
  }

  override resize(view: View): void {
    this.backdrop.layout(view);
    const cx = view.width / 2;
    const top = view.safe.top;
    const bottom = view.height - view.safe.bottom;
    this.heading.position.set(cx, top + 100);
    this.sub.position.set(cx, top + 160);
    const room = bottom - 140 - (top + 200);
    const k = Math.min(1, room / 690);
    fitScale(this.tweens, this.neighborCard, k);
    fitScale(this.tweens, this.selfCard, k);
    this.neighborCard.position.set(cx, top + 200 + 190 * k + 10);
    this.selfCard.position.set(cx, top + 200 + (380 + 40 + 130) * k + 10);
    this.back.position.set(cx, bottom - 80);
    this.notice?.position.set(cx, bottom - 210);
  }
}
