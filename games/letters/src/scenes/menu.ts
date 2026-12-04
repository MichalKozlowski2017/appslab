import { Container, Graphics, Rectangle, type Sprite, type Text } from 'pixi.js';
import { gameServices, haptics, platformName } from '@appslab/core';
import { idleBreath, popIn, Scene, squash, type View } from '@appslab/kit2d';
import { currentStreak, dailyTimeLeft, dayTotal, finalizeExpiredDaily, finalizeExpiredLists, ladderStage, listTimeLeft, playedToday } from '../sim/progress.ts';
import { gradeOf, toNextGrade } from '../sim/grade.ts';
import { letterBestBefore } from '../sim/journal.ts';
import { settlePending, TOP_LEVEL, WINS_TO_PROMOTE } from '../sim/school.ts';
import { levelName } from '../school-names.ts';
import { dailyLadder } from '../sim/calendar.ts';
import { locale, tr } from '../sim/i18n.ts';
import { sfx } from '../sfx.ts';
import { persist, progress, today } from '../state.ts';
import { adsFree, adsPreview, bannerHeight, buyNoAds, noAdsPrice, noAdsPriceNow, placeholder } from '../ads.ts';
import { button, C, fitText, text, type UiButton as Button } from '../ui.ts';
import { artSprite, Paper, type SketchArt } from '../art.ts';
import { type IntroCard, type IntroId, showIntro } from '../intro.ts';
import { showTasksCard, tasksLine } from '../tasks-ui.ts';
import { sketchEllipse, sketchFill, sketchLine, sketchRect, sketchTile } from '../sketch.ts';
import { funnel, track, trackSettledDaily, trackSettledDuel, trackSettledList } from '../stats.ts';

const CARD_W = 640;
/** The red pen teachers grade tests with. */
const TEACHER_RED = 0xd7302a;
/** Gaps the free height is spread over: above the title, then between the date, streak, card, School and tiles. */
const MENU_GAPS = 5;
/** Room kept under the tiles when nothing (the doodle) stands there. */
const MENU_FOOT = 24;
/** Row of the "no ads" line over the banner: a full touch target (88). */
const NO_ADS_LINK_H = 88;
/** Room between that touch target and the banner, so a thumb on the line does not land on the ad. */
const NO_ADS_LINK_GAP = 20;

/** Side of a menu tile (training, list, stats, settings). */
const TILE = 146;
/** The School button and the leaderboard tile right of it, as one row. */
const SCHOOL_W = 488;
const BOARD = 104;
const SCHOOL_GAP = 20;

/** Start screen: the letter of the day, ranked play, training, streak, stats and settings. */
export class MenuScene extends Scene {
  readonly id = 'menu';
  /** The bottom ad banner may show here (src/ads.ts). */
  readonly bannerAllowed = true;
  private readonly paper = new Paper();
  private title!: Container;
  private date!: Text;
  private streak!: Container;
  private card = new Container();
  private cardHeight = 0;
  private ranked!: Button;
  private rankedHint!: Text;
  /** Opens the weekly leaderboard (Game Center / Play Games); it used to be only on the summary of a duel. */
  private board!: Container;
  private boardNote = false;
  /** "Zadania dnia 1/3 ›": opens the card with today's three tasks. */
  private tasks!: Container;
  /** Closes the tasks card when it is open (a rotation closes it: it was laid out for the old view). */
  private closeTasks: (() => void) | null = null;
  /** Training, list, stats, settings: tiles with a pen-drawn icon over the label. */
  private tiles: Container[] = [];
  /** The desk doodle under the tiles, when the screen has room for it. */
  private hero: Sprite | null = null;
  private play: Button | null = null;
  private day = '';
  private nextText: Text | null = null;
  private clock = 0;
  private banner: Container | null = null;
  /** "Remove ads · price" right over the banner, shown while a banner is (owner, 2026-12-02). */
  private noAdsLink: Container | null = null;
  private buying = false;
  private offerCounted = false;
  /** A first-time card on screen (it takes every tap until it is closed). */
  private introCard: IntroCard | null = null;
  /** The card the player just closed: its own go() goes on without it. */
  private introPassed: IntroId | null = null;

  override enter(): void {
    const res = this.game.pixelRatio;
    const s = sfx(this.game.sound);
    const day = today();
    this.day = day;
    // A letter of the day interrupted by closing the app: over time it counts with its stamps.
    if (finalizeExpiredDaily(progress, day, Date.now())) {
      trackSettledDaily(day, progress.days[day]!);
      persist();
    }
    // A School duel left open by a killed app counts as lost.
    const level = progress.school.level;
    if (settlePending(progress.school)) {
      trackSettledDuel(level);
      persist();
    }
    // So does a list card of the day ladder.
    const open = Object.entries(progress.days).flatMap(([date, d]) => (d.lists ?? []).flatMap((card, i) => (card.done ? [] : [{ date, i, card }])));
    if (finalizeExpiredLists(progress, Date.now(), gradeOf)) {
      for (const o of open) {
        const card = progress.days[o.date]?.lists?.[o.i];
        if (card?.done) trackSettledList(o.date, o.i, card, o.i === 1 ? progress.days[o.date]?.grade : undefined);
      }
      persist();
    }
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
    tile.position.set(0, 140);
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
      // A graded day: the grade sits right of the tile in a teacher's red pen; the line under it is the day total.
      const line = graded ? tr('dayTotal', { v: dayTotal(result) }) : tr('dailyDone', { v: result.score, max: result.max });
      const score = text(graded ? `${line} ›` : line, 38, C.ink, res, { fontWeight: '800' });
      score.anchor.set(0.5, 0);
      score.position.set(0, 230);
      fitText(score, CARD_W - 60);
      if (graded) {
        // The grade of the day opens the grade book with the whole month.
        score.eventMode = 'static';
        score.cursor = 'pointer';
        score.hitArea = new Rectangle(-score.width / score.scale.x / 2, -20, score.width / score.scale.x, 88);
        score.on('pointertap', () => {
          sfx(this.game.sound).ui();
          haptics.tap();
          void squash(this.tweens, score, 0.2);
          void this.go('journal');
        });
      }
      // The alphabet record: the grade against the best one this letter ever got (a new record, or the record to beat next time).
      const before = graded ? letterBestBefore(progress, result.letter, day) : null;
      const record = !graded
        ? ''
        : before === null || result.grade! > before
          ? tr('letterRecordNew', { letter: result.letter })
          : tr('letterRecordOld', { letter: result.letter, grade: before });
      const next = text(graded ? record : untilMidnight(), 26, graded && (before === null || result.grade! > before) ? 0xe8742c : C.muted, res, { fontWeight: '600' });
      next.anchor.set(0.5, 0);
      next.position.set(0, 294);
      fitText(next, CARD_W - 60);
      this.nextText = graded ? null : next;
      this.card.addChild(score, next);
      if (graded) {
        const mark = this.gradeMark(result.grade!, res);
        mark.position.set(200, 132);
        mark.eventMode = 'static';
        mark.cursor = 'pointer';
        mark.hitArea = new Rectangle(-60, -66, 160, 132);
        mark.on('pointertap', () => {
          sfx(this.game.sound).ui();
          haptics.tap();
          void squash(this.tweens, mark, 0.2);
          void this.go('journal');
        });
        this.card.addChild(mark);
        popIn(this.tweens, mark, 0.35, 0.4);
      }
    } else {
      const label = interrupted ? tr('dailyResume', { s: Math.ceil(dailyTimeLeft(interrupted, Date.now())) }) : tr('dailyPlay');
      const play = button(label, res, () => void this.go('daily'), { width: 460, height: 104, fontSize: interrupted ? 34 : 44 });
      this.play = play;
      play.position.set(0, 294);
      this.card.addChild(play);
      idleBreath(this.tweens, play, 0.03, 1.4);
    }
    this.addChild(this.card);

    // Ranked play: random letter, 60 s, the record of the week goes to the leaderboard.
    // The School: duels with the ghost of your class (owner, 2026-12-01).
    const school = progress.school;
    this.ranked = button(tr('school', { level: levelName(school.level) }), res, () => void this.go('ranked'), { color: '#24324a', width: SCHOOL_W, height: 104 });
    const hint = school.level >= TOP_LEVEL
      ? tr('schoolTop', { streak: school.streak })
      : school.streak > 1
      ? tr('schoolHintStreak', { wins: school.wins, need: WINS_TO_PROMOTE, streak: school.streak })
      : tr('schoolHint', { wins: school.wins, need: WINS_TO_PROMOTE });
    this.rankedHint = text(hint, 26, school.streak > 1 ? 0xe8742c : C.ink, res, { fontWeight: '700' });
    if (school.streak <= 1) this.rankedHint.alpha = 0.7;
    // The school bag on the School button, left of the label.
    const bag = artSprite('icon-school', 62);
    if (bag) this.ranked.setIcon(bag, 62);
    this.rankedHint.anchor.set(0.5, 0);
    fitText(this.rankedHint, 620);
    this.board = this.tile(tr('leaderboardMenu'), 'promotion-rosette', 4, () => void this.showBoard(), BOARD);
    this.tiles = [
      this.tile(tr('training'), 'icon-training', 0, () => void this.go('training')),
      this.tile(tr('listMenu'), 'icon-list', 1, () => void this.go('list')),
      this.tile(tr('stats'), 'icon-stats', 2, () => void this.go('stats')),
      this.tile(tr('settings'), 'icon-settings', 3, () => void this.go('settings')),
    ];
    this.hero = artSprite('menu-hero', 720);
    if (this.hero) {
      this.hero.anchor.set(0.5, 1);
      this.hero.alpha = 0.95;
      this.addChildAt(this.hero, 1);
    }
    this.tasks = this.tasksButton();
    this.addChild(this.ranked, this.board, this.rankedHint, this.tasks, ...this.tiles);

    if (adsPreview()) {
      this.banner = placeholder(720, bannerHeight(), tr('adBanner'), res);
      this.addChild(this.banner);
    }
    if (!adsFree()) {
      this.noAdsLink = this.noAdsButton();
      this.addChild(this.noAdsLink);
    }

    popIn(this.tweens, this.card, 0.45, 0.05);
    popIn(this.tweens, this.streak, 0.35, 0.2);
    s.key(0.8);
    this.game.markReady();
  }

  /** The tasks of the day line: ticked count over a yellow marker; a tap opens the card. */
  private tasksButton(): Container {
    const res = this.game.pixelRatio;
    const c = new Container();
    const t = text(tasksLine(), 28, C.ink, res, { fontWeight: '800' });
    t.anchor.set(0.5);
    fitText(t, 560);
    const mark = sketchFill(new Graphics(), -t.width / 2 - 14, 0, t.width + 28, t.height * 0.5, { seed: 660, color: 0xffd84a, alpha: 0.7, r: 8, dx: 0, dy: 0, amp: 2 });
    c.addChild(mark, t);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new Rectangle(-300, -44, 600, 88);
    c.on('pointertap', () => {
      sfx(this.game.sound).ui();
      haptics.tap();
      void squash(this.tweens, c, 0.15);
      funnel('tasks');
      this.closeTasks = showTasksCard(this, this.underCards());
    });
    return c;
  }

  /** The line over the banner: the price in orange pen, a tap buys (the store's sheet confirms it). */
  private noAdsButton(): Container {
    const res = this.game.pixelRatio;
    const c = new Container();
    const t = text(tr('noAdsBuyPrice', { price: noAdsPriceNow() }), 28, 0xc85f1c, res, { fontWeight: '800' });
    t.anchor.set(0.5);
    const line = new Graphics();
    const underline = () => {
      line.clear();
      sketchLine(line, -t.width / 2, t.height / 2 + 2, t.width / 2, t.height / 2 + 2, { seed: 680, color: 0xe8742c, width: 3, amp: 1.5 });
    };
    underline();
    c.addChild(line, t);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new Rectangle(-260, -NO_ADS_LINK_H / 2, 520, NO_ADS_LINK_H);
    void noAdsPrice().then((price) => {
      if (!price || t.destroyed) return;
      t.text = tr('noAdsBuyPrice', { price });
      underline();
    });
    c.on('pointertap', () => {
      if (this.buying) return;
      sfx(this.game.sound).ui();
      haptics.tap();
      void squash(this.tweens, c, 0.15);
      this.buying = true;
      void buyNoAds('menu').then((r) => {
        this.buying = false;
        if (r !== 'bought' || this.destroyed) return;
        sfx(this.game.sound).key(1.4);
        haptics.success();
        this.noAdsLink?.destroy({ children: true });
        this.noAdsLink = null;
        this.resize(this.game.view);
      });
    });
    return c;
  }

  /** Menu elements a card over the menu hides while it is open: they showed through the dim around its edges. */
  private underCards(): Container[] {
    return [this.title, this.date, this.streak, this.card, this.ranked, this.board, this.rankedHint, this.tasks, ...this.tiles, ...(this.noAdsLink ? [this.noAdsLink] : [])];
  }

  /** A square tile: a pen frame, the Flux doodle icon and the label under it; squashes under the finger. */
  private tile(label: string, icon: SketchArt, i: number, onTap: () => void, w = TILE): Container {
    const res = this.game.pixelRatio;
    const c = new Container();
    c.addChild(sketchRect(new Graphics(), -w / 2, -w / 2, w, w, { seed: 70 + i * 3, r: 24, width: 3.5, amp: 2.2 }));
    const sprite = artSprite(icon, w * 0.52);
    if (sprite) {
      sprite.y = -w * 0.137;
      c.addChild(sprite);
    }
    const t = text(label, 21, C.ink, res, { fontWeight: '700' });
    t.anchor.set(0.5);
    t.y = sprite ? w * 0.3 : 0;
    fitText(t, w - 28);
    c.addChild(t);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    c.hitArea = new Rectangle(-w / 2, -w / 2, w, w);
    const release = () => {
      this.tweens.killOf(c.scale);
      this.tweens.to(c.scale, { x: 1, y: 1 }, { duration: 0.18, ease: 'backOut' });
    };
    c.on('pointerdown', () => {
      this.tweens.killOf(c.scale);
      c.scale.set(0.92);
      haptics.tap();
    });
    c.on('pointerup', release);
    c.on('pointerupoutside', release);
    c.on('pointertap', () => {
      sfx(this.game.sound).key(1.1);
      onTap();
    });
    return c;
  }

  /** The system leaderboard; a player who is not signed in gets a note in the line under the School button instead. */
  private async showBoard(): Promise<void> {
    if (this.boardNote) return;
    this.boardNote = true;
    const hint = this.rankedHint;
    const before = hint.text;
    const say = (value: string) => {
      hint.text = value;
      fitText(hint, 620);
    };
    if (!gameServices.available) say(tr('leaderboardWait'));
    const ok = (await gameServices.connect()) && (await gameServices.show('weekly'));
    track('social', { w: 'leaderboard', ok });
    if (this.destroyed) return;
    if (ok) {
      say(before);
      this.boardNote = false;
      return;
    }
    say(tr(platformName() === 'android' ? 'leaderboardOffAndroid' : 'leaderboardOffIos'));
    this.timers.after(4, () => {
      say(before);
      this.boardNote = false;
    });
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

  private async go(where: 'daily' | 'ranked' | 'training' | 'list' | 'stats' | 'journal' | 'settings'): Promise<void> {
    // The rules of a mode on a card before its first round (owner-28: scoring the player cannot see is unfair).
    // Not before a letter of the day already started: its clock runs while the card is read.
    const intro = ({ daily: 'daily', ranked: 'school', list: 'list', training: 'training' } as const)[where as 'daily' | 'ranked' | 'list' | 'training'];
    if (this.introCard) return;
    if (intro && intro !== this.introPassed && !(where === 'daily' && progress.days[today()])) {
      this.introCard = showIntro(
        this,
        intro,
        () => {
          funnel('intro', { id: intro });
          this.introCard = null;
          this.introPassed = intro;
          void this.go(where);
        },
        this.underCards(),
        () => {
          this.introCard = null;
          this.resize(this.game.view);
        },
      );
      if (this.introCard) return;
    }
    funnel('menu', { to: where });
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
    } else if (where === 'journal') {
      const { JournalScene } = await import('./journal.ts');
      await this.game.scenes.go(new JournalScene(), fade);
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

  /** The grade of the day as a teacher marks a test: a big red digit, circled by hand, and the school abbreviation. */
  private gradeMark(grade: number, res: number): Container {
    const mark = new Container();
    const digit = text(String(grade), 84, TEACHER_RED, res, { fontWeight: '500' });
    digit.anchor.set(0.5);
    const ring = sketchEllipse(new Graphics(), 2, 4, 46, 52, { seed: 50 + grade, color: TEACHER_RED, width: 3.5, amp: 2.5 });
    const abbr = text(tr(`gradeAbbr_${grade}`), 26, TEACHER_RED, res, { fontWeight: '600' });
    abbr.anchor.set(0, 0.5);
    abbr.position.set(46, 38);
    abbr.rotation = -0.06;
    mark.addChild(ring, digit, abbr);
    mark.rotation = -0.12;
    return mark;
  }

  override resize(view: View): void {
    const w = view.width;
    this.paper.layout(w, view.height);
    this.introCard?.layout(view);
    this.closeTasks?.();
    this.closeTasks = null;
    const top = view.safe.top;
    // What the blocks take without gaps, from the top margin down to the bottom of the tiles (the letter card's height
    // changes with the day's state, so it is measured, not assumed).
    const titleH = Math.max(110, this.title.height + 6);
    const need = 24 + titleH + 70 + 50 + this.cardHeight + 70 + 180 + TILE + MENU_FOOT;
    let bottom = view.height - view.safe.bottom - bannerHeight();
    this.banner?.position.set(0, bottom);
    // The "no ads" line takes a row over the banner, only while a banner shows and the menu still fits above it.
    if (this.noAdsLink) {
      const row = NO_ADS_LINK_H + NO_ADS_LINK_GAP;
      const show = bannerHeight() > 0 && !adsFree() && bottom - row - top >= need;
      // Not over an open rules card: the line would show through its dim.
      this.noAdsLink.visible = show && !this.introCard;
      if (show) {
        // Counted once per menu, when the player can actually see it.
        if (!this.offerCounted) funnel('offer', { at: 'menu' });
        this.offerCounted = true;
        this.noAdsLink.position.set(w / 2, bottom - NO_ADS_LINK_GAP - NO_ADS_LINK_H / 2);
        bottom -= row;
      }
    }
    // Spread the blocks over the available height (phones are 1200..1560 units tall); a tall screen first gives
    // room to the desk doodle under the tiles, then spreads what is left. All the room goes into the gaps between
    // the blocks, none piles up under the tiles (owner, 2026-12-02: a big empty strip over the banner).
    const free = bottom - top;
    // The blocks keep a small gap first; the doodle only takes what is left over (up to 420), the rest spreads.
    const minGap = 24;
    const extra = free - need - MENU_GAPS * minGap;
    const showHero = !!this.hero && extra >= 150;
    const heroH = showHero ? Math.min(420, extra) : 0;
    const gap = showHero ? minGap + (extra - heroH) / MENU_GAPS : Math.max(0, (free - need) / MENU_GAPS);
    let y = top + 24 + gap;
    this.title.position.set(w / 2, y);
    y += titleH;
    this.date.position.set(w / 2, y);
    y += 70 + gap;
    this.streak.position.set(w / 2, y);
    y += 50 + gap;
    this.card.position.set(w / 2, y);
    y += this.cardHeight + 70 + gap;
    const row = SCHOOL_W + SCHOOL_GAP + BOARD;
    this.ranked.position.set((w - row + SCHOOL_W) / 2, y);
    this.board.position.set((w + row - BOARD) / 2, y);
    this.rankedHint.position.set(w / 2, y + 60);
    this.tasks.position.set(w / 2, y + 128);
    y += 180 + gap + TILE / 2;
    // Four tiles between the red margin and the right edge, evenly spaced.
    const left = 48;
    const step = (w - left - 24 - TILE) / 3;
    this.tiles.forEach((t, i) => t.position.set(left + TILE / 2 + i * step, y));
    if (this.hero) {
      // Right under the tiles, as large as the room down to the bottom allows (it is drawn along its bottom edge).
      const heroTop = y + TILE / 2 + 18;
      // Within the red margin: at most (width - 72) wide, the drawing is twice as wide as tall.
      const h = Math.min(heroH, bottom - heroTop - 8, (w - 72) / 2);
      this.hero.visible = showHero && h >= 150;
      this.hero.anchor.set(0.5, 0);
      this.hero.scale.set(h / (this.hero.texture.height || 1));
      this.hero.position.set(w / 2 + 12, heroTop);
    }
  }
}

/** "Next letter in X h Y min" until local midnight. */
function untilMidnight(): string {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const mins = Math.max(0, Math.ceil((midnight.getTime() - now.getTime()) / 60000));
  return tr('dailyNext', { h: Math.floor(mins / 60), m: mins % 60 });
}
