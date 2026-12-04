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
import { showTaskNote } from '../tasks-ui.ts';
import type { TaskId } from '../sim/tasks.ts';
import { progress, type SaveResult } from '../state.ts';
import { dailyLadder } from '../sim/calendar.ts';
import { adsPreview, bannerHeight, fullAdSeen, interstitialDue, placeholder, showInterstitial as showAd } from '../ads.ts';
import { type NoAdsOffer, showNoAdsOffer } from '../noads-offer.ts';
import { button, C, fitText, text, type UiButton as Button } from '../ui.ts';
import { sketchLine, sketchRect, sketchStamp } from '../sketch.ts';
import { artSprite, Paper } from '../art.ts';
import { track } from '../stats.ts';

interface Card {
  view: Container;
  height: number;
  /** Entry pop, multiplied by the layout scale so a resize mid-animation (the ad banner loading) keeps every card equal. */
  pop: number;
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
  /** Tasks of the day this round met just now (a note at the top). */
  private readonly taskNews: TaskId[];
  /** The bottom ad banner: after training and the warm-up, never between the cards of the letter of the day (owner-15). */
  get bannerAllowed(): boolean {
    return this.mode.kind !== 'daily';
  }
  private readonly newBest: boolean;
  private readonly newWeekly: boolean;
  private banner: Container | null = null;
  private cardScale = 1;
  /** The one-time "no ads" card while it is open (laid out again on resize). */
  private offer: NoAdsOffer | null = null;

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
  constructor(round: Round, mode: RoundMode = { kind: 'training' }, saved: SaveResult = { newBest: false, newWeekly: false, tasks: [] }) {
    super();
    this.round = round;
    this.mode = mode;
    this.newBest = saved.newBest;
    this.newWeekly = saved.newWeekly;
    this.taskNews = saved.tasks;
  }

  override enter(): void {
    const res = this.game.pixelRatio;
    const s = sfx(this.game.sound);
    this.addChild(this.bg);
    const newBest = this.newBest;
    const daily = this.mode.kind === 'daily';
    this.title = text(tr(daily ? 'dailyTitle' : 'summaryTitle', { letter: this.round.letter }), daily ? 60 : 72, C.ink, res, { fontWeight: '800' });
    this.title.anchor.set(0.5, 0);
    this.total = text(tr('scoreOf', { v: this.round.score, max: this.round.maxScore }), 52, C.accent, res, { fontWeight: '800' });
    this.total.anchor.set(0.5, 0);
    fitText(this.total, 640);
    this.note = text(newBest ? `${tr('newBest')} · ${tr('estimated')}` : tr('estimated'), 26, newBest ? 0xc25a14 : C.ink, res, {
      fontWeight: newBest ? '800' : '500',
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
      // A pencil frame straight on the paper.
      const plate = sketchRect(new Graphics(), 0, 0, 684, height, { seed: 110 + slotIndex, r: 22, width: 3, alpha: 0.6, amp: 2.5 });
      view.addChildAt(plate, 0);
      this.addChild(view);
      return { view, height, pop: 0.85 };
    });

    let leaving = false;
    const toMenu = async () => {
      // The same guard as the next round: one tap leaves, also while a card or an ad is closing.
      if (leaving) return;
      leaving = true;
      const { MenuScene } = await import('./menu.ts');
      void this.game.scenes.go(new MenuScene(), { fade: 0.2, color: 0xfffdf7 });
    };
    const nextLetter = async () => {
      // One tap leaves: a second one while the ad shows must not start a second round.
      if (leaving) return;
      leaving = true;
      // A full-screen ad may sit between rounds, at most every third, never right after a weekly record.
      if (interstitialDue(this.newWeekly)) {
        if (adsPreview()) {
          this.showInterstitial(() => void afterAd(true));
          return;
        }
        await afterAd(await showAd());
        return;
      }
      await nextLetter2();
    };
    // After the third full-screen ad the player saw: the one-time "no ads" card, then the next round.
    const afterAd = async (shown: boolean) => {
      if (shown && fullAdSeen()) await this.showOffer();
      await nextLetter2();
    };
    const nextLetter2 = async () => {
      const { RoundScene } = await import('./round.ts');
      // Training and the tutorial go on with training.
      void this.game.scenes.go(new RoundScene({ kind: 'training' }), { fade: 0.2, color: 0xfffdf7 });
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
        track('share', { w: 'day', from: 'summary' });
        void shareResult(this.game, result, day, streakNow).catch(() => undefined);
      }, { color: '#e8742c' });
      // Day ladder (analysis 2026-12-01): card 2 is a minute of listing on the same letter, then card 3.
      const ladder = dailyLadder(day);
      const listBtn = button(tr('dailyCard2', { cat: tr(`cat_${ladder.lists[0]}`), letter: ladder.letter }), res, async () => {
        const { ListScene } = await import('./list.ts');
        void this.game.scenes.go(new ListScene({ daily: { day, index: 0 } }), { fade: 0.2, color: 0xfffdf7 });
      }, { fontSize: 36 });
      shareBtn.setColor('#e8742c');
      // Nothing to show off with an empty card: no share button at 0 points.
      this.buttons = [listBtn, ...(this.round.score > 0 ? [shareBtn] : []), button(tr('menu'), res, toMenu, { width: 360, height: 96, color: '#e4e8ef', textColor: '#24324a', fontSize: 36 })];
    } else {
      this.buttons = [
        button(tr('next'), res, nextLetter),
        button(tr('menu'), res, toMenu, { width: 360, height: 96, color: '#e4e8ef', textColor: '#24324a', fontSize: 36 }),
      ];
    }
    this.addChild(...this.buttons);
    this.on('back', toMenu);

    if (adsPreview() && this.bannerAllowed) {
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
        card.view.scale.set(card.pop * this.cardScale);
        this.tweens.to(card, { pop: 1 }, { duration: 0.3, ease: 'backOut', onUpdate: () => card.view.scale.set(card.pop * this.cardScale) });
        s.key(0.8 + i * 0.1);
        haptics.tap();
      });
    });
    // After the result has been read (the note covers the title for a moment).
    showTaskNote(this, this.taskNews, 2.5);
    this.game.markReady();
  }

  /** The one-time "no ads" card over the summary; resolves when the player bought or said "not now". */
  private async showOffer(): Promise<void> {
    this.offer = showNoAdsOffer(this, [...this.cards.map((c) => c.view), ...this.buttons]);
    await this.offer.finished;
    this.offer = null;
  }

  override resize(view: View): void {
    this.offer?.layout(view);
    const w = view.width;
    this.bg.layout(w, view.height);
    let y = view.safe.top + 30;
    this.title.position.set(w / 2, y);
    y += 90;
    this.total.position.set(w / 2, y);
    y += 70;
    this.note.position.set(w / 2, y);
    y += Math.max(50, this.note.height + 18);
    const bottom = view.height - view.safe.bottom - 40 - (this.bannerAllowed ? bannerHeight() : 0);
    this.banner?.position.set(0, view.height - view.safe.bottom - (this.bannerAllowed ? bannerHeight() : 0));
    // Cards shrink to leave room for the buttons on short screens.
    const buttonsBlock = this.buttons.length * 140 + (this.saved ? 50 : 0) + 30;
    const cardsHeight = this.cards.reduce((sum, c) => sum + c.height + 16, 0);
    this.cardScale = Math.max(0.6, Math.min(1, (bottom - buttonsBlock - y) / cardsHeight));
    for (const card of this.cards) {
      card.view.position.set((w - 684 * this.cardScale) / 2, y);
      card.view.scale.set(card.pop * this.cardScale);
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
