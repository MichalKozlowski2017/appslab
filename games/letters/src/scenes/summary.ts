import { Container, Graphics, type Text } from 'pixi.js';
import { haptics } from '@appslab/core';
import { type Button, Scene, type View } from '@appslab/kit2d';
import { params } from '../data.ts';
import { stampLevel } from '../sim/dictionary.ts';
import { tr } from '../sim/i18n.ts';
import type { Round } from '../sim/round.ts';
import { recordDaily, recordRound } from '../sim/progress.ts';
import { persist, progress } from '../state.ts';
import type { RoundMode } from './round.ts';
import { sfx } from '../sfx.ts';
import { button, C, text } from '../ui.ts';

interface Card {
  view: Container;
  height: number;
}

/** After the round: answers card by card with points and estimated rarity, then the next letter. */
export class SummaryScene extends Scene {
  readonly id = 'summary';
  private readonly round: Round;
  private readonly bg = new Graphics();
  private title!: Text;
  private total!: Text;
  private note!: Text;
  private diag: Text | null = null;
  private cards: Card[] = [];
  private buttons: Button[] = [];
  private saved: Text | null = null;
  private readonly mode: RoundMode;

  constructor(round: Round, mode: RoundMode = { kind: 'training' }) {
    super();
    this.round = round;
    this.mode = mode;
  }

  /** Saves the result once: totals and collection for every round, the day for the letter of the day. */
  private save(): boolean {
    const r = this.round;
    const newBest = r.score > progress.bestScore && progress.rounds > 0;
    recordRound(
      progress,
      r.score,
      r.slots.filter((s) => s.answer).map((s) => ({ category: s.category, word: s.answer!.name })),
    );
    if (this.mode.kind === 'daily') {
      recordDaily(progress, this.mode.day, {
        letter: r.letter,
        categories: r.slots.map((s) => s.category),
        score: r.score,
        max: r.maxScore,
        answers: r.slots.map((s) => s.answer?.name ?? ''),
        levels: r.slots.map((s) => (s.answer ? stampLevel(s.answer.rarity) : -1)),
      });
    }
    if (this.mode.kind === 'tutorial') progress.tutorialDone = true;
    persist();
    return newBest;
  }

  override enter(): void {
    const res = this.game.pixelRatio;
    const s = sfx(this.game.sound);
    this.addChild(this.bg);
    const newBest = this.save();
    const daily = this.mode.kind === 'daily';
    this.title = text(tr(daily ? 'dailyTitle' : 'summaryTitle', { letter: this.round.letter }), daily ? 60 : 72, C.ink, res, { fontWeight: '800' });
    this.title.anchor.set(0.5, 0);
    this.total = text(tr('scoreOf', { v: this.round.score, max: this.round.maxScore }), 52, C.accent, res, { fontWeight: '800' });
    this.total.anchor.set(0.5, 0);
    this.note = text(newBest ? `${tr('newBest')} · ${tr('estimated')}` : tr('estimated'), 24, newBest ? C.stamps[2] : C.muted, res, { fontWeight: newBest ? '800' : '500' });
    this.note.anchor.set(0.5, 0);
    this.addChild(this.title, this.total, this.note);

    this.cards = this.round.slots.map((slot) => {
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
        const strike = new Graphics()
          .moveTo(32, 48 + answer.height * 0.55)
          .lineTo(40 + answer.width, 48 + answer.height * 0.55)
          .stroke({ color: C.muted, width: 4 });
        const tag = text(tr('unknown'), 24, C.muted, res, { fontWeight: '700' });
        tag.anchor.set(1, 0);
        tag.position.set(684 - 36, 40);
        view.addChild(strike, tag);
      }
      let height = 120;
      if (slot.answer) {
        const level = stampLevel(slot.answer.rarity);
        const pts = text(tr('pts', { v: this.round.pointsFor(slot.answer) }), 44, C.stamps[level], res, { fontWeight: '800' });
        pts.anchor.set(1, 0);
        pts.position.set(684 - 36, 30);
        const rarity = text(tr(`rarity${level}`), 24, C.stamps[level], res, { fontWeight: '700' });
        rarity.anchor.set(1, 0);
        rarity.position.set(684 - 36, 80);
        view.addChild(pts, rarity);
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
      const plate = new Graphics().roundRect(0, 0, 684, height, 24).fill({ color: 0xffffff }).stroke({ color: C.grid, width: 2 });
      view.addChildAt(plate, 0);
      this.addChild(view);
      return { view, height };
    });

    const toMenu = async () => {
      const { MenuScene } = await import('./menu.ts');
      void this.game.scenes.go(new MenuScene(), { fade: 0.2, color: 0xfffdf7 });
    };
    const nextLetter = async () => {
      const { RoundScene } = await import('./round.ts');
      void this.game.scenes.go(new RoundScene({ kind: 'training' }), { fade: 0.2, color: 0xfffdf7 });
    };
    if (daily) {
      this.saved = text(tr('dailySaved'), 26, C.muted, res, { fontWeight: '600' });
      this.saved.anchor.set(0.5, 0);
      this.addChild(this.saved);
      this.buttons = [button(tr('menu'), res, toMenu)];
    } else {
      this.buttons = [
        button(tr('next'), res, nextLetter),
        button(tr('menu'), res, toMenu, { width: 360, height: 96, color: '#e4e8ef', textColor: '#24324a', fontSize: 36 }),
      ];
    }
    this.addChild(...this.buttons);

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
        card.view.scale.set(0.85);
        this.tweens.to(card.view.scale, { x: 1, y: 1 }, { duration: 0.3, ease: 'backOut' });
        s.key(0.8 + i * 0.1);
        haptics.tap();
      });
    });
    this.game.markReady();
  }

  override resize(view: View): void {
    const w = view.width;
    this.bg.clear().rect(0, 0, w, view.height).fill({ color: C.paper });
    let y = view.safe.top + 30;
    this.title.position.set(w / 2, y);
    y += 90;
    this.total.position.set(w / 2, y);
    y += 70;
    this.note.position.set(w / 2, y);
    y += 50;
    for (const card of this.cards) {
      card.view.position.set((w - 684) / 2, y);
      card.view.pivot.set(0, 0);
      y += card.height + 16;
    }
    const bottom = view.height - view.safe.bottom - 40;
    if (this.saved) {
      this.saved.position.set(w / 2, y + 4);
      y += 50;
    }
    // Buttons follow the cards but never leave the screen.
    let by = Math.min(bottom - 60 - (this.buttons.length - 1) * 116, y + 80);
    for (const b of this.buttons) {
      b.position.set(w / 2, by);
      by += 124;
    }
    this.diag?.position.set(30, by - 40);
  }
}
