import { Container, Graphics, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { dotTexture, Particles, popIn, pulse, Scene, type View } from '@funfactory/kit2d';
import { tr } from '../sim/i18n.ts';
import { applyUpgrade, buyState, upgrade, UPGRADES } from '../sim/upgrades.ts';
import { sfx } from '../sfx.ts';
import { persist, save } from '../state.ts';
import { button, C, card, emoji, fitScale, HEX, label, money, tickButtons } from '../ui.ts';
import { artIcon, Backdrop } from '../art.ts';

const CARD_W = 620;
const CARD_H = 190;

/** Home: kitchen upgrades bought with the piggy bank. */
export class HomeScene extends Scene {
  readonly id = 'home';
  private backdrop!: Backdrop;
  private title!: Text;
  private piggy!: Text;
  private hint!: Text;
  private list = new Container();
  private back!: Container;
  private particles!: Particles;
  private practice = new Container();

  override enter(): void {
    this.backdrop = new Backdrop('kitchen', 0.6);
    this.addChildAt(this.backdrop, 0);
    this.title = label(this.game, tr('home'), 56, C.ink, '800');
    this.piggy = label(this.game, tr('piggy', { v: money(save.piggy) }), 38, C.sage, '800');
    this.hint = label(this.game, tr('homeHint'), 24, C.muted, '700', { wordWrap: true, wordWrapWidth: 620, align: 'center' });
    this.particles = new Particles(dotTexture(this.game.app.renderer, 8), this.game.rng);
    this.back = button(this.game, { label: tr('back'), width: 260, color: HEX.muted, onTap: () => void this.goBack() });
    this.buildPractice();
    this.addChild(this.title, this.piggy, this.hint, this.list, this.practice, this.particles.view, this.back);
    this.build(true);
    this.game.markReady();
  }

  private build(animate: boolean): void {
    for (const c of [...this.list.children]) c.destroy({ children: true });
    UPGRADES.forEach((u, i) => {
      const c = new Container();
      const state = buyState(u.id, save.upgrades, save.piggy);
      c.addChild(card(CARD_W, CARD_H, state === 'owned' ? 0xeaf3e4 : C.card, 30));
      const icon = artIcon(this.game, 'up', u.id, 110, u.emoji);
      icon.x = -CARD_W / 2 + 70;
      if (state === 'locked') icon.alpha = 0.4;
      const name = label(this.game, tr(`up_${u.id}`), 32, C.ink, '800');
      name.anchor.set(0, 0.5);
      name.position.set(-CARD_W / 2 + 130, -52);
      const desc = label(this.game, tr(`upDesc_${u.id}`), 22, C.muted, '600', { wordWrap: true, wordWrapWidth: 440, lineHeight: 26 });
      desc.anchor.set(0, 0);
      desc.position.set(-CARD_W / 2 + 130, -28);
      c.addChild(icon, name, desc);
      const y = CARD_H / 2 - 40;
      if (state === 'owned') {
        const ok = label(this.game, tr('owned'), 28, C.sage, '800');
        ok.anchor.set(1, 0.5);
        ok.position.set(CARD_W / 2 - 24, y);
        c.addChild(ok);
      } else if (state === 'locked') {
        const lock = label(this.game, tr('needsFirst', { name: tr(`up_${u.needs}`) }), 24, C.muted, '800');
        lock.anchor.set(1, 0.5);
        lock.position.set(CARD_W / 2 - 24, y);
        c.addChild(lock);
      } else if (state === 'short') {
        // Progress of the piggy bank towards the price.
        const k = Math.min(1, save.piggy / u.price);
        const bar = new Graphics().roundRect(-CARD_W / 2 + 130, y - 8, 240, 16, 8).fill({ color: C.line }).roundRect(-CARD_W / 2 + 130, y - 8, 240 * k, 16, 8).fill({ color: C.mustard });
        const short = label(this.game, tr('missingMoney', { v: money(u.price - save.piggy) }), 22, C.terracotta, '800');
        short.anchor.set(1, 0.5);
        short.position.set(CARD_W / 2 - 24, y);
        c.addChild(bar, short);
      } else {
        const buy = button(this.game, { label: tr('buyFor', { v: money(u.price) }), width: 280, height: 72, fontSize: 26, color: HEX.sage, onTap: () => this.buy(u.id, c) });
        buy.position.set(CARD_W / 2 - 160, y - 4);
        c.addChild(buy);
      }
      this.list.addChild(c);
      if (animate) void popIn(this.tweens, c, 0.35, 0.05 + i * 0.07);
    });
    this.piggy.text = tr('piggy', { v: money(save.piggy) });
    this.layoutList();
  }

  private buy(id: string, at: Container): void {
    const u = upgrade(id);
    if (buyState(id, save.upgrades, save.piggy) !== 'ready') return;
    const before = [...save.upgrades];
    save.piggy -= u.price;
    save.upgrades = [...save.upgrades, id];
    save.pantry = applyUpgrade(save.pantry, before, save.upgrades, save.day);
    persist();
    sfx(this.game, 'register');
    this.timers.after(0.3, () => sfx(this.game, 'done'));
    haptics.success();
    const p = this.toLocal(at.getGlobalPosition());
    this.particles.burst(p.x, p.y, { count: 60, speed: [200, 650], life: [0.6, 1.2], scale: [0.5, 1.1], gravity: 700, colors: [C.terracotta, C.mustard, C.sage, C.sky, C.berry] });
    this.build(false);
    void pulse(this.tweens, this.piggy, 0.2);
    const toast = label(this.game, tr('boughtUp', { name: tr(`up_${id}`) }), 40, C.terracotta, '800', { stroke: { color: 0xffffff, width: 8 } });
    toast.position.set(this.game.view.width / 2, this.game.view.height * 0.45);
    this.addChild(toast);
    void popIn(this.tweens, toast, 0.35);
    this.timers.after(1.4, () => this.tweens.to(toast, { alpha: 0 }, { duration: 0.3 }));
    this.timers.after(1.75, () => toast.destroy());
  }

  /** A corner for practice: packing bags and the promo hour, outside the days. */
  private buildPractice(): void {
    const head = label(this.game, tr('practiceCorner'), 28, C.muted, '800');
    head.y = -64;
    const pack = button(this.game, { label: tr('practicePackBtn'), width: 290, height: 92, fontSize: 30, color: HEX.mustard, onTap: () => void this.goPractice('pack') });
    pack.x = -152;
    const hunt = button(this.game, { label: tr('practiceHuntBtn'), width: 290, height: 92, fontSize: 30, color: HEX.terracotta, onTap: () => void this.goPractice('hunt') });
    hunt.x = 152;
    this.practice.addChild(head, pack, hunt);
  }

  private async goPractice(what: 'pack' | 'hunt'): Promise<void> {
    if (what === 'pack') {
      const { PackScene } = await import('./pack.ts');
      void this.game.scenes.go(new PackScene());
    } else {
      const { TempoScene } = await import('./tempo.ts');
      void this.game.scenes.go(new TempoScene());
    }
  }

  private layoutList(): void {
    const view = this.game.view;
    const top = view.safe.top + 250;
    const room = view.height - view.safe.bottom - 330 - top;
    const k = Math.min(1, room / (UPGRADES.length * (CARD_H + 16)));
    this.list.children.forEach((c, i) => {
      fitScale(this.tweens, c as Container, k);
      c.position.set(view.width / 2, top + (i + 0.5) * (CARD_H + 16) * k);
    });
  }

  private async goBack(): Promise<void> {
    const { DayScene } = await import('./day.ts');
    void this.game.scenes.go(new DayScene());
  }

  override update(dt: number): void {
    tickButtons(this, dt);
    this.particles.update(dt);
  }

  override resize(view: View): void {
    this.backdrop.layout(view);
    const cx = view.width / 2;
    const top = view.safe.top;
    this.title.position.set(cx, top + 80);
    this.piggy.position.set(cx, top + 145);
    this.hint.position.set(cx, top + 205);
    this.layoutList();
    this.practice.position.set(cx, view.height - view.safe.bottom - 220);
    this.back.position.set(cx, view.height - view.safe.bottom - 80);
  }
}
