import { Graphics, type Text } from 'pixi.js';
import { Scene, type View } from '@appslab/kit2d';
import { tr } from '../sim/i18n.ts';
import { freshProgress } from '../sim/progress.ts';
import { applySettings, persist, progress, setProgress } from '../state.ts';
import { button, C, text, type UiButton as Button } from '../ui.ts';
import { Paper } from '../art.ts';
import { backButton } from './stats.ts';

type Switch = 'sound' | 'haptics' | 'keyHaptics' | 'reportWords';
const SWITCHES: [Switch, string][] = [
  ['sound', 'setSound'],
  ['haptics', 'setHaptics'],
  ['keyHaptics', 'setKeyHaptics'],
  ['reportWords', 'setReportWords'],
];

/** Sound, vibration, key vibration and resetting the progress (two taps). */
export class SettingsScene extends Scene {
  readonly id = 'settings';
  private readonly paper = new Paper();
  private back!: Button;
  private title!: Text;
  private toggles: Button[] = [];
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
    this.addChild(this.back, this.title);
    this.toggles = SWITCHES.map(([key, label]) => {
      const b = button(this.switchLabel(key, label), res, () => {
        progress.settings[key] = !progress.settings[key];
        applySettings(this.game.sound);
        persist();
        b.setLabel(this.switchLabel(key, label));
      }, { width: 560, height: 104, color: '#ffffff', textColor: '#24324a', fontSize: 38 });
      return b;
    });
    this.reset = button(tr('reset'), res, () => this.onReset(), { width: 560, height: 96, color: '#e2473b', fontSize: 34 });
    this.note = text(tr('reportWordsNote'), 24, C.muted, res, { fontWeight: '600', wordWrap: true, wordWrapWidth: 540, align: 'center' });
    this.note.anchor.set(0.5, 0);
    this.addChild(...this.toggles, this.note, this.reset);
    this.game.markReady();
  }

  private switchLabel(key: Switch, label: string): string {
    return `${tr(label)}: ${progress.settings[key] ? tr('on') : tr('off')}`;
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

  private allButtons(): Button[] {
    return [this.back, ...this.toggles, this.reset].filter((b) => !!b);
  }

  /** kit2d buttons animate their press only when the scene ticks them. */
  private tickButtons(dt: number): void {
    for (const b of this.allButtons()) if (!b.destroyed) b.tick(dt);
  }

  override update(dt: number): void {
    this.tickButtons(dt);
  }

  override resize(view: View): void {
    this.paper.layout(view.width, view.height);
    const top = view.safe.top + 20;
    this.back.position.set(130, top + 48);
    this.title.position.set(view.width / 2, top + 120);
    let y = top + 300;
    for (const t of this.toggles) {
      t.position.set(view.width / 2, y);
      y += 130;
    }
    this.note.position.set(view.width / 2, y - 60);
    y += this.note.height;
    this.reset.position.set(view.width / 2, Math.max(y + 80, view.height - view.safe.bottom - 120));
  }
}
