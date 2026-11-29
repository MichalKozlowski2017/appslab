import { Container, Graphics, Text } from 'pixi.js';
import { haptics } from '@funfactory/core';
import { popIn, pulse, Scene, type View } from '@funfactory/kit2d';
import { tr } from '../sim/i18n.ts';
import { START_TEMPOS, TEMPOS } from '../sim/hunt.ts';
import type { Trip } from '../sim/recipes.ts';
import { sfx } from '../sfx.ts';
import { persist, save } from '../state.ts';
import { button, C, card, emoji, HEX, label, tickButtons } from '../ui.ts';
import { Backdrop } from '../art.ts';

const ICONS = ['🐢', '🚶', '🏃'];
const COLORS = [C.sage, C.mustard, C.terracotta];

/** Before the promo hour: pick the starting pace and whether it may ramp up without asking. */
export class TempoScene extends Scene {
  readonly id = 'tempo';
  private backdrop!: Backdrop;
  private heading!: Text;
  private options: Container[] = [];
  private toggle!: Container;
  private toggleText!: Text;
  private toggleKnob!: Graphics;
  private toggleTrack!: Graphics;
  private bottom!: Container;
  private choice = save.lastTempo;
  private readonly trip: Trip | null;

  constructor(trip: Trip | null = null) {
    super();
    this.trip = trip;
  }

  override enter(): void {
    this.backdrop = new Backdrop('shop', 0.55);
    this.addChildAt(this.backdrop, 0);
    this.heading = label(this.game, tr('chooseTempo'), 56, C.ink, '800');
    this.addChild(this.heading);
    for (let i = 0; i < START_TEMPOS; i++) {
      const o = this.option(i);
      this.options.push(o);
      this.addChild(o);
    }
    this.toggle = this.makeToggle();
    this.addChild(this.toggle);

    this.bottom = new Container();
    const back = button(this.game, { label: this.trip ? tr('back') : tr('menu'), width: 220, color: HEX.muted, onTap: () => void this.menu() });
    back.x = -170;
    const start = button(this.game, { label: tr('start'), width: 300, color: HEX.terracotta, onTap: () => void this.start() });
    start.x = 120;
    this.bottom.addChild(back, start);
    this.addChild(this.bottom);
    this.refresh();
    this.options.forEach((o, i) => void popIn(this.tweens, o, 0.4, i * 0.07));
    this.game.markReady();
  }

  private option(i: number): Container {
    const c = new Container();
    const bg = card(600, 170, C.card, 32);
    c.addChild(bg);
    const ring = new Graphics();
    ring.label = 'ring';
    c.addChild(ring);
    const ic = emoji(this.game, ICONS[i]!, 72);
    ic.x = -220;
    const t = label(this.game, tr(`tempo_${TEMPOS[i]!.id}`), 44, C.ink, '800');
    t.anchor.set(0, 0.5);
    t.position.set(-150, -24);
    const h = label(this.game, tr(`tempoHint_${TEMPOS[i]!.id}`), 24, C.muted, '600');
    h.anchor.set(0, 0.5);
    h.position.set(-150, 28);
    c.addChild(ic, t, h);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.on('pointertap', () => {
      if (this.choice === i) return;
      this.choice = i;
      haptics.tap();
      sfx(this.game, 'rotate', 1 + i * 0.15);
      void pulse(this.tweens, c, 0.04);
      this.refresh();
    });
    return c;
  }

  private makeToggle(): Container {
    const c = new Container();
    c.addChild(card(600, 150, C.card, 32));
    const t = label(this.game, tr('autoRamp'), 36, C.ink, '800');
    t.anchor.set(0, 0.5);
    t.position.set(-260, -22);
    this.toggleText = label(this.game, '', 24, C.muted, '600');
    this.toggleText.anchor.set(0, 0.5);
    this.toggleText.position.set(-260, 26);
    this.toggleTrack = new Graphics();
    this.toggleKnob = new Graphics().circle(0, 0, 30).fill({ color: 0xffffff });
    this.toggleTrack.x = 210;
    this.toggleKnob.x = 190;
    c.addChild(t, this.toggleText, this.toggleTrack, this.toggleKnob);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.on('pointertap', () => {
      save.autoRamp = !save.autoRamp;
      haptics.tap();
      sfx(this.game, 'rotate', save.autoRamp ? 1.2 : 0.9);
      this.refresh();
    });
    return c;
  }

  private refresh(): void {
    this.options.forEach((o, i) => {
      const ring = o.getChildByLabel('ring') as Graphics;
      ring.clear();
      if (i === this.choice) ring.roundRect(-304, -89, 608, 178, 36).stroke({ color: COLORS[i]!, width: 8 });
      o.alpha = i === this.choice ? 1 : 0.75;
    });
    const on = save.autoRamp;
    this.toggleTrack.clear().roundRect(-56, -36, 112, 72, 36).fill({ color: on ? C.sage : C.line });
    this.tweens.killOf(this.toggleKnob);
    this.tweens.to(this.toggleKnob, { x: on ? 230 : 190 }, { duration: 0.18, ease: 'backOut' });
    this.toggleText.text = on ? tr('autoRampOn') : tr('autoRampOff');
  }

  private async menu(): Promise<void> {
    if (this.trip?.kind === 'self') {
      const { PantryScene } = await import('./pantry.ts');
      void this.game.scenes.go(new PantryScene(this.trip));
      return;
    }
    if (this.trip) {
      const { ListScene } = await import('./list.ts');
      void this.game.scenes.go(new ListScene(this.trip));
      return;
    }
    const { MenuScene } = await import('./menu.ts');
    void this.game.scenes.go(new MenuScene());
  }

  private async start(): Promise<void> {
    save.lastTempo = this.choice;
    persist();
    const { HuntScene } = await import('./hunt.ts');
    void this.game.scenes.go(new HuntScene(this.choice, save.autoRamp, this.trip));
  }

  override update(dt: number): void {
    tickButtons(this, dt);
  }

  override resize(view: View): void {
    this.backdrop.layout(view);
    const cx = view.width / 2;
    const top = view.safe.top;
    this.heading.position.set(cx, top + 110);
    this.options.forEach((o, i) => o.position.set(cx, top + 270 + i * 200));
    this.toggle.position.set(cx, top + 270 + START_TEMPOS * 200 + 10);
    this.bottom.position.set(cx, view.height - view.safe.bottom - 110);
  }
}
