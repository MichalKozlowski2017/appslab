import { Container, Graphics, type Text } from 'pixi.js';
import { idleBreath, popIn, Scene, type View } from '@appslab/kit2d';
import { currentStreak, dailyTimeLeft, dayTotal, finalizeExpiredDaily, finalizeExpiredLists, ladderStage, listTimeLeft, playedToday } from '../sim/progress.ts';
import { gradeOf, toNextGrade } from '../sim/grade.ts';
import { settlePending, TOP_LEVEL, WINS_TO_PROMOTE } from '../sim/school.ts';
import { levelName } from '../school-names.ts';
import { dailyLadder } from '../sim/calendar.ts';
import { locale, tr } from '../sim/i18n.ts';
import { sfx } from '../sfx.ts';
import { persist, progress, today } from '../state.ts';
import { adsPreview, bannerHeight, placeholder } from '../ads.ts';
import { button, C, fitText, text, type UiButton as Button } from '../ui.ts';
import { artSprite, Paper } from '../art.ts';
import { sketchEllipse, sketchLine, sketchRect, sketchTile } from '../sketch.ts';

const CARD_W = 640;

/** Start screen: the letter of the day, ranked play, training, streak, stats and settings. */
export class MenuScene extends Scene {
  readonly id = 'menu';
  private readonly paper = new Paper();
  private title!: Container;
  private date!: Text;
  private streak!: Container;
  private card = new Container();
  private cardHeight = 0;
  private ranked!: Button;
  private rankedHint!: Text;
  private training!: Button;
  private list!: Button;
  private stats!: Button;
  private settings!: Button;
  private play: Button | null = null;




  private day = '';
  private nextText: Text | null = null;
  private clock = 0;
  private banner: Container | null = null;

  override enter(): void {
    const res = this.game.pixelRatio;
    const s = sfx(this.game.sound);
    const day = today();
    this.day = day;
    // A letter of the day interrupted by closing the app: over time it counts with its stamps.
    if (finalizeExpiredDaily(progress, day, Date.now())) persist();
    // A School duel left open by a killed app counts as lost.
    if (settlePending(progress.school)) persist();
    // So does a list card of the day ladder.
    if (finalizeExpiredLists(progress, Date.now(), gradeOf)) persist();
    const interrupted = progress.days[day] && !progress.days[day]!.done ? progress.days[day]! : null;
    this.addChild(this.paper);

    // The Flux logo (game title with a pencil) when present, otherwise the title in the game font.
    const logo = artSprite('logo', 520);
    if (logo) {
      logo.anchor.set(0.5, 0);
      this.title = logo;
    } else {
      // Written by hand, underlined twice with a blue pen.
      const t = text(tr('title'), 116, C.ink, res, { fontWeight: '700' });
      t.anchor.set(0.5, 0);
      const title = new Container();
      const lines = new Graphics();
      sketchLine(lines, -t.width / 2 + 10, t.height - 10, t.width / 2 - 4, t.height - 16, { seed: 5, color: C.accent, width: 7, amp: 3 });
      sketchLine(lines, -t.width / 2 + 40, t.height + 2, t.width / 2 - 50, t.height - 2, { seed: 9, color: C.accent, width: 4, amp: 3 });
      title.addChild(lines, t);
      this.title = title;
    }
    const [y, m, d] = day.split('-').map(Number) as [number, number, number];
    const dateLabel = new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(y, m - 1, d));
    this.date = text(dateLabel, 30, C.muted, res, { fontWeight: '600' });
    this.date.anchor.set(0.5, 0);
    fitText(this.date, 620);
    this.addChild(this.title, this.date);

    // Streak pill.
    const streakN = currentStreak(progress, day);
    this.streak = new Container();
    const doneToday = !!progress.days[day]?.done;
    const streakLabel =
      streakN === 0 ? tr(doneToday ? 'streakTomorrow' : 'streakNone') : streakN === 1 ? tr('streakOne') : tr('streakDays', { n: streakN });
    // The streak circled with an orange pen, no plate under the text.
    const streakText = text(streakLabel, 34, streakN > 0 ? 0xe8742c : C.ink, res, { fontWeight: '700' });
    streakText.anchor.set(0.5);
    // The longest label ("tomorrow a stamp starts the streak") must stay inside the oval and the screen.
    fitText(streakText, 560);
    const rx = streakText.width / 2 + 34;
    const flame = streakN > 0 ? artSprite('sticker-streak', 84) : null;
    if (flame) flame.position.set(-rx - 10, -4);
    this.streak.addChild(sketchEllipse(new Graphics(), 0, 2, rx, 38, { seed: 21, color: 0xe8742c, width: 4, amp: 3 }), streakText);
    if (flame) this.streak.addChild(flame);
    this.addChild(this.streak);

    // Letter of the day card.
    const played = playedToday(progress, day) && !interrupted;
    const result = progress.days[day];
    // A list card waiting: the day total and the button need a taller card.
    const cardH = played && ladderStage(result).kind === 'list' ? 410 : 360;
    this.cardHeight = cardH;
    // A frame drawn in pen straight on the paper.
    const plate = sketchRect(new Graphics(), -CARD_W / 2, 0, CARD_W, cardH, { seed: 31, r: 30, width: 4, amp: 3.5 });
    const cardTitle = text(tr('daily'), 38, C.muted, res, { fontWeight: '700' });
    cardTitle.anchor.set(0.5, 0);
    cardTitle.position.set(0, 16);
    const tile = new Container();
    const drum = artSprite('drum', 160);
    const tileText = text(played && result ? result.letter : '?', 104, drum ? 0xffffff : C.ink, res, { fontWeight: '700' });
    tileText.anchor.set(0.5, 0.5);
    tile.addChild(drum ?? sketchTile(new Graphics(), 140), tileText);
    if (!drum) tile.rotation = -0.04;
    tile.position.set(0, 150);
    this.card.addChild(plate, cardTitle, tile);
    const stage = ladderStage(result);
    if (played && result && stage.kind === 'list') {
      // Day ladder: the next list card (or the one the app was closed on) right on the card.
      const ladder = dailyLadder(day);
      const card = result.lists?.[stage.index];
      const label = stage.resume && card
        ? tr('dailyResumeList', { n: stage.index + 2, s: Math.ceil(listTimeLeft(card, Date.now())) })
        : tr(stage.index === 0 ? 'dailyCard2' : 'listCard3', { cat: tr(`cat_${ladder.lists[stage.index]}`), letter: ladder.letter });
      const total = dayTotal(result);
      const next = result.par ? toNextGrade(total, result.par) : null;
      const line = next ? `${tr('dayTotal', { v: total })} · ${tr('toNext', { grade: tr(`gradeTo_${next.grade}`), v: next.points })}` : tr('dayTotal', { v: total });
      const score = text(line, 28, C.muted, res, { fontWeight: '700' });
      score.anchor.set(0.5, 0);
      score.position.set(0, 230);
      fitText(score, CARD_W - 60);
      const index = stage.index;
      const play = button(label, res, () => void this.goList(index), { width: 520, height: 96, fontSize: 32 });
      this.play = play;
      play.position.set(0, 330);
      this.card.addChild(score, play);
      idleBreath(this.tweens, play, 0.03, 1.4);
    } else if (played && result) {
      const graded = stage.kind === 'done' && result.grade;
      const line = graded
        ? tr('gradeDay', { letter: result.letter, grade: result.grade!, name: tr(`gradeName_${result.grade}`) })
        : tr('dailyDone', { v: result.score, max: result.max });
      const score = text(line, 38, C.ink, res, { fontWeight: '800' });
      score.anchor.set(0.5, 0);
      score.position.set(0, 230);
      fitText(score, CARD_W - 60);
      const next = text(graded ? `${tr('dayTotal', { v: dayTotal(result) })} · ${untilMidnight()}` : untilMidnight(), 26, C.muted, res, { fontWeight: '600' });
      next.anchor.set(0.5, 0);
      next.position.set(0, 294);
      fitText(next, CARD_W - 60);
      this.nextText = graded ? null : next;
      this.card.addChild(score, next);
    } else {
      const label = interrupted ? tr('dailyResume', { s: Math.ceil(dailyTimeLeft(interrupted, Date.now())) }) : tr('dailyPlay');
      const play = button(label, res, () => void this.go('daily'), { width: 460, height: 104, fontSize: interrupted ? 34 : 44 });
      this.play = play;
      play.position.set(0, 286);
      this.card.addChild(play);
      idleBreath(this.tweens, play, 0.03, 1.4);
    }
    this.addChild(this.card);

    // Ranked play: random letter, 60 s, the record of the week goes to the leaderboard.
    // The School: duels with the ghost of your class (owner, 2026-12-01).
    const school = progress.school;
    this.ranked = button(tr('school', { level: levelName(school.level) }), res, () => void this.go('ranked'), { color: '#24324a', width: 560, height: 104 });
    const hint = school.level >= TOP_LEVEL
      ? tr('schoolTop', { streak: school.streak })
      : school.streak > 1
      ? tr('schoolHintStreak', { wins: school.wins, need: WINS_TO_PROMOTE, streak: school.streak })
      : tr('schoolHint', { wins: school.wins, need: WINS_TO_PROMOTE });
    this.rankedHint = text(hint, 26, school.streak > 1 ? 0xe8742c : C.muted, res, { fontWeight: '700' });
    this.rankedHint.anchor.set(0.5, 0);
    fitText(this.rankedHint, 620);
    const small = { width: 158, height: 92, color: '#e4e8ef', textColor: '#24324a', fontSize: 22 };
    this.training = button(tr('training'), res, () => void this.go('training'), small);
    // Prototype of the list sheet (analysis 2026-12-01).
    this.list = button(tr('listMenu'), res, () => void this.go('list'), small);
    this.stats = button(tr('stats'), res, () => void this.go('stats'), small);
    this.settings = button(tr('settings'), res, () => void this.go('settings'), small);
    this.addChild(this.ranked, this.rankedHint, this.training, this.list, this.stats, this.settings);

    if (adsPreview()) {
      this.banner = placeholder(720, bannerHeight(), tr('adBanner'), res);
      this.addChild(this.banner);
    }

    popIn(this.tweens, this.card, 0.45, 0.05);
    popIn(this.tweens, this.streak, 0.35, 0.2);
    s.key(0.8);
    this.game.markReady();
  }

  private async goList(index: 0 | 1): Promise<void> {
    // The button belongs to the day this menu was built for (code-22): past midnight it is gone, rebuild instead.
    const stage = ladderStage(progress.days[this.day]);
    if (today() !== this.day || stage.kind !== 'list' || stage.index !== index) {
      await this.game.scenes.go(new MenuScene(), { fade: 0.2, color: 0xfffdf7 });
      return;
    }
    const { ListScene } = await import('./list.ts');
    await this.game.scenes.go(new ListScene({ daily: { day: this.day, index } }), { fade: 0.2, color: 0xfffdf7 });
  }

  private async go(where: 'daily' | 'ranked' | 'training' | 'list' | 'stats' | 'settings'): Promise<void> {
    const fade = { fade: 0.2, color: 0xfffdf7 };
    if (where === 'daily') {
      const d = progress.days[today()];
      if (d?.done) return;
      const { RoundScene } = await import('./round.ts');
      await this.game.scenes.go(new RoundScene({ kind: 'daily', day: today() }), fade);
    } else if (where === 'ranked') {
      // The School plays the open sheet (owner, 2026-12-01).
      const { SchoolRoundScene } = await import('./school-round.ts');
      await this.game.scenes.go(new SchoolRoundScene(), fade);
    } else if (where === 'training') {
      const { RoundScene } = await import('./round.ts');
      await this.game.scenes.go(new RoundScene({ kind: 'training' }), fade);
    } else if (where === 'list') {
      const { ListScene } = await import('./list.ts');
      await this.game.scenes.go(new ListScene(), fade);
    } else if (where === 'stats') {
      const { StatsScene } = await import('./stats.ts');
      await this.game.scenes.go(new StatsScene(), fade);
    } else {
      const { SettingsScene } = await import('./settings.ts');
      await this.game.scenes.go(new SettingsScene(), fade);
    }
  }

  /** iOS keeps the app in memory overnight: a new day rebuilds the menu, the countdown ticks every few seconds. */
  override update(dt: number): void {
    this.clock += dt;
    if (this.clock < 5) return;
    this.clock = 0;
    if (today() !== this.day) {
      void this.game.scenes.go(new MenuScene(), { fade: 0.2, color: 0xfffdf7 });
      return;
    }
    if (this.nextText) this.nextText.text = untilMidnight();
  }

  override resize(view: View): void {
    const w = view.width;
    this.paper.layout(w, view.height);
    const top = view.safe.top;
    const bottom = view.height - view.safe.bottom - bannerHeight();
    this.banner?.position.set(0, bottom);
    // Spread the blocks over the available height (phones are 1200..1560 units tall).
    const free = bottom - top;
    const gap = Math.max(0, (free - 1080) / 6);
    let y = top + 24 + gap;
    this.title.position.set(w / 2, y);
    y += Math.max(110, this.title.height + 6);
    this.date.position.set(w / 2, y);
    y += 70 + gap;
    this.streak.position.set(w / 2, y);
    y += 50 + gap;
    this.card.position.set(w / 2, y);
    y += this.cardHeight + 70 + gap;
    this.ranked.position.set(w / 2, y);
    this.rankedHint.position.set(w / 2, y + 60);
    y += 160 + gap;
    const step = 170;
    this.training.position.set(w / 2 - step * 1.5, y);
    this.list.position.set(w / 2 - step * 0.5, y);
    this.stats.position.set(w / 2 + step * 0.5, y);
    this.settings.position.set(w / 2 + step * 1.5, y);
  }
}

/** "Next letter in X h Y min" until local midnight. */
function untilMidnight(): string {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const mins = Math.max(0, Math.ceil((midnight.getTime() - now.getTime()) / 60000));
  return tr('dailyNext', { h: Math.floor(mins / 60), m: mins % 60 });
}
