import { Container, Graphics, Rectangle, type Text } from 'pixi.js';
import { haptics } from '@appslab/core';
import { popIn, Scene, squash, type View } from '@appslab/kit2d';
import { tr } from '../sim/i18n.ts';
import { journalMonths, letterRecords, type MonthSheet, monthSheet } from '../sim/journal.ts';
import { progress, today } from '../state.ts';
import { sfx } from '../sfx.ts';
import { button, C, fitText, text, type UiButton as Button } from '../ui.ts';
import { Paper } from '../art.ts';
import { sketchEllipse, sketchFill, sketchRect } from '../sketch.ts';
import { CERT_H, CERT_W, certificateCard, formatAverage, gradeColor, monthLabel, shareCertificate } from '../certificate.ts';
import { backButton } from './stats.ts';
import { bannerHeight } from '../ads.ts';
import { funnel, track } from '../stats.ts';

const CELL = 90;
const CELL_H = 100;

/** The grade book: a month of letters of the day with their grades, paged by month, and the month certificate. */
export class JournalScene extends Scene {
  readonly id = 'journal';
  /** The bottom ad banner may show here (src/ads.ts). */
  readonly bannerAllowed = true;
  private readonly paper = new Paper();
  private back!: Button;
  private title!: Text;
  /** Everything under the title, scaled down as one block on a short view (iPad: 720 x 960 or 720 x 540). */
  private readonly content = new Container();
  private readonly header = new Container();
  private monthText!: Text;
  private prev!: Container;
  private next!: Container;
  private readonly grid = new Container();
  private readonly summary = new Container();
  private certBtn!: Button;
  /** The alphabet card: the best grade of every letter of the day. */
  private alphaBtn!: Button;
  private empty!: Text;
  private months: { year: number; month: number }[] = [];
  private index = 0;
  private sheet!: MonthSheet;
  private overlay: Container | null = null;
  private overlayKind: 'certificate' | 'alphabet' = 'certificate';
  private view: View | null = null;
  /** The day this screen was built for (a new day rebuilds it: code-22). */
  private day = '';
  private clock = 0;

  override enter(): void {
    const res = this.game.pixelRatio;
    this.addChild(this.paper);
    this.back = backButton(res, () => void this.toMenu());
    this.title = text(tr('journalTitle'), 64, C.ink, res, { fontWeight: '800' });
    this.title.anchor.set(0.5, 0);
    this.monthText = text('', 40, C.ink, res, { fontWeight: '800' });
    this.monthText.anchor.set(0.5);
    this.prev = this.arrow('‹', -1);
    this.next = this.arrow('›', 1);
    this.header.addChild(this.monthText, this.prev, this.next);
    this.certBtn = button(tr('certOpen'), res, () => this.openCertificate(), { width: 330, height: 96, fontSize: 30, color: '#e8742c' });
    this.alphaBtn = button(tr('alphaOpen'), res, () => this.openAlphabet(), { width: 260, height: 96, fontSize: 30, color: '#24324a' });
    this.empty = text(tr('journalEmpty'), 26, C.muted, res, { fontWeight: '600', wordWrap: true, wordWrapWidth: 600, align: 'center' });
    this.empty.anchor.set(0.5, 0);
    this.content.addChild(this.header, this.grid, this.summary, this.certBtn, this.alphaBtn, this.empty);
    this.addChild(this.back, this.title, this.content);
    this.day = today();
    this.months = journalMonths(progress, this.day);
    this.index = this.months.length - 1;
    this.show();
    this.game.markReady();
  }

  /** A pen-drawn round arrow to page months (88 units to tap). */
  private arrow(glyph: string, step: number): Container {
    const res = this.game.pixelRatio;
    const c = new Container();
    c.addChild(sketchEllipse(new Graphics(), 0, 0, 34, 34, { seed: step > 0 ? 410 : 411, width: 3, amp: 1.5 }));
    const t = text(glyph, 54, C.ink, res, { fontWeight: '800' });
    t.anchor.set(0.5, 0.56);
    c.addChild(t);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new Rectangle(-44, -44, 88, 88);
    c.on('pointertap', () => {
      const i = this.index + step;
      if (i < 0 || i >= this.months.length) {
        haptics.tap();
        void squash(this.tweens, c, 0.15);
        return;
      }
      this.index = i;
      sfx(this.game.sound).key(step > 0 ? 1.1 : 0.9);
      haptics.tap();
      this.show();
      void popIn(this.tweens, this.content, 0.25);
    });
    return c;
  }

  private show(): void {
    const res = this.game.pixelRatio;
    const { year, month } = this.months[this.index]!;
    this.sheet = monthSheet(progress, year, month, this.day);
    this.monthText.text = monthLabel(year, month);
    fitText(this.monthText, 440);
    this.prev.alpha = this.index > 0 ? 1 : 0.25;
    this.next.alpha = this.index < this.months.length - 1 ? 1 : 0.25;

    this.grid.removeChildren().forEach((c) => c.destroy({ children: true }));
    const weekdays = tr('journalWeekdays').split(',');
    weekdays.forEach((w, i) => {
      const t = text(w, 22, i >= 5 ? 0xe8742c : C.muted, res, { fontWeight: '700' });
      t.anchor.set(0.5, 0);
      t.position.set(i * CELL + CELL / 2, 0);
      this.grid.addChild(t);
    });
    const firstRow = 40;
    let row = 0;
    for (const d of this.sheet.days) {
      if (d.date > 1 && d.weekday === 0) row++;
      const cell = new Container();
      cell.position.set(d.weekday * CELL, firstRow + row * CELL_H);
      const frame = new Graphics();
      if (d.grade !== null) sketchFill(frame, 4, 4, CELL - 8, CELL_H - 8, { seed: 420 + d.date, color: d.grade >= 6 ? 0xffe9a8 : 0xfff8e6, r: 10, dx: 0, dy: 0, amp: 1.5 });
      sketchRect(frame, 4, 4, CELL - 8, CELL_H - 8, { seed: 450 + d.date, r: 10, width: d.today ? 4 : 2, amp: 1.2, color: d.today ? C.accent : C.faint, double: false });
      const date = text(String(d.date), 20, d.future ? C.faint : C.muted, res, { fontWeight: '700' });
      date.position.set(12, 8);
      cell.addChild(frame, date);
      if (d.grade !== null) {
        const g = text(String(d.grade), 50, gradeColor(d.grade), res, { fontWeight: '800' });
        g.anchor.set(0.5);
        g.position.set(CELL / 2 + 6, CELL_H / 2 + 6);
        cell.addChild(g);
      }
      if (d.letter) {
        // The letter of that day: small in the corner under a grade, in the middle of a day without one.
        const graded = d.grade !== null;
        const l = text(d.letter, graded ? 20 : 34, graded ? C.muted : C.faint, res, { fontWeight: '800' });
        l.anchor.set(1, 1);
        l.position.set(graded ? CELL - 12 : CELL / 2 + 12, graded ? CELL_H - 8 : CELL_H / 2 + 22);
        cell.addChild(l);
      }
      this.grid.addChild(cell);
    }

    this.summary.removeChildren().forEach((c) => c.destroy({ children: true }));
    const s = this.sheet;
    const lines = [
      tr('journalAverage', { v: s.average === null ? '–' : formatAverage(s.average) }),
      tr('journalLine', { graded: s.graded, sixes: s.sixes, run: s.bestRun }),
    ];
    lines.forEach((line, i) => {
      const t = text(line, i === 0 ? 40 : 28, i === 0 && s.average !== null ? gradeColor(Math.round(s.average)) : C.ink, res, { fontWeight: i === 0 ? '800' : '700' });
      t.anchor.set(0.5, 0);
      t.position.set(0, i === 0 ? 0 : 58);
      fitText(t, 620);
      this.summary.addChild(t);
    });
    this.certBtn.visible = s.graded > 0;
    this.alphaBtn.visible = letterRecords(progress, this.day).some((r) => r.best !== null);
    this.empty.visible = s.graded === 0;
    if (this.view) this.resize(this.view);
  }

  private openCertificate(): void {
    if (this.overlay) return;
    funnel('certificate');
    this.overlayKind = 'certificate';
    const res = this.game.pixelRatio;
    const view = this.view!;
    sfx(this.game.sound).key(1.2);
    const layer = new Container();
    const dim = new Graphics().rect(0, 0, view.width, view.height).fill({ color: C.ink, alpha: 0.55 });
    dim.eventMode = 'static';
    dim.hitArea = new Rectangle(0, 0, view.width, view.height);
    dim.on('pointertap', () => {
      sfx(this.game.sound).ui();
      close();
    });
    const asOf = this.day;
    const card = certificateCard(this.sheet, res, asOf);
    // Fit the certificate and its two buttons on any screen.
    const room = view.height - view.safe.top - view.safe.bottom - bannerHeight() - 170;
    const k = Math.min(0.9, room / CERT_H, (view.width - 40) / CERT_W);
    card.scale.set(k);
    card.position.set((view.width - CERT_W * k) / 2, view.safe.top + 20);
    const share = button(tr('certShare'), res, () => {
      sfx(this.game.sound).share();
      track('share', { w: 'cert' });
      void shareCertificate(this.game, this.sheet, asOf).catch(() => undefined);
    }, { width: 330, height: 96, fontSize: 34, color: '#e8742c' });
    const shut = button(tr('close'), res, () => close(), { width: 260, height: 96, fontSize: 34, color: '#24324a' });
    const by = card.y + CERT_H * k + 70;
    share.position.set(view.width / 2 - 150, by);
    shut.position.set(view.width / 2 + 170, by);
    layer.addChild(dim, card, share, shut);
    this.addChild(layer);
    this.overlay = layer;
    // The journal's own buttons stand where the card's buttons go: under the dim they showed through and mixed.
    this.content.visible = false;
    this.back.visible = false;
    void popIn(this.tweens, card, 0.35);
    haptics.tap();
    const close = () => {
      if (this.overlay !== layer) return;
      this.overlay = null;
      this.content.visible = true;
      this.back.visible = true;
      haptics.tap();
      this.tweens.to(layer, { alpha: 0 }, { duration: 0.15 });
      this.timers.after(0.16, () => layer.destroy({ children: true }));
    };
    layer.on('back', close);
  }

  /** The alphabet card: the 16 letters of the day, each with its best grade, how often it came and when. */
  private openAlphabet(): void {
    if (this.overlay) return;
    funnel('alphabet');
    this.overlayKind = 'alphabet';
    const res = this.game.pixelRatio;
    const view = this.view!;
    sfx(this.game.sound).key(1.2);
    const layer = new Container();
    const dim = new Graphics().rect(0, 0, view.width, view.height).fill({ color: C.ink, alpha: 0.55 });
    dim.eventMode = 'static';
    dim.hitArea = new Rectangle(0, 0, view.width, view.height);
    const card = new Container();
    const W = 640;
    const cell = 150;
    const records = letterRecords(progress, this.day);
    const title = text(tr('alphaTitle'), 52, C.ink, res, { fontWeight: '800' });
    title.anchor.set(0.5, 0);
    title.position.set(W / 2, 30);
    const sub = text(tr('alphaSub', { n: records.filter((r) => r.best !== null).length, of: records.length }), 26, C.muted, res, { fontWeight: '700' });
    sub.anchor.set(0.5, 0);
    sub.position.set(W / 2, 98);
    fitText(sub, W - 60);
    const rows = Math.ceil(records.length / 4);
    const H = 160 + rows * cell + 40;
    const plate = new Graphics();
    sketchFill(plate, 0, 0, W, H, { seed: 470, color: C.paper, r: 30, dx: 0, dy: 0, amp: 2 });
    sketchRect(plate, 0, 0, W, H, { seed: 471, r: 30, width: 4, amp: 3 });
    card.addChild(plate, title, sub);
    records.forEach((r, i) => {
      const c = new Container();
      c.position.set(20 + (i % 4) * cell, 150 + Math.floor(i / 4) * cell);
      const box = new Graphics();
      if (r.best !== null) sketchFill(box, 6, 6, cell - 12, cell - 12, { seed: 480 + i, color: r.best >= 6 ? 0xffe9a8 : 0xfff8e6, r: 14, dx: 0, dy: 0, amp: 1.5 });
      sketchRect(box, 6, 6, cell - 12, cell - 12, { seed: 500 + i, r: 14, width: 2.5, amp: 1.2, color: r.best !== null ? C.ink : C.faint, double: false });
      const letter = text(r.letter, 54, r.best !== null ? C.ink : C.faint, res, { fontWeight: '800' });
      letter.anchor.set(0.5);
      letter.position.set(cell / 2 - 18, cell / 2 - 6);
      c.addChild(box, letter);
      if (r.best !== null) {
        const g = text(String(r.best), 44, gradeColor(r.best), res, { fontWeight: '800' });
        g.anchor.set(0.5);
        g.position.set(cell - 38, cell / 2 - 10);
        const times = text(tr('alphaTimes', { n: r.times }), 22, C.muted, res, { fontWeight: '700' });
        times.anchor.set(0.5, 0);
        times.position.set(cell / 2, cell - 44);
        c.addChild(g, times);
      }
      card.addChild(c);
    });
    const room = view.height - view.safe.top - view.safe.bottom - bannerHeight() - 170;
    const k = Math.min(1, room / H, (view.width - 40) / W);
    card.scale.set(k);
    card.position.set((view.width - W * k) / 2, view.safe.top + 20);
    const shut = button(tr('close'), res, () => close(), { width: 300, height: 96, fontSize: 34, color: '#24324a' });
    shut.position.set(view.width / 2, card.y + H * k + 70);
    layer.addChild(dim, card, shut);
    this.addChild(layer);
    this.overlay = layer;
    // The journal's own buttons stand where the card's buttons go: under the dim they showed through and mixed.
    this.content.visible = false;
    this.back.visible = false;
    void popIn(this.tweens, card, 0.35);
    haptics.tap();
    const close = () => {
      if (this.overlay !== layer) return;
      this.overlay = null;
      this.content.visible = true;
      this.back.visible = true;
      haptics.tap();
      this.tweens.to(layer, { alpha: 0 }, { duration: 0.15 });
      this.timers.after(0.16, () => layer.destroy({ children: true }));
    };
    layer.on('back', close);
    dim.on('pointertap', () => {
      sfx(this.game.sound).ui();
      close();
    });
  }

  private async toMenu(): Promise<void> {
    const { MenuScene } = await import('./menu.ts');
    await this.game.scenes.go(new MenuScene(), { fade: 0.2, color: 0xfffdf7 });
  }

  override update(dt: number): void {
    this.clock += dt;
    if (this.clock < 5) return;
    this.clock = 0;
    if (today() !== this.day) void this.game.scenes.go(new JournalScene(), { fade: 0.2, color: 0xfffdf7 });
  }

  override resize(view: View): void {
    this.view = view;
    this.paper.layout(view.width, view.height);
    const top = view.safe.top + 20;
    this.back.position.set(130, top + 48);
    this.title.position.set(view.width / 2, top + 110);
    // The block in its own units: month header, the grid, the summary and the certificate button under it.
    this.header.position.set(0, 0);
    this.prev.position.set(-270, 0);
    this.next.position.set(270, 0);
    this.monthText.position.set(0, 0);
    this.grid.position.set(-(7 * CELL) / 2 + 12, 60);
    const gridBottom = this.grid.y + 40 + this.gridRows() * CELL_H;
    this.summary.position.set(0, gridBottom + 28);
    // The certificate needs a graded month; the alphabet card is there from the first grade of any month.
    const both = this.certBtn.visible;
    this.certBtn.position.set(-150, gridBottom + 210);
    // A month without grades shows the hint where the buttons stand: the alphabet button goes under it.
    const alphaY = this.empty.visible ? gridBottom + 140 + this.empty.height + 70 : gridBottom + 210;
    this.alphaBtn.position.set(both ? 170 : 0, alphaY);
    this.empty.position.set(0, gridBottom + 140);
    const needed = Math.max(gridBottom + 270, this.alphaBtn.visible ? alphaY + 60 : 0);
    const startY = top + 230;
    const room = view.height - view.safe.bottom - bannerHeight() - 10 - startY;
    const k = Math.min(1, room / needed);
    this.content.scale.set(k);
    this.content.position.set(view.width / 2, startY);
    // An open certificate is laid out for the old view: build it again for this one.
    if (this.overlay) {
      this.overlay.destroy({ children: true });
      this.overlay = null;
      if (this.overlayKind === 'alphabet') this.openAlphabet();
      else this.openCertificate();
    }
  }

  /** Week rows of the shown month. */
  private gridRows(): number {
    const first = this.sheet.days[0]!.weekday;
    return Math.ceil((first + this.sheet.days.length) / 7);
  }
}
