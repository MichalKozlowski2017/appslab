import { Container, Graphics, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { popIn, Scene, squash, type View } from '@funfactory/kit2d';
import { tr } from '../sim/i18n.ts';
import { priceInfo } from '../sim/prices.ts';
import { TEMPOS } from '../sim/hunt.ts';
import { sfx } from '../sfx.ts';
import { save } from '../state.ts';
import { button, C, card, emoji, fitScale, HEX, label, money, tickButtons } from '../ui.ts';
import { availableStyles, Backdrop, currentStyle, releaseStale, setStyle } from '../art.ts';
import type { Button } from '@funfactory/kit2d';
import { persist } from '../state.ts';

/** Start screen: two big cards, one per prototype mode. */
export class MenuScene extends Scene {
  readonly id = 'menu';
  private backdrop!: Backdrop;
  private title!: Container;
  private cards: Container[] = [];
  private info!: Text;
  private styleBtn!: Button;
  private deco = new Graphics();

  override enter(): void {
    this.backdrop = new Backdrop('street', 0.35);
    this.addChildAt(this.backdrop, 0);
    this.addChild(this.deco);
    this.title = new Container();
    const name = label(this.game, tr('title'), 76, C.ink, '800');
    const sub = label(this.game, tr('subtitle'), 30, C.muted, '600');
    sub.y = 62;
    this.title.addChild(emoji(this.game, '🧺', 110), name, sub);
    this.title.children[0]!.y = -120;
    this.addChild(this.title);

    const best = Math.max(0, ...Object.values(save.bestSaved));
    this.cards = [
      this.modeCard('🧺', tr('newDay'), tr('newDayHint'), `${tr('dayN', { n: save.day + 1 })} · ${tr('piggy', { v: money(save.piggy) })}`, 0xf6c9b8, async () => {
        const { DayScene } = await import('./day.ts');
        void this.game.scenes.go(new DayScene());
      }),
      this.modeCard('📦', `${tr('practice')}: ${tr('practicePack')}`, tr('packBagHint'), tr('bagLevel', { n: save.packLevel + 1 }), C.kraftLight, async () => {
        const { PackScene } = await import('./pack.ts');
        void this.game.scenes.go(new PackScene());
      }, true),
      this.modeCard('🏷️', `${tr('practice')}: ${tr('practiceHunt')}`, tr('promoHourHint'), best > 0 ? tr('bestSaved', { v: money(best) }) : tr(`tempo_${TEMPOS[save.lastTempo]?.id ?? 'brisk'}`), 0xffe7a3, async () => {
        const { TempoScene } = await import('./tempo.ts');
        void this.game.scenes.go(new TempoScene());
      }, true),
    ];
    for (const c of this.cards) this.addChild(c);

    // Style under test: one tap switches to the next one and redraws the screen.
    this.styleBtn = button(this.game, { label: tr('artStyle', { name: tr(`style_${currentStyle()}`) }), width: 420, height: 80, fontSize: 28, color: HEX.terracotta, onTap: () => void this.nextStyle() });
    this.addChild(this.styleBtn);

    const pi = priceInfo();
    this.info = label(this.game, pi ? tr('pricesFrom', { source: pi.source, date: pi.updated }) : tr('pricesBundled'), 24, C.ink, '700');
    this.addChild(this.info);
    this.cards.forEach((c, i) => void popIn(this.tweens, c, 0.45, 0.1 + i * 0.08));
    this.game.markReady();
  }

  private modeCard(icon: string, title: string, hint: string, meta: string, color: number, go: () => void, small = false): Container {
    const w = 600;
    const h = small ? 190 : 250;
    const c = new Container();
    c.addChild(card(w, h, C.card, 36));
    const band = new Graphics().roundRect(-w / 2 + 18, -h / 2 + 18, 180, h - 36, 26).fill({ color });
    c.addChild(band);
    const ic = emoji(this.game, icon, small ? 72 : 96);
    ic.x = -w / 2 + 108;
    c.addChild(ic);
    const t = label(this.game, title, small ? 28 : 46, C.ink, '800');
    t.anchor.set(0, 0.5);
    t.position.set(-w / 2 + 226, small ? -46 : -50);
    const hn = label(this.game, hint, small ? 24 : 28, C.muted, '600', { wordWrap: true, wordWrapWidth: 340 });
    hn.anchor.set(0, 0.5);
    hn.position.set(-w / 2 + 226, small ? 0 : 8);
    const m = label(this.game, meta, small ? 22 : 26, C.sage, '700');
    m.anchor.set(0, 0.5);
    m.position.set(-w / 2 + 226, small ? 46 : 70);
    c.addChild(t, hn, m);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.on('pointertap', () => {
      haptics.tap();
      sfx(this.game, 'pick');
      void squash(this.tweens, c, 0.06, 0.2);
      this.timers.after(0.12, go);
    });
    return c;
  }

  private async nextStyle(): Promise<void> {
    const list = availableStyles();
    const next = list[(list.indexOf(currentStyle()) + 1) % list.length]!;
    await setStyle(next);
    save.artStyle = next;
    persist();
    await this.game.scenes.go(new MenuScene(), { fade: 0.12 });
    await releaseStale();
  }

  override update(dt: number): void {
    tickButtons(this, dt);
  }

  override resize(view: View): void {
    this.backdrop.layout(view);
    const cx = view.width / 2;
    this.deco.clear();
    // Soft awning stripes at the top: a shop front.
    const stripes = 8;
    const sw = view.width / stripes;
    for (let i = 0; i < stripes; i++) {
      this.deco.rect(i * sw, 0, sw, view.safe.top + 70).fill({ color: i % 2 ? C.terracotta : C.card });
      this.deco.circle(i * sw + sw / 2, view.safe.top + 70, sw / 2).fill({ color: i % 2 ? C.terracotta : C.card });
    }
    const top = view.safe.top + 70;
    const room = view.height - top - view.safe.bottom;
    this.title.position.set(cx, top + Math.max(230, room * 0.17));
    // Cards between the title and the style button, scaled down on short screens.
    const cardsTop = this.title.y + 120;
    const cardsBottom = view.height - view.safe.bottom - 165;
    const heights = [250, 190, 190];
    const need = heights.reduce((a, h) => a + h, 0) + 2 * 22;
    const k = Math.min(1, (cardsBottom - cardsTop) / need);
    let y = cardsTop;
    this.cards.forEach((c, i) => {
      fitScale(this.tweens, c, k);
      c.position.set(cx, y + (heights[i]! * k) / 2);
      y += (heights[i]! + 22) * k;
    });
    this.info.position.set(cx, view.height - view.safe.bottom - 40);
    this.styleBtn.position.set(cx, view.height - view.safe.bottom - 110);
  }
}
