import { Container, Graphics, Rectangle, type Text } from 'pixi.js';
import { haptics } from '@appslab/core';
import { Scene, type View } from '@appslab/kit2d';
import { tr } from '../sim/i18n.ts';
import { freshProgress } from '../sim/progress.ts';
import { applySettings, persist, progress, setProgress } from '../state.ts';
import { sfx } from '../sfx.ts';
import { button, C, fitText, text, type UiButton as Button } from '../ui.ts';
import { Paper } from '../art.ts';
import { sketchEllipse, sketchEllipseFill, sketchFill, sketchLine, sketchRect } from '../sketch.ts';
import { backButton } from './stats.ts';

type Switch = 'sound' | 'haptics' | 'keyHaptics' | 'reportWords';
const SWITCHES: [Switch, string][] = [
  ['sound', 'setSound'],
  ['haptics', 'setHaptics'],
  ['keyHaptics', 'setKeyHaptics'],
  ['reportWords', 'setReportWords'],
];

const CARD_W = 640;
const ROW_H = 112;

interface Row {
  view: Container;
  knob: Graphics;
  track: Graphics;
  key: Switch;
}

/** Sound, vibration, key vibration, word reports (drawn switches on a card) and resetting the progress (two taps). */
export class SettingsScene extends Scene {
  readonly id = 'settings';
  private readonly paper = new Paper();
  private back!: Button;
  private title!: Text;
  private readonly card = new Container();
  private rows: Row[] = [];
  private reset!: Button;
  private armed = false;
  private note!: Text;
  private disarm: (() => void) | null = null;

  override enter(): void {
    const res = this.game.pixelRatio;
    this.addChild(this.paper);
    this.back = backButton(res, () => this.toMenu());
    this.title = text(tr('settings'), 64, C.ink, res, { fontWeight: '800' });
    this.title.anchor.set(0.5, 0);
    this.addChild(this.back, this.title, this.card);
    const frame = sketchRect(new Graphics(), 0, 0, CARD_W, ROW_H * SWITCHES.length, { seed: 140, r: 24, width: 3.5, amp: 2.5 });
    this.card.addChild(frame);
    this.rows = SWITCHES.map(([key, label], i) => {
      const view = new Container();
      view.y = i * ROW_H;
      const name = text(tr(label), 36, C.ink, res, { fontWeight: '700' });
      name.anchor.set(0, 0.5);
      name.position.set(32, ROW_H / 2);
      fitText(name, CARD_W - 220);
      const track = new Graphics();
      const knob = new Graphics();
      view.addChild(name, track, knob);
      if (i > 0) view.addChild(sketchLine(new Graphics(), 24, 0, CARD_W - 24, 0, { seed: 150 + i, color: C.faint, width: 2, amp: 1.5 }));
      view.eventMode = 'static';
      view.cursor = 'pointer';
      view.hitArea = new Rectangle(0, 0, CARD_W, ROW_H);
      view.on('pointertap', () => this.toggle(key));
      this.card.addChild(view);
      return { view, knob, track, key };
    });
    for (const r of this.rows) this.drawSwitch(r, false);
    this.note = text(tr('reportWordsNote'), 24, C.muted, res, { fontWeight: '600', wordWrap: true, wordWrapWidth: CARD_W - 40, align: 'center' });
    this.note.anchor.set(0.5, 0);
    this.reset = button(tr('reset'), res, () => this.onReset(), { width: 560, height: 96, color: '#e2473b', fontSize: 34 });
    this.addChild(this.note, this.reset);
    this.game.markReady();
  }

  /** A pen-drawn switch: a pill track (coloured in with the marker when on) and a round knob that slides. */
  private drawSwitch(row: Row, animate: boolean): void {
    const on = progress.settings[row.key];
    const x = CARD_W - 140;
    const y = ROW_H / 2 - 24;
    row.track.clear();
    if (on) sketchFill(row.track, x, y, 104, 48, { seed: 160, color: C.accent, r: 24, dx: 2, dy: 2, amp: 1.5 });
    sketchRect(row.track, x, y, 104, 48, { seed: 161, r: 24, width: 3, amp: 1.5, double: false });
    row.knob.clear();
    sketchEllipseFill(row.knob, 0, 0, 18, 18, { seed: 162, color: 0xffffff });
    sketchEllipse(row.knob, 0, 0, 18, 18, { seed: 163, width: 3, amp: 1, double: false });
    const kx = x + (on ? 104 - 26 : 26);
    row.knob.y = ROW_H / 2;
    if (!animate) row.knob.x = kx;
    else {
      this.tweens.killOf(row.knob);
      this.tweens.to(row.knob, { x: kx }, { duration: 0.18, ease: 'backOut' });
    }
  }

  private toggle(key: Switch): void {
    progress.settings[key] = !progress.settings[key];
    applySettings(this.game.sound);
    persist();
    const row = this.rows.find((r) => r.key === key)!;
    this.drawSwitch(row, true);
    sfx(this.game.sound).key(progress.settings[key] ? 1.2 : 0.8);
    haptics.tap();
  }

  private onReset(): void {
    if (!this.armed) {
      this.armed = true;
      this.reset.setLabel(tr('resetConfirm'));
      this.disarm = this.timers.after(3, () => {
        this.armed = false;
        this.reset.setLabel(tr('reset'));
      });
      return;
    }
    this.disarm?.();
    // Settings survive a progress reset.
    const settings = { ...progress.settings };
    setProgress({ ...freshProgress(), settings, tutorialDone: true });
    persist();
    this.armed = false;
    this.reset.setLabel(tr('resetDone'));
  }

  private async toMenu(): Promise<void> {
    const { MenuScene } = await import('./menu.ts');
    await this.game.scenes.go(new MenuScene(), { fade: 0.2, color: 0xfffdf7 });
  }

  override resize(view: View): void {
    this.paper.layout(view.width, view.height);
    const top = view.safe.top + 20;
    this.back.position.set(130, top + 48);
    this.title.position.set(view.width / 2, top + 120);
    this.card.position.set((view.width - CARD_W) / 2, top + 240);
    const below = this.card.y + ROW_H * this.rows.length;
    this.note.position.set(view.width / 2, below + 24);
    // Under the card, away from the switches but not stranded at the bottom of a tall screen.
    this.reset.position.set(view.width / 2, below + this.note.height + 150);
  }
}
