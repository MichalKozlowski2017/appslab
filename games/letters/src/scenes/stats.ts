import { Container, Graphics, type Text } from 'pixi.js';
import { Scene, type View } from '@appslab/kit2d';
import { CATEGORIES } from '../sim/dictionary.ts';
import { locale, tr, trCount } from '../sim/i18n.ts';
import { averageDaily, currentStreak, weeklyBest, ghostTestSummary } from '../sim/progress.ts';
import { weekKey } from '../sim/calendar.ts';
import { progress, today } from '../state.ts';
import { button, C, fitText, text, type UiButton as Button } from '../ui.ts';
import { Paper } from '../art.ts';

/** Personal statistics: streaks, records, the word collection and the last days. */
export class StatsScene extends Scene {
  readonly id = 'stats';
  private readonly paper = new Paper();
  private back!: Button;
  private title!: Text;
  private readonly body = new Container();
  /** Last days: hidden from the bottom when they do not fit the screen. */
  private recentLines: Text[] = [];

  override enter(): void {
    const res = this.game.pixelRatio;
    this.addChild(this.paper);
    this.back = backButton(res, () => this.toMenu());
    this.title = text(tr('stats'), 64, C.ink, res, { fontWeight: '800' });
    this.title.anchor.set(0.5, 0);
    this.addChild(this.back, this.title, this.body);

    const rows: [string, string][] = [
      [tr('statsStreak'), String(currentStreak(progress, today()))],
      [tr('statsBestStreak'), String(progress.streak.best)],
      [tr('statsWeekly'), String(weeklyBest(progress, weekKey(new Date())))],
      [tr('statsBest'), String(progress.bestScore)],
      [tr('statsAverage'), String(averageDaily(progress))],
      [tr('statsDays'), String(Object.keys(progress.days).length)],
      [tr('statsRounds'), String(progress.rounds)],
    ];
    let y = 0;
    // Ghost test (2026-12-01), on top while it runs: rounds and sessions per day in each variant.
    const test = ghostTestSummary(progress);
    const head = text(tr('ghostTest'), 36, C.ink, res, { fontWeight: '800' });
    head.position.set(0, y);
    this.body.addChild(head);
    y += 56;
    for (const v of ['a', 'b', 'c'] as const) {
      const t = test[v];
      const avg = (n: number) => (t.days ? (n / t.days).toFixed(1).replace('.', ',') : '0');
      const wins = v === 'a' ? '' : tr('ghostTestWins', { n: t.wins });
      const name = text(`${tr(`ghostVariant_${v}`)} (${trCount('ghostDays', t.days)})`, 28, t.days ? C.ink : C.muted, res, { fontWeight: '800' });
      name.position.set(0, y);
      const nums = text(tr('ghostTestRow', { per: avg(t.rounds), opens: avg(t.opens), wins }), 26, C.muted, res, { fontWeight: '700' });
      nums.position.set(0, y + 36);
      fitText(nums, 620);
      this.body.addChild(name, nums);
      y += 80;
    }
    y += 24;
    for (const [label, value] of rows) {
      const l = text(label, 32, C.muted, res, { fontWeight: '700' });
      const v = text(value, 44, C.ink, res, { fontWeight: '800' });
      v.anchor.set(1, 0);
      l.position.set(0, y + 8);
      v.position.set(620, y);
      this.body.addChild(l, v, new Graphics().moveTo(0, y + 66).lineTo(620, y + 66).stroke({ color: C.grid, width: 2 }));
      y += 82;
    }
    y += 24;
    const coll = text(tr('statsCollection'), 36, C.ink, res, { fontWeight: '800' });
    coll.position.set(0, y);
    this.body.addChild(coll);
    y += 60;
    for (const c of CATEGORIES) {
      const words = progress.words[c] ?? [];
      const l = text(tr(`cat_${c}`), 30, C.muted, res, { fontWeight: '700' });
      const v = text(trCount('statsWords', words.length), 30, C.ink, res, { fontWeight: '800' });
      v.anchor.set(1, 0);
      l.position.set(0, y);
      v.position.set(620, y);
      this.body.addChild(l, v);
      y += 50;
    }
    y += 30;
    y += 30;
    const recent = Object.entries(progress.days)
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .slice(0, 5);
    if (recent.length) {
      const head = text(tr('statsRecent'), 36, C.ink, res, { fontWeight: '800' });
      head.position.set(0, y);
      this.body.addChild(head);
      y += 60;
      const fmt = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long' });
      for (const [day, r] of recent) {
        const [yy, mm, dd] = day.split('-').map(Number) as [number, number, number];
        const line = text(`${fmt.format(new Date(yy, mm - 1, dd))}  ·  ${r.letter}  ·  ${r.score} / ${r.max}`, 30, C.ink, res, { fontWeight: '600' });
        this.recentLines.push(line);
        line.position.set(0, y);
        this.body.addChild(line);
        y += 46;
      }
    }
    this.game.markReady();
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
    this.body.position.set((view.width - 620) / 2, top + 230);
    const limit = view.height - view.safe.bottom - 20 - this.body.y;
    for (const line of this.recentLines) line.visible = line.y + line.height <= limit;
  }
}

/** Small "‹ Menu" button for the top-left corner (88+ units tall). */
export function backButton(res: number, onTap: () => void): Button {
  return button(tr('back'), res, onTap, { width: 200, height: 88, color: '#e4e8ef', textColor: '#24324a', fontSize: 32 });
}
