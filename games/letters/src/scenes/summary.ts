import { Container, Graphics, type Text } from 'pixi.js';
import { haptics } from '@appslab/core';
import { Scene, type View } from '@appslab/kit2d';
import { params } from '../data.ts';
import { stampLevel } from '../sim/dictionary.ts';
import { tr } from '../sim/i18n.ts';
import type { Round } from '../sim/round.ts';
import type { RoundMode } from './round.ts';
import { sfx } from '../sfx.ts';
import { currentStreak } from '../sim/progress.ts';
import { shareResult } from '../share-card.ts';
import { progress, type SaveResult } from '../state.ts';
import { dailyLadder, weekKey } from '../sim/calendar.ts';
import { weeklyBest } from '../sim/progress.ts';
import { gameServices } from '@appslab/core';
import { adsPreview, bannerHeight, interstitialDue, placeholder, showInterstitial as showAd } from '../ads.ts';
import { button, C, fitText, text, type UiButton as Button } from '../ui.ts';
import { sketchLine, sketchRect, sketchStamp } from '../sketch.ts';
import { artSprite, Paper } from '../art.ts';
import type { GhostColumn } from '../sim/ghost.ts';
import { type DuelOutcome, TOP_LEVEL, WINS_TO_PROMOTE } from '../sim/school.ts';
import { levelName } from '../school-names.ts';
import { sketchStamp as stampShape } from '../sketch.ts';

/** The School duel that ended this round. */
export interface DuelResult {
  columns: GhostColumn[];
  score: number;
  /** Seconds when the round ended: ghost stamps after it did not count. */
  endAt: number;
  outcome: DuelOutcome;
  promoted: boolean;
}

interface Card {
  view: Container;
  height: number;
}

/** After the round: answers card by card with points and estimated rarity, then the next letter. */
export class SummaryScene extends Scene {
  readonly id = 'summary';
  private readonly round: Round;
  private readonly bg = new Paper();
  private title!: Text;
  private total!: Text;
  private note!: Text;
  private diag: Text | null = null;
  private cards: Card[] = [];
  private buttons: Button[] = [];
  private extraButtons: Button[] = [];




  private saved: Text | null = null;
  private readonly mode: RoundMode;

  private readonly newBest: boolean;
  private readonly newWeekly: boolean;
  private banner: Container | null = null;
  private cardScale = 1;

  /** Placeholder of a full-screen ad with a close button (only reachable with ?ads=preview). */
  private showInterstitial(done: () => void): void {
    const res = this.game.pixelRatio;
    const v = this.game.view;
    const layer = new Container();
    const ad = placeholder(v.width, v.height, tr('adFull'), res);
    const close = button(tr('adClose'), res, () => {
      layer.destroy({ children: true });
      done();
    }, { width: 280, height: 96, color: '#24324a', fontSize: 34 });
    close.position.set(v.width / 2, v.height - v.safe.bottom - 140);
    this.extraButtons.push(close);
    layer.addChild(ad, close);
    layer.eventMode = 'static';
    this.addChild(layer);
  }

  /** The round is already saved (RoundScene.onEnd); the summary only shows it. */
  /** Ghost test: the rival's round (variants B and C), shown next to yours. */
  private readonly ghost: DuelResult | undefined;

  constructor(round: Round, mode: RoundMode = { kind: 'training' }, saved: SaveResult = { newBest: false, newWeekly: false }, ghost?: DuelResult) {
    super();
    this.round = round;
    this.mode = mode;
    this.ghost = ghost;
    this.newBest = saved.newBest;
    this.newWeekly = saved.newWeekly;
  }

  override enter(): void {
    const res = this.game.pixelRatio;
    const s = sfx(this.game.sound);
    this.addChild(this.bg);
    const newBest = this.newBest;
    const daily = this.mode.kind === 'daily';
    const ranked = this.mode.kind === 'ranked';
    const duel = this.ghost;
    const school = progress.school;
    // The level the duel was played in (a promotion has already moved the save up).
    const playedLevel = duel?.promoted ? school.level - 1 : school.level;
    const titleKey = daily ? 'dailyTitle' : ranked ? 'rankedTitle' : 'summaryTitle';
    const titleText = duel ? tr('schoolTitle', { level: levelName(playedLevel), letter: this.round.letter }) : tr(titleKey, { letter: this.round.letter });
    this.title = text(titleText, daily || ranked ? 60 : 72, C.ink, res, { fontWeight: '800' });
    this.title.anchor.set(0.5, 0);
    // A duel leads with who won; other rounds with the score.
    const headline = duel
      ? tr(duel.outcome === 'win' ? 'duelWin' : duel.outcome === 'tie' ? 'duelTie' : 'duelLoss')
      : tr('scoreOf', { v: this.round.score, max: this.round.maxScore });
    const headColor = duel ? (duel.outcome === 'win' ? 0x2e9d57 : duel.outcome === 'tie' ? C.ink : C.danger) : C.accent;
    this.total = text(headline, 52, headColor, res, { fontWeight: '800' });
    this.total.anchor.set(0.5, 0);
    fitText(this.total, 640);
    const speed = this.round.speedPoints > 0 ? ` · ${tr('speedBonus', { v: this.round.speedPoints })}` : '';
    const noteText = ranked
      ? (this.newWeekly ? tr('newWeekly') : tr('weeklyBest', { v: weeklyBest(progress, weekKey(new Date())) })) + speed
      : newBest
        ? `${tr('newBest')} · ${tr('estimated')}`
        : tr('estimated');
    const highlight = (ranked && this.newWeekly) || (!ranked && newBest);
    // The freshness rule is told where it bites: a ranked round with a word used again this week.
    const repeated = ranked && this.round.slots.some((s) => s.answer && this.round.isUsed(s.answer, s.category));
    // The School: the duel score and the way to the next class, above the weekly record.
    const duelLines = duel
      ? [
          tr('duelScore', { me: this.round.score, ghost: duel.score }),
          duel.promoted
            ? tr('promotedTo', { level: levelName(school.level) })
            : school.level >= TOP_LEVEL
              ? tr('schoolTopSum')
              : tr('toPromotion', { wins: school.wins, need: WINS_TO_PROMOTE }),
        ]
      : [];
    const lines = [...duelLines, noteText, ...(repeated ? [tr('freshRule')] : [])];
    this.note = text(lines.join('\n'), 26, highlight ? 0xc25a14 : C.ink, res, {
      fontWeight: highlight ? '800' : '500',
      align: 'center',
    });
    this.note.anchor.set(0.5, 0);
    fitText(this.note, 660);
    fitText(this.title, 660);
    this.addChild(this.title, this.total, this.note);

    this.cards = this.round.slots.map((slot, slotIndex) => {
      const view = new Container();
      const used = this.round.slots.map((x) => x.answer?.name ?? '');
      const label = text(tr(`cat_${slot.category}`).toLocaleUpperCase('pl'), 24, C.muted, res, { fontWeight: '700', letterSpacing: 2 });
      label.position.set(36, 18);
      // An unknown word stays visible (struck through), so the player sees what the game did not accept.
      const typed = slot.typed.length > this.round.letter.length ? slot.typed : '';
      const answer = text(slot.answer?.name ?? (typed || '—'), 48, slot.answer ? C.ink : C.faint, res, { fontWeight: '700' });
      answer.position.set(36, 48);
      view.addChild(label, answer);
      if (!slot.answer && typed) {
        const strike = sketchLine(new Graphics(), 30, 48 + answer.height * 0.55, 42 + answer.width, 44 + answer.height * 0.5, { seed: 90 + slotIndex, color: C.muted, width: 4 });
        const tag = text(tr('unknown'), 24, C.muted, res, { fontWeight: '700' });
        tag.anchor.set(1, 0);
        tag.position.set(684 - 36, 40);
        view.addChild(strike, tag);
      }
      let height = 120;
      if (slot.answer) {
        const level = stampLevel(slot.answer.rarity);
        // The column's rubber stamp with the points, the rarity under it.
        const stamp = new Container();
        const used = this.round.isUsed(slot.answer, slot.category);
        const ink = used ? C.muted : C.stampInk[level];
        const value = this.round.pointsFor(slot.answer, slot.category);
        const pts = text(tr('pts', { v: value }), value >= 100 ? 22 : 26, ink, res, { fontWeight: '700' });
        pts.anchor.set(0.5);
        // The Flux metal stamp in style A, otherwise a rubber stamp in coloured ink.
        const metal = artSprite(level === 2 ? 'stamp-gold' : level === 1 ? 'stamp-silver' : 'stamp-bronze', 80);
        if (metal) {
          pts.style.fill = 0xffffff;
          pts.style.stroke = { color: C.ink, width: 5 };
        }
        stamp.addChild((used ? null : metal) ?? sketchStamp(new Graphics(), 36, ink, 80 + slotIndex * 3 + level), pts);
        stamp.position.set(684 - 80, 44);
        stamp.rotation = -0.14;
        const rarity = text(used ? tr('usedThisWeek') : tr(`rarity${level}`), 22, ink, res, { fontWeight: '700' });
        rarity.anchor.set(0.5, 0);
        rarity.position.set(684 - 80, 76);
        view.addChild(stamp, rarity);
      } else {
        const could = text(tr('couldWrite', { list: slot.index.suggestions(3, used).join(', ') }), 26, C.muted, res, {
          fontWeight: '500',
          wordWrap: true,
          wordWrapWidth: 600,
        });
        could.position.set(36, 108);
        view.addChild(could);
        height = 120 + could.height + 6;
      }
      // Ghost test: the rival's answer on its own line at the bottom of the card, at a fixed size.
      const g = this.ghost?.columns[slotIndex];
      if (this.ghost && g) {
        const r = this.round.rules;
        const counted = g.answer && g.at <= this.ghost.endAt + 0.01;
        const line = counted && g.answer ? tr('ghostAnswer', { word: g.answer.name, v: r.basePoints + g.answer.rarity * r.rarityPoints }) : tr('ghostNone');
        const ghostText = text(line, 24, C.muted, res, { fontWeight: '600' });
        ghostText.position.set(36, height - 6);
        fitText(ghostText, 684 - 72);
        view.addChild(ghostText);
        height += 30;
      }
      // A pencil frame straight on the paper.
      const plate = sketchRect(new Graphics(), 0, 0, 684, height, { seed: 110 + slotIndex, r: 22, width: 3, alpha: 0.6, amp: 2.5 });
      view.addChildAt(plate, 0);
      this.addChild(view);
      return { view, height };
    });

    const toMenu = async () => {
      const { MenuScene } = await import('./menu.ts');
      void this.game.scenes.go(new MenuScene(), { fade: 0.2, color: 0xfffdf7 });
    };
    const nextLetter = async () => {
      // A full-screen ad may sit between rounds, at most every third, never right after a weekly record.
      if (interstitialDue(this.newWeekly)) {
        if (adsPreview()) {
          this.showInterstitial(() => void nextLetter2());
          return;
        }
        await showAd();
      }
      await nextLetter2();
    };
    const nextLetter2 = async () => {
      const { RoundScene } = await import('./round.ts');
      // Ranked stays ranked; training and the tutorial go on with training.
      void this.game.scenes.go(new RoundScene(ranked ? { kind: 'ranked' } : { kind: 'training' }), { fade: 0.2, color: 0xfffdf7 });
    };
    if (daily) {
      const stamped = this.round.slots.some((s) => s.answer);
      const streakN = stamped ? currentStreak(progress, this.mode.day) : 0;
      this.saved = text(
        !stamped ? tr('dailySavedNoStamp') : streakN > 1 ? tr('dailySavedStreak', { n: streakN }) : tr('dailySaved'),
        28,
        stamped && streakN > 1 ? 0xe8742c : C.muted,
        res,
        { fontWeight: '800' },
      );
      this.saved.anchor.set(0.5, 0);
      fitText(this.saved, 660);
      this.addChild(this.saved);
      const day = this.mode.day;
      const shareBtn = button(tr('share'), res, () => {
        const result = progress.days[day];
        if (!result) return;
        sfx(this.game.sound).share();
        const streakNow = result.levels.some((l) => l >= 0) ? currentStreak(progress, day) : 0;
        void shareResult(this.game, result, day, streakNow).catch(() => undefined);
      }, { color: '#e8742c' });
      // Day ladder (analysis 2026-12-01): card 2 is a minute of listing on the same letter, then card 3.
      const ladder = dailyLadder(day);
      const listBtn = button(tr('dailyCard2', { cat: tr(`cat_${ladder.lists[0]}`), letter: ladder.letter }), res, async () => {
        const { ListScene } = await import('./list.ts');
        void this.game.scenes.go(new ListScene({ daily: { day, index: 0 } }), { fade: 0.2, color: 0xfffdf7 });
      }, { fontSize: 36 });
      shareBtn.setColor('#e8742c');
      this.buttons = [listBtn, shareBtn, button(tr('menu'), res, toMenu, { width: 360, height: 96, color: '#e4e8ef', textColor: '#24324a', fontSize: 36 })];
    } else {
      this.buttons = [
        button(tr(ranked ? 'nextDuel' : 'next'), res, nextLetter, ranked ? { color: '#24324a' } : {}),
        button(tr('menu'), res, toMenu, { width: 360, height: 96, color: '#e4e8ef', textColor: '#24324a', fontSize: 36 }),
      ];
      // The system leaderboard, when Game Center / Play Games is signed in and the board exists.
      if (ranked && gameServices.available) {
        this.buttons.splice(1, 0, button(tr('leaderboard'), res, () => void gameServices.show('weekly'), { width: 420, height: 96, color: '#e8742c', fontSize: 36 }));
      }
    }
    this.addChild(...this.buttons);

    if (adsPreview()) {
      this.banner = placeholder(720, bannerHeight(), tr('adBanner'), res);
      this.addChild(this.banner);
    }

    if (params.has('diag')) {
      const st = this.round.stats;
      const cps = st.elapsed > 0 ? (st.keys / st.elapsed).toFixed(1) : '0';
      const empty = this.round.slots.filter((x) => !x.answer).length;
      this.diag = text(
        `keys ${st.keys}  back ${st.backspaces}  reopen ${st.reopens}  early ${st.earlyStamps}  unknown ${st.unknowns}  done ${st.doneKeys}  empty ${empty}  ${cps} keys/s  ${st.elapsed.toFixed(1)} s`,
        20,
        C.muted,
        res,
        { fontWeight: '500', wordWrap: true, wordWrapWidth: 660 },
      );
      this.addChild(this.diag);
    }

    // Cards land one by one.
    this.cards.forEach((card, i) => {
      card.view.alpha = 0;
      this.timers.after(0.15 + i * 0.18, () => {
        card.view.alpha = 1;
        card.view.scale.set(0.85 * this.cardScale);
        this.tweens.to(card.view.scale, { x: this.cardScale, y: this.cardScale }, { duration: 0.3, ease: 'backOut' });
        s.key(0.8 + i * 0.1);
        haptics.tap();
      });
    });
    if (duel?.promoted) this.timers.after(0.15 + this.cards.length * 0.18 + 0.3, () => this.showPromotion(levelName(progress.school.level)));
    this.game.markReady();
  }

  /** A promotion: a big gold stamp over the summary, fanfare; a tap (or a moment) clears it. */
  private showPromotion(level: string): void {
    const res = this.game.pixelRatio;
    const v = this.game.view;
    const layer = new Container();
    const shade = new Graphics().rect(0, 0, v.width, v.height).fill({ color: C.paper, alpha: 0.75 });
    const stamp = new Container();
    stamp.addChild(stampShape(new Graphics(), 170, C.stampInk[2], 777, 0.25));
    const big = text(tr('promoted'), 56, C.stampInk[2], res, { fontWeight: '800' });
    big.anchor.set(0.5, 1);
    fitText(big, 290);
    const sub = text(tr('promotedTo', { level }), 32, C.ink, res, { fontWeight: '800' });
    sub.anchor.set(0.5, 0);
    sub.position.set(0, 14);
    fitText(sub, 300);
    stamp.addChild(big, sub);
    stamp.position.set(v.width / 2, v.height / 2 - 60);
    stamp.rotation = -0.12;
    layer.addChild(shade, stamp);
    layer.eventMode = 'static';
    const close = () => {
      if (layer.destroyed) return;
      this.tweens.to(layer, { alpha: 0 }, { duration: 0.25 }).done.then(() => {
        if (!layer.destroyed) layer.destroy({ children: true });
      });
    };
    layer.on('pointerdown', close);
    this.addChild(layer);
    stamp.scale.set(2.6);
    stamp.alpha = 0;
    this.tweens.to(stamp, { alpha: 1 }, { duration: 0.12 });
    this.tweens.to(stamp.scale, { x: 1, y: 1 }, { duration: 0.18, ease: 'quadIn' });
    sfx(this.game.sound).fanfare();
    haptics.success();
    this.timers.after(3, close);
  }

  override resize(view: View): void {
    const w = view.width;
    this.bg.layout(w, view.height);
    let y = view.safe.top + 30;
    this.title.position.set(w / 2, y);
    y += 90;
    this.total.position.set(w / 2, y);
    y += 70;
    this.note.position.set(w / 2, y);
    y += Math.max(50, this.note.height + 18);
    const bottom = view.height - view.safe.bottom - 40 - bannerHeight();
    this.banner?.position.set(0, view.height - view.safe.bottom - bannerHeight());
    // Cards shrink to leave room for the buttons on short screens.
    const buttonsBlock = this.buttons.length * 140 + (this.saved ? 50 : 0) + 30;
    const cardsHeight = this.cards.reduce((sum, c) => sum + c.height + 16, 0);
    this.cardScale = Math.max(0.6, Math.min(1, (bottom - buttonsBlock - y) / cardsHeight));
    for (const card of this.cards) {
      card.view.position.set((w - 684 * this.cardScale) / 2, y);
      if (card.view.alpha === 1) card.view.scale.set(this.cardScale);
      y += (card.height + 16) * this.cardScale;
    }
    if (this.saved) {
      this.saved.position.set(w / 2, y + 4);
      y += 50;
    }
    // Buttons follow the cards but never leave the screen.
    let by = Math.min(bottom - 60 - (this.buttons.length - 1) * 116, y + 80);
    for (const b of this.buttons) {
      b.position.set(w / 2, by);
      by += 140;
    }
    this.diag?.position.set(30, by - 40);
  }
}
