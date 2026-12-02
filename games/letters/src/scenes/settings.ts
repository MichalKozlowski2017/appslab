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
import type { InfoPage } from './credits.ts';
import { ads, isNative } from '@appslab/core';
import { adsFree, bannerHeight, buyNoAds, noAdsPrice, noAdsPriceNow, restoreNoAds } from '../ads.ts';
import { funnel, setStatsOn, track } from '../stats.ts';

type Switch = 'sound' | 'haptics' | 'keyHaptics' | 'reportWords' | 'stats';
const SWITCHES: [Switch, string][] = [
  ['sound', 'setSound'],
  ['haptics', 'setHaptics'],
  ['keyHaptics', 'setKeyHaptics'],
  ['reportWords', 'setReportWords'],
  ['stats', 'setStats'],
];

const CARD_W = 640;
const ROW_H = 112;

interface Row {
  view: Container;
  knob: Graphics;
  track: Graphics;
  key: Switch;
}

/** Sound, vibration, key vibration, word reports (drawn switches on a card), resetting the progress (two taps), licences. */
export class SettingsScene extends Scene {
  readonly id = 'settings';
  /** The bottom ad banner may show here (src/ads.ts). */
  readonly bannerAllowed = true;
  private readonly paper = new Paper();
  private back!: Button;
  private title!: Text;
  private readonly card = new Container();
  /** Switches, the purchase and the reset as one block, scaled down to the room above the ad banner. */
  private readonly body = new Container();
  private rows: Row[] = [];
  private reset!: Button;
  /** Licences and sources (src/scenes/credits.ts): the notices the dictionary data asks the app to carry. */
  private credits!: Button;
  /** The privacy policy in short (Apple and Google want it inside the app, not only in the store). */
  private privacy!: Button;
  private armed = false;
  private note!: Text;
  private disarm: (() => void) | null = null;
  /** No ads: the purchase, restoring it, the ad privacy form (UMP requires a way to change the consent). */
  private readonly shop = new Container();
  private buyBtn: Button | null = null;
  private shopNote!: Text;
  private busy = false;

  override enter(): void {
    const res = this.game.pixelRatio;
    this.addChild(this.paper);
    this.back = backButton(res, () => this.toMenu());
    this.title = text(tr('settings'), 64, C.ink, res, { fontWeight: '800' });
    this.title.anchor.set(0.5, 0);
    this.addChild(this.back, this.title, this.body);
    this.body.addChild(this.card);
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
    this.credits = button(tr('creditsOpen'), res, () => void this.toInfo('credits'), { width: 300, height: 88, color: '#e4e8ef', textColor: '#24324a', fontSize: 28 });
    this.privacy = button(tr('privacyOpen'), res, () => void this.toInfo('privacy'), { width: 240, height: 88, color: '#e4e8ef', textColor: '#24324a', fontSize: 28 });
    this.body.addChild(this.note, this.reset, this.shop, this.credits, this.privacy);
    this.buildShop();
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
    // Switching statistics off sends nothing more, not even this change.
    if (key === 'stats' && !progress.settings.stats) setStatsOn(false);
    else track('setting', { k: key, on: progress.settings[key] });
    applySettings(this.game.sound);
    persist();
    const row = this.rows.find((r) => r.key === key)!;
    this.drawSwitch(row, true);
    sfx(this.game.sound).key(progress.settings[key] ? 1.2 : 0.8);
    haptics.tap();
  }

  private buildShop(): void {
    const res = this.game.pixelRatio;
    this.shop.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.buyBtn = null;
    let y = 0;
    if (adsFree()) {
      this.shopNote = text(tr('noAdsThanks'), 28, C.ink, res, { fontWeight: '700', align: 'center', wordWrap: true, wordWrapWidth: CARD_W - 40 });
      this.shopNote.anchor.set(0.5, 0);
      this.shop.addChild(this.shopNote);
      return;
    }
    funnel('offer', { at: 'settings' });
    this.buyBtn = button(tr('noAdsBuyPrice', { price: noAdsPriceNow() }), res, () => void this.onBuy(), { width: 560, height: 96, color: '#e8742c', fontSize: 34 });
    this.buyBtn.y = 48;
    y = 110;
    this.shopNote = text(tr('noAdsNote'), 24, C.muted, res, { fontWeight: '600', align: 'center', wordWrap: true, wordWrapWidth: CARD_W - 40 });
    this.shopNote.anchor.set(0.5, 0);
    this.shopNote.y = y;
    const restore = button(tr('noAdsRestore'), res, () => void this.onRestore(), { width: 270, height: 88, color: '#e4e8ef', textColor: '#24324a', fontSize: 28 });
    const privacy = button(tr('adPrivacy'), res, () => void ads.privacyOptions(), { width: 270, height: 88, color: '#e4e8ef', textColor: '#24324a', fontSize: 28 });
    restore.position.set(-140, y + this.shopNote.height + 64);
    privacy.position.set(140, y + this.shopNote.height + 64);
    this.shop.addChild(this.buyBtn, this.shopNote, restore);
    if (isNative()) this.shop.addChild(privacy);
    else restore.x = 0;
    // The store's own price replaces the fixed one once it answers.
    void noAdsPrice().then((price) => {
      if (price && this.buyBtn && !this.buyBtn.destroyed) this.buyBtn.setLabel(tr('noAdsBuyPrice', { price }));
    });
  }

  private async onBuy(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const r = await buyNoAds('settings');
    this.busy = false;
    if (this.destroyed) return;
    if (r === 'bought') {
      sfx(this.game.sound).key(1.4);
      haptics.success();
      this.buildShop();
      if (this.view) this.resize(this.view);
    } else this.shopNote.text = tr(r === 'pending' ? 'noAdsPending' : 'noAdsFailed');
  }

  private async onRestore(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const ok = await restoreNoAds();
    this.busy = false;
    if (this.destroyed) return;
    if (ok) {
      this.buildShop();
      if (this.view) this.resize(this.view);
    } else this.shopNote.text = tr('noAdsNothing');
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
    // The first day stays: statistics count days since the install, not since the reset.
    setProgress({ ...freshProgress(), settings, tutorialDone: true, noAds: progress.noAds, intro: progress.intro, ...(progress.firstDay ? { firstDay: progress.firstDay } : {}) });
    persist();
    this.armed = false;
    this.reset.setLabel(tr('resetDone'));
  }

  private async toMenu(): Promise<void> {
    const { MenuScene } = await import('./menu.ts');
    await this.game.scenes.go(new MenuScene(), { fade: 0.2, color: 0xfffdf7 });
  }

  private async toInfo(page: InfoPage): Promise<void> {
    const { CreditsScene } = await import('./credits.ts');
    await this.game.scenes.go(new CreditsScene(page), { fade: 0.2, color: 0xfffdf7 });
  }

  private view: View | null = null;

  override resize(view: View): void {
    this.view = view;
    this.paper.layout(view.width, view.height);
    const top = view.safe.top + 20;
    this.back.position.set(130, top + 48);
    this.title.position.set(view.width / 2, top + 120);
    // The block in its own units (x = 0 is the middle), then scaled to fit between the title and the banner.
    this.card.position.set(-CARD_W / 2, 0);
    const below = ROW_H * this.rows.length;
    this.note.position.set(0, below + 24);
    this.shop.position.set(0, below + this.note.height + 60);
    // The reset at the very end, away from the switches and the purchase.
    this.reset.position.set(0, this.shop.y + this.shop.height + 110);
    this.credits.position.set(-140, this.reset.y + 116);
    this.privacy.position.set(170, this.reset.y + 116);
    const needed = this.credits.y + 50;
    const startY = top + 240;
    const room = view.height - view.safe.bottom - bannerHeight() - 16 - startY;
    const k = Math.min(1, room / needed);
    this.body.scale.set(k);
    this.body.position.set(view.width / 2, startY);
  }
}
