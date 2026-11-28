import { Container, Graphics, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { popIn, Scene, squash, type View } from '@funfactory/kit2d';
import { tr } from '../sim/i18n.ts';
import { priceInfo } from '../sim/prices.ts';
import { TEMPOS } from '../sim/hunt.ts';
import { sfx } from '../sfx.ts';
import { save } from '../state.ts';
import { C, card, emoji, fitScale, label, money } from '../ui.ts';

/** Start screen: two big cards, one per prototype mode. */
export class MenuScene extends Scene {
  readonly id = 'menu';
  private title!: Container;
  private cards: Container[] = [];
  private info!: Text;
  private deco = new Graphics();

  override enter(): void {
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

    const pi = priceInfo();
    this.info = label(this.game, pi ? tr('pricesFrom', { source: pi.source, date: pi.updated }) : tr('pricesBundled'), 24, C.muted, '600');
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
    const t = label(this.game, title, small ? 32 : 46, C.ink, '800');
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

  override resize(view: View): void {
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
    this.title.position.set(cx, top + room * 0.17);
    const k = Math.min(1, (room * 0.66) / 700);
    this.cards.forEach((c) => fitScale(this.tweens, c, k));
    this.cards[0]?.position.set(cx, top + room * 0.17 + 280 * k);
    this.cards[1]?.position.set(cx, top + room * 0.17 + (280 + 250) * k);
    this.cards[2]?.position.set(cx, top + room * 0.17 + (280 + 250 + 210) * k);
    this.info.position.set(cx, view.height - view.safe.bottom - 40);
  }
}
