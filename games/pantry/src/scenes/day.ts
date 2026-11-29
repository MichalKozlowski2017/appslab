import { Container, Graphics, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { popIn, pulse, Scene, squash, type Button, type View } from '@funfactory/kit2d';
import { tr } from '../sim/i18n.ts';
import { neighborOfDay, neighborTrip, recipe } from '../sim/recipes.ts';
import { product } from '../sim/catalog.ts';
import { soonest, spoil, starterPantry, wasteValue } from '../sim/pantry.ts';
import { pantryProducts } from '../pantry-view.ts';
import { markIntro, persist, save, seen, unlocked } from '../state.ts';
import { sfx } from '../sfx.ts';
import { button, C, card, emoji, fitScale, HEX, label, money, tickButtons } from '../ui.ts';
import { artIcon, Backdrop, releaseStale } from '../art.ts';
import { settingsPanel } from '../settings.ts';

/**
 * The start of a day (and of the game: there is no menu). At first a neighbour knocks with one request; from
 * the third day there is also cooking for yourself, later the home upgrades.
 */
export class DayScene extends Scene {
  readonly id = 'day';
  private backdrop!: Backdrop;
  private heading!: Text;
  private sub!: Text;
  private neighborCard!: Container;
  private selfCard: Container | null = null;
  private go: Button | null = null;
  private homeBtn: Container | null = null;
  private gear!: Button;
  private notice: Container | null = null;
  private overlay: Container | null = null;

  override enter(): void {
    this.backdrop = new Backdrop('street', 0.5);
    this.addChildAt(this.backdrop, 0);
    const f = unlocked();
    if (f.forMe) this.morningCheck();
    const n = neighborOfDay(save.day);
    const dish = recipe(n.recipe);
    this.heading = label(this.game, f.forMe ? tr('forWhom') : save.day === 0 ? tr('knock') : tr('dayN', { n: save.day + 1 }), 56, C.ink, '800');
    const subText = save.day === 0 ? tr('dayN', { n: 1 }) : `${tr('dayN', { n: save.day + 1 })}  ·  ${tr('piggy', { v: money(save.piggy) })}`;
    this.sub = label(this.game, subText, 26, C.muted, '700');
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
    const toNeighbor = async () => {
      const { ListScene } = await import('./list.ts');
      void this.game.scenes.go(new ListScene(neighborTrip(n)));
    };
    this.tappable(this.neighborCard, toNeighbor);
    this.addChild(this.neighborCard);
    void popIn(this.tweens, this.neighborCard, 0.45, 0.05);

    if (f.forMe) this.buildSelfCard();
    else {
      // Only the neighbour for now: one clear answer.
      this.go = button(this.game, { label: tr('sure'), width: 440, height: 110, fontSize: 40, color: HEX.terracotta, onTap: () => void toNeighbor() });
      this.addChild(this.go);
      void popIn(this.tweens, this.go, 0.4, 0.35);
      this.timers.after(1.2, () => this.go && void pulse(this.tweens, this.go, 0.06, 0.4));
    }

    if (f.home) {
      const fresh = !seen('home');
      if (fresh) markIntro('home');
      const h = new Container();
      h.addChild(button(this.game, { label: tr('homeBtn'), width: 300, color: HEX.sage, onTap: () => void this.home() }));
      if (fresh) {
        // A "new" badge the first time it shows up.
        const badge = new Container();
        badge.addChild(new Graphics().roundRect(-56, -22, 112, 44, 22).fill({ color: C.danger }), label(this.game, tr('newBadge'), 24, 0xffffff, '800'));
        badge.position.set(130, -50);
        badge.rotation = 0.15;
        h.addChild(badge);
        void popIn(this.tweens, badge, 0.4, 0.6);
      }
      this.homeBtn = h;
      this.addChild(h);
    }

    this.gear = button(this.game, { label: '⚙', width: 96, height: 88, fontSize: 40, color: HEX.muted, onTap: () => this.openSettings() });
    this.addChild(this.gear);

    if (f.forMe && !seen('cookbook')) this.timers.after(0.5, () => this.cookbookGift());
    this.game.markReady();
  }

  /** Morning check of the pantry: what went off overnight is thrown away (once per day). */
  private morningCheck(): void {
    if (save.spoilDay === save.day) return;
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

  private buildSelfCard(): void {
    const c = new Container();
    c.addChild(card(620, 260, C.card, 40));
    const me = label(this.game, tr('forMe'), 40, C.ink, '800');
    me.anchor.set(0, 0.5);
    me.position.set(-120, -40);
    const hint = label(this.game, tr('forMeHint'), 26, C.muted, '600', { wordWrap: true, wordWrapWidth: 400 });
    hint.anchor.set(0, 0);
    hint.position.set(-120, 0);
    const book = emoji(this.game, '📖', 100);
    book.x = -210;
    c.addChild(me, hint, book);
    const soon = pantryProducts(save.pantry, save.day).filter((id) => (soonest(save.pantry, id, save.day) ?? 99) <= 1);
    if (soon.length) {
      const use = label(this.game, tr('useSoon', { items: soon.map((id) => product(id).emoji).join('') }), 24, C.terracotta, '800');
      use.anchor.set(0, 0.5);
      use.position.set(-120, 90);
      c.addChild(use);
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
    this.tappable(c, async () => {
      const { CookbookScene } = await import('./cookbook.ts');
      void this.game.scenes.go(new CookbookScene());
    });
    this.selfCard = c;
    this.addChild(c);
    void popIn(this.tweens, c, 0.45, 0.15);
  }

  /** The first neighbour says thank you with her cookbook: cooking for yourself (and the pantry) starts. */
  private cookbookGift(): void {
    const o = new Container();
    const dim = new Graphics().rect(-2000, -2000, 4000, 4000).fill({ color: C.ink, alpha: 0.4 });
    dim.eventMode = 'static';
    const panel = card(600, 640, C.card, 40);
    const who = artIcon(this.game, 'npc', 'halina', 170, '👵');
    who.position.set(-90, -190);
    const book = emoji(this.game, '📖', 120);
    book.position.set(90, -180);
    const text = label(this.game, tr('cookbookGift'), 30, C.ink, '700', { wordWrap: true, wordWrapWidth: 520, align: 'center', lineHeight: 40 });
    text.y = 10;
    const ok = button(this.game, {
      label: tr('cookbookGiftOk'),
      width: 340,
      color: HEX.terracotta,
      onTap: () => {
        markIntro('cookbook');
        // The pantry starts today with a few basics at home.
        if (save.pantry.length === 0) {
          save.pantry = starterPantry(save.day);
          save.spoilDay = save.day;
          persist();
        }
        this.closeOverlay();
        if (this.selfCard) void pulse(this.tweens, this.selfCard, 0.08, 0.3);
      },
    });
    ok.y = 220;
    o.addChild(dim, panel, who, book, text, ok);
    this.showOverlay(o);
    void popIn(this.tweens, panel, 0.35);
    void popIn(this.tweens, book, 0.4, 0.3);
    sfx(this.game, 'done');
    haptics.success();
  }

  private openSettings(): void {
    this.showOverlay(
      settingsPanel(this.game, this.tweens, {
        close: () => this.closeOverlay(),
        redraw: () => void this.redraw(),
      }),
    );
  }

  private async redraw(): Promise<void> {
    await this.game.scenes.go(new DayScene(), { fade: 0.12 });
    await releaseStale();
  }

  private showOverlay(o: Container): void {
    this.closeOverlay();
    o.position.set(this.game.view.width / 2, this.game.view.height / 2);
    this.overlay = o;
    this.addChild(o);
  }

  private closeOverlay(): void {
    this.overlay?.destroy({ children: true });
    this.overlay = null;
  }

  private tappable(c: Container, go: () => void): void {
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.on('pointertap', () => {
      if (this.overlay) return;
      haptics.tap();
      sfx(this.game, 'pick');
      void squash(this.tweens, c, 0.05, 0.2);
      this.timers.after(0.12, go);
    });
  }

  private async home(): Promise<void> {
    const { HomeScene } = await import('./home.ts');
    void this.game.scenes.go(new HomeScene());
  }

  override update(dt: number): void {
    tickButtons(this, dt);
  }

  override resize(view: View): void {
    this.backdrop.layout(view);
    const cx = view.width / 2;
    const top = view.safe.top;
    const bottom = view.height - view.safe.bottom;
    this.gear.position.set(view.width - 70, top + 64);
    this.heading.position.set(cx, top + 100);
    this.sub.position.set(cx, top + 160);
    if (this.selfCard) {
      const room = bottom - 140 - (top + 200);
      const k = Math.min(1, room / 690);
      fitScale(this.tweens, this.neighborCard, k);
      fitScale(this.tweens, this.selfCard, k);
      this.neighborCard.position.set(cx, top + 200 + 190 * k + 10);
      this.selfCard.position.set(cx, top + 200 + (380 + 40 + 130) * k + 10);
    } else {
      // The neighbour alone, in the middle, with the answer under the card.
      const k = Math.min(1, (bottom - top - 420) / 380);
      fitScale(this.tweens, this.neighborCard, k);
      const mid = top + 200 + (bottom - top - 420) / 2;
      this.neighborCard.position.set(cx, mid);
      this.go?.position.set(cx, mid + 190 * k + 100);
    }
    this.homeBtn?.position.set(cx, bottom - 80);
    this.notice?.position.set(cx, bottom - 210);
    this.overlay?.position.set(cx, view.height / 2);
  }
}
