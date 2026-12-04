import { Container, Graphics, type Text } from 'pixi.js';
import { Scene, type View } from '@appslab/kit2d';
import { ALL_CATEGORIES, isSpecial } from '../sim/dictionary.ts';
import { tr } from '../sim/i18n.ts';
import { averageDaily, currentStreak, weeklyBest } from '../sim/progress.ts';
import { levelName } from '../school-names.ts';
import { weekKey } from '../sim/calendar.ts';
import { progress, today } from '../state.ts';
import { button, C, fitText, text, type UiButton as Button } from '../ui.ts';
import { Paper } from '../art.ts';
import { bannerHeight } from '../ads.ts';
import { sketchFill, sketchLine, sketchRect } from '../sketch.ts';

const CARD_W = 640;

/** Personal statistics on cards: the School, the letter of the day, the word collection; rounds in the footer. */
export class StatsScene extends Scene {
  readonly id = 'stats';
  /** The bottom ad banner may show here (src/ads.ts). */
  readonly bannerAllowed = true;
  private readonly paper = new Paper();
  private back!: Button;
  /** The grade book of the letters of the day. */
  private journal!: Button;
  private title!: Text;
  private readonly body = new Container();

  override enter(): void {
    const res = this.game.pixelRatio;
    this.addChild(this.paper);
    this.back = backButton(res, () => this.toMenu());
    this.journal = button(tr('journalOpen'), res, () => void this.toJournal(), { width: 220, height: 88, color: '#e8742c', fontSize: 32 });
    this.title = text(tr('stats'), 64, C.ink, res, { fontWeight: '800' });
    this.title.anchor.set(0.5, 0);
    this.addChild(this.back, this.journal, this.title, this.body);

    const card = (title: string, rows: [string, string][], seed: number): Container => {
      const c = new Container();
      const head = text(title, 34, C.ink, res, { fontWeight: '800' });
      head.position.set(28, 18);
      // The section title swiped with the highlighter.
      const swipe = sketchFill(new Graphics(), 20, 26, head.width + 20, 30, { seed, color: 0xffd84a, alpha: 0.55, r: 8, dx: 0, dy: 0, amp: 2 });
      c.addChild(swipe, head);
      let y = 76;
      rows.forEach(([label, value], i) => {
        const l = text(label, 28, C.muted, res, { fontWeight: '700' });
        l.anchor.set(0, 0.5);
        l.position.set(28, y + 26);
        fitText(l, CARD_W - 200);
        const v = text(value, 36, C.ink, res, { fontWeight: '800' });
        v.anchor.set(1, 0.5);
        v.position.set(CARD_W - 28, y + 24);
        fitText(v, 170);
        if (i > 0) c.addChild(sketchLine(new Graphics(), 22, y - 2, CARD_W - 22, y - 2, { seed: seed + i, color: C.faint, width: 2, amp: 1.2 }));
        c.addChild(l, v);
        y += 58;
      });
      c.addChildAt(sketchRect(new Graphics(), 0, 0, CARD_W, y + 14, { seed: seed + 50, r: 22, width: 3, alpha: 0.8, amp: 2.5 }), 0);
      return c;
    };
    const school = progress.school;
    const sections = [
      card(tr('statsSchoolHead'), [
        [tr('statsLevel'), levelName(school.level)],
        [tr('statsDuels'), `${school.won} / ${school.duels}`],
        [tr('statsBestStreak2'), String(school.bestStreak)],
        [tr('statsWeekly'), String(weeklyBest(progress, weekKey(new Date())))],
      ], 170),
      card(tr('statsDailyHead'), [
        [tr('statsStreak'), String(currentStreak(progress, today()))],
        [tr('statsBestStreak'), String(progress.streak.best)],
        [tr('statsAverage'), String(averageDaily(progress))],
        [tr('statsDays'), String(Object.keys(progress.days).length)],
      ], 180),
    ];
    // The word collection: a grid of every category (special ones with a star), the count large.
    const coll = new Container();
    const collHead = text(tr('statsCollection'), 34, C.ink, res, { fontWeight: '800' });
    collHead.position.set(28, 18);
    coll.addChild(sketchFill(new Graphics(), 20, 26, collHead.width + 20, 30, { seed: 190, color: 0xffd84a, alpha: 0.55, r: 8, dx: 0, dy: 0, amp: 2 }), collHead);
    ALL_CATEGORIES.forEach((c, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = 28 + col * ((CARD_W - 56) / 3);
      const y = 80 + row * 96;
      const n = text(String((progress.words[c] ?? []).length), 44, C.ink, res, { fontWeight: '800' });
      n.position.set(x, y);
      const l = text(isSpecial(c) ? `★ ${tr(`cat_${c}`)}` : tr(`cat_${c}`), 22, C.muted, res, { fontWeight: '700' });
      l.position.set(x, y + 52);
      fitText(l, (CARD_W - 56) / 3 - 12);
      coll.addChild(n, l);
    });
    const collRows = Math.ceil(ALL_CATEGORIES.length / 3);
    coll.addChildAt(sketchRect(new Graphics(), 0, 0, CARD_W, 80 + collRows * 96 + 10, { seed: 199, r: 22, width: 3, alpha: 0.8, amp: 2.5 }), 0);
    sections.push(coll);
    let y = 0;
    for (const s of sections) {
      s.y = y;
      this.body.addChild(s);
      y += s.height + 24;
    }
    const foot = text(tr('statsFooter', { rounds: progress.rounds, best: progress.bestScore }), 24, C.muted, res, { fontWeight: '600' });
    foot.anchor.set(0.5, 0);
    foot.position.set(CARD_W / 2, y);
    fitText(foot, CARD_W);
    this.body.addChild(foot);
    this.game.markReady();
  }

  private async toMenu(): Promise<void> {
    const { MenuScene } = await import('./menu.ts');
    await this.game.scenes.go(new MenuScene(), { fade: 0.2, color: 0xfffdf7 });
  }




  private async toJournal(): Promise<void> {
    const { JournalScene } = await import('./journal.ts');
    await this.game.scenes.go(new JournalScene(), { fade: 0.2, color: 0xfffdf7 });
  }

  override resize(view: View): void {
    this.paper.layout(view.width, view.height);
    const top = view.safe.top + 20;
    this.back.position.set(130, top + 48);
    this.journal.position.set(view.width - 140, top + 48);
    this.title.position.set(view.width / 2, top + 120);
    // The cards shrink a little on short screens instead of running off the bottom.
    const avail = view.height - view.safe.bottom - bannerHeight() - 24 - (top + 210);
    const scale = Math.max(0.5, Math.min(1, avail / Math.max(1, this.body.height / (this.body.scale.y || 1))));
    this.body.scale.set(scale);
    this.body.position.set((view.width - CARD_W * scale) / 2, top + 210);
  }
}

/** Small "‹ Menu" button for the top-left corner (88+ units tall). */
export function backButton(res: number, onTap: () => void): Button {
  const back = button(tr('back'), res, onTap, { width: 200, height: 88, color: '#e4e8ef', textColor: '#24324a', fontSize: 32 });
  back.on('back', onTap);
  return back;
}
