import { Container, Graphics, type Text } from 'pixi.js';
import { gameServices, haptics } from '@appslab/core';
import { Scene, type View } from '@appslab/kit2d';
import { isSpecial, stampLevel } from '../sim/dictionary.ts';
import { showTaskNote } from '../tasks-ui.ts';
import { tr } from '../sim/i18n.ts';
import { weekKey } from '../sim/calendar.ts';
import { weeklyBest } from '../sim/progress.ts';
import type { SheetGhostStamp } from '../sim/ghost.ts';
import { type SheetRound, wordPoints } from '../sim/sheet.ts';
import { type DuelOutcome, TOP_LEVEL, WINS_TO_PROMOTE } from '../sim/school.ts';
import { levelName } from '../school-names.ts';
import { sfx } from '../sfx.ts';
import { progress, type SaveResult } from '../state.ts';
import { adsPreview, bannerHeight, fullAdSeen, interstitialDue, placeholder, showInterstitial } from '../ads.ts';
import { type NoAdsOffer, showNoAdsOffer } from '../noads-offer.ts';
import { button, C, fitText, text, type UiButton as Button } from '../ui.ts';
import { sketchRect, sketchStamp } from '../sketch.ts';
import { artSprite, Paper } from '../art.ts';
import { track } from '../stats.ts';

export interface SheetDuelResult {
  ghost: SheetGhostStamp[];
  score: number;
  outcome: DuelOutcome;
  promoted: boolean;
}

interface Card {
  view: Container;
  height: number;
  /** Entry pop, multiplied by the layout scale so a resize mid-animation (the ad banner loading) keeps every card equal. */
  pop: number;
}

const CARD_W = 640;

/** After a School duel on the open sheet: who won, every word of both players column by column, the next duel. */
export class SchoolSummaryScene extends Scene {
  readonly id = 'school-summary';
  /** The bottom ad banner may show here (src/ads.ts). */
  readonly bannerAllowed = true;
  private readonly sheet: SheetRound;
  private readonly duel: SheetDuelResult;
  private readonly saved: SaveResult;
  private readonly bg = new Paper();
  private title!: Text;
  private total!: Text;
  private note!: Text;
  /** The duel score, the biggest thing on the screen, and who is who under each number. */
  private score!: Container;
  private cards: Card[] = [];
  private buttons: Button[] = [];
  private banner: Container | null = null;
  private cardScale = 1;
  /** The one-time "no ads" card while it is open (laid out again on resize). */
  private offer: NoAdsOffer | null = null;

  constructor(sheet: SheetRound, duel: SheetDuelResult, saved: SaveResult) {
    super();
    this.sheet = sheet;
    this.duel = duel;
    this.saved = saved;
  }

  override enter(): void {
    const res = this.game.pixelRatio;
    const s = sfx(this.game.sound);
    this.addChild(this.bg);
    const school = progress.school;
    const duel = this.duel;
    // The level the duel was played in (a promotion has already moved the save up).
    const playedLevel = duel.promoted ? school.level - 1 : school.level;
    this.title = text(tr('schoolTitle', { level: levelName(playedLevel), letter: this.sheet.letter }), 60, C.ink, res, { fontWeight: '800' });
    this.title.anchor.set(0.5, 0);
    fitText(this.title, 660);
    this.total = text(tr(duel.outcome === 'win' ? 'duelWin' : duel.outcome === 'tie' ? 'duelTie' : 'duelLoss'), 52, duel.outcome === 'win' ? 0x2e9d57 : duel.outcome === 'tie' ? C.ink : C.danger, res, { fontWeight: '800' });
    this.total.anchor.set(0.5, 0);
    fitText(this.total, 640);
    // "556 : 150" with "you" under the first number and "opponent (bot)" under the second.
    this.score = new Container();
    const me = text(String(this.sheet.score), 76, C.ink, res, { fontWeight: '800' });
    const colon = text(':', 76, C.muted, res, { fontWeight: '800' });
    const them = text(String(duel.score), 76, C.ink, res, { fontWeight: '800' });
    me.anchor.set(1, 0);
    me.x = -40;
    colon.anchor.set(0.5, 0);
    them.anchor.set(0, 0);
    them.x = 40;
    const meLabel = text(tr('duelYou'), 22, C.muted, res, { fontWeight: '700' });
    meLabel.anchor.set(0.5, 0);
    meLabel.position.set(me.x - me.width / 2, 84);
    const themLabel = text(tr('duelThem'), 22, C.muted, res, { fontWeight: '700' });
    themLabel.anchor.set(0.5, 0);
    themLabel.position.set(them.x + them.width / 2, 84);
    this.score.addChild(me, colon, them, meLabel, themLabel);
    this.addChild(this.score);
    const lines = [
      this.sheet.full ? tr('sheetBonusLine', { v: this.sheet.rules.fullBonus, n: this.sheet.wordCount }) : tr('sheetNoBonus'),
      duel.promoted
        ? tr('promotedTo', { level: levelName(school.level) })
        : school.level >= TOP_LEVEL
          ? tr('schoolTopSum')
          : tr('toPromotion', { wins: school.wins, need: WINS_TO_PROMOTE }),
      this.saved.newWeekly ? tr('newWeekly') : tr('weeklyBest', { v: weeklyBest(progress, weekKey(new Date())) }),
    ];
    this.note = text(`${lines.slice(0, 2).join('  ·  ')}\n${lines.slice(2).join('  ·  ')}`, 24, this.saved.newWeekly ? 0xc25a14 : C.ink, res, { fontWeight: '700', align: 'center', wordWrap: true, wordWrapWidth: 640, lineHeight: 32 });
    this.note.anchor.set(0.5, 0);
    fitText(this.note, 660);
    this.addChild(this.title, this.total, this.note);

    const rules = this.sheet.rules;
    this.cards = this.sheet.columns.map((col, i) => {
      const view = new Container();
      const category = this.sheet.categories[i]!;
      const name = tr(`cat_${category}`).toLocaleUpperCase('pl');
      const label = text(isSpecial(category) ? `★ ${name}` : name, 24, isSpecial(category) ? C.ink : C.muted, res, { fontWeight: isSpecial(category) ? '800' : '700', letterSpacing: 2 });
      label.position.set(36, 16);
      view.addChild(label);
      let y = 48;
      if (col.words.length) {
        // Every word with its points in the stamp's ink, flowed in lines (a word never parts from its points).
        let x = 36;
        let lineY = y;
        col.words.forEach((w, n) => {
          const level = stampLevel(w.answer.rarity);
          const chip = new Container();
          const name = text(w.answer.name, 32, C.ink, res, { fontWeight: n === 0 ? '800' : '700' });
          const pts = text(tr('pts', { v: this.sheet.pointsAt(i, n) }), 22, C.stampInk[level], res, { fontWeight: '800' });
          pts.position.set(name.width + 3, -2);
          chip.addChild(name, pts);
          if (x > 36 && x + chip.width > CARD_W - 36) {
            x = 36;
            lineY += 44;
          }
          chip.position.set(x, lineY);
          view.addChild(chip);
          x += chip.width + 22;
        });
        y = lineY + 50;
        const sum = col.words.reduce((t, _w, n) => t + this.sheet.pointsAt(i, n), 0);
        const sumText = text(tr('pts', { v: sum }), 26, C.ink, res, { fontWeight: '800' });
        sumText.anchor.set(1, 0);
        sumText.position.set(CARD_W - 32, 14);
        view.addChild(sumText);
      } else {
        const exclude: string[] = [];
        const could = text(tr('couldWrite', { list: col.index.suggestions(3, exclude).join(', ') }), 26, C.muted, res, { fontWeight: '500', wordWrap: true, wordWrapWidth: CARD_W - 72 });
        could.position.set(36, y);
        view.addChild(could);
        y += could.height + 6;
      }
      // The opponent's words in this column, with what they were worth.
      const theirs = duel.ghost.filter((g) => g.column === i);
      const ghostLine = theirs.length
        ? tr('ghostAnswer', { word: theirs.map((g) => g.answer.name).join(', '), v: theirs.reduce((t, g, n) => t + wordPoints(rules, g.answer, n), 0) })
        : tr('ghostNone');
      const ghostText = text(ghostLine, 24, C.muted, res, { fontWeight: '600', wordWrap: true, wordWrapWidth: CARD_W - 72 });
      ghostText.position.set(36, y + 2);
      view.addChild(ghostText);
      const height = y + ghostText.height + 18;
      view.addChildAt(sketchRect(new Graphics(), 0, 0, CARD_W, height, { seed: 110 + i, r: 22, width: 3, alpha: 0.6, amp: 2.5 }), 0);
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
    const next = async () => {
      // One tap leaves: a second one while the ad shows must not start a second duel.
      if (leaving) return;
      leaving = true;
      // A full-screen ad may come before every third duel (it ends before the duel starts), never right after a
      // weekly record (owner-15).
      if (interstitialDue(this.saved.newWeekly)) {
        let shown = true;
        if (adsPreview()) await this.previewInterstitial();
        else shown = await showInterstitial();
        // After the third full-screen ad the player saw: the one-time "no ads" card, then the duel.
        if (shown && fullAdSeen()) await this.showOffer();
      }
      const { SchoolRoundScene } = await import('./school-round.ts');
      void this.game.scenes.go(new SchoolRoundScene(), { fade: 0.2, color: 0xfffdf7 });
    };
    this.buttons = [button(tr('nextDuel'), res, () => void next(), { color: '#24324a', width: 560, height: 104 })];
    if (gameServices.available) this.buttons.push(button(tr('leaderboard'), res, () => {
      track('social', { w: 'leaderboard' });
      void gameServices.show('weekly');
    }, { width: 560, height: 92, color: '#e8742c', fontSize: 36 }));
    this.buttons.push(button(tr('menu'), res, () => void toMenu(), { width: 560, height: 92, color: '#e4e8ef', textColor: '#24324a', fontSize: 36 }));
    this.addChild(...this.buttons);
    this.on('back', toMenu);
    if (adsPreview()) {
      this.banner = placeholder(720, bannerHeight(), tr('adBanner'), res);
      this.addChild(this.banner);
    }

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
    if (duel.promoted) this.timers.after(0.15 + this.cards.length * 0.18 + 0.3, () => this.showPromotion(levelName(progress.school.level)));
    // The promotion overlay comes first when there is one; the task note waits for it.
    showTaskNote(this, this.saved.tasks, this.duel.promoted ? 5.5 : 2.5);
    this.game.markReady();
  }

  /** A promotion: a big gold stamp over the summary, fanfare; a tap (or a moment) clears it. */
  private showPromotion(level: string): void {
    const res = this.game.pixelRatio;
    const v = this.game.view;
    const layer = new Container();
    const shade = new Graphics().rect(0, 0, v.width, v.height).fill({ color: C.paper, alpha: 0.75 });
    const stamp = new Container();
    // The Flux rosette in gold ink; without it, a big rubber stamp drawn in code.
    const rosette = artSprite('promotion-rosette', 380);
    if (rosette) {
      rosette.y = -40;
      stamp.addChild(rosette);
    } else stamp.addChild(sketchStamp(new Graphics(), 170, C.stampInk[2], 777, 0.25));
    const big = text(tr('promoted'), 64, C.stampInk[2], res, { fontWeight: '800' });
    big.anchor.set(0.5, 0);
    big.position.set(0, rosette ? 160 : -70);
    fitText(big, 560);
    const sub = text(tr('promotedTo', { level }), 36, C.ink, res, { fontWeight: '800' });
    sub.anchor.set(0.5, 0);
    sub.position.set(0, big.y + 76);
    fitText(sub, 560);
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
    layer.on('back', close);
    this.addChild(layer);
    stamp.scale.set(2.6);
    stamp.alpha = 0;
    this.tweens.to(stamp, { alpha: 1 }, { duration: 0.12 });
    this.tweens.to(stamp.scale, { x: 1, y: 1 }, { duration: 0.18, ease: 'quadIn' });
    sfx(this.game.sound).fanfare();
    haptics.success();
    this.timers.after(3, close);
  }

  /** Placeholder of a full-screen ad with a close button (?ads=preview); resolves when it is closed. */
  private previewInterstitial(): Promise<void> {
    return new Promise((done) => {
      const res = this.game.pixelRatio;
      const v = this.game.view;
      const layer = new Container();
      const ad = placeholder(v.width, v.height, tr('adFull'), res);
      const close = button(tr('adClose'), res, () => {
        layer.destroy({ children: true });
        done();
      }, { width: 280, height: 96, color: '#24324a', fontSize: 34 });
      close.position.set(v.width / 2, v.height - v.safe.bottom - 140);
      layer.addChild(ad, close);
      layer.eventMode = 'static';
      this.addChild(layer);
    });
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
    y += 80;
    this.total.position.set(w / 2, y);
    y += 62;
    this.score.position.set(w / 2, y);
    y += 122;
    this.note.position.set(w / 2, y);
    y += this.note.height + 22;
    const bottom = view.height - view.safe.bottom - 30 - bannerHeight();
    this.banner?.position.set(0, view.height - view.safe.bottom - bannerHeight());
    const buttonsBlock = this.buttons.length * 116 + 20;
    const cardsHeight = this.cards.reduce((sum, c) => sum + c.height + 14, 0);
    this.cardScale = Math.max(0.55, Math.min(1, (bottom - buttonsBlock - y) / cardsHeight));
    for (const card of this.cards) {
      card.view.position.set((w - CARD_W * this.cardScale) / 2, y);
      card.view.scale.set(card.pop * this.cardScale);
      y += (card.height + 14) * this.cardScale;
    }
    let by = Math.min(bottom - 50 - (this.buttons.length - 1) * 116, y + 66);
    for (const b of this.buttons) {
      b.position.set(w / 2, by);
      by += 116;
    }
  }
}
