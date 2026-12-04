import { Container, Graphics, type Text } from 'pixi.js';
import { haptics } from '@appslab/core';
import { dotTexture, Particles, popIn, Scene, Shaker, type View } from '@appslab/kit2d';
import { type Dicts, loadDicts, params } from '../data.ts';
import { Keyboard, type KeyAction } from '../keyboard.ts';
import { DAILY_LETTERS, dailyLadder } from '../sim/calendar.ts';
import { dayPar, gradeOf, toNextGrade } from '../sim/grade.ts';
import { currentStreak, dayTotal, finishList, ladderStage, listTimeLeft, snapshotList, startList } from '../sim/progress.ts';
import { shareResult } from '../share-card.ts';
import { answerKey, type CategoryId, CATEGORIES, LetterIndex, stampLevel } from '../sim/dictionary.ts';
import { tr, trCount } from '../sim/i18n.ts';
import { ListRound, type ListEvent } from '../sim/list.ts';
import { type Sfx, sfx } from '../sfx.ts';
import { showTaskNote } from '../tasks-ui.ts';
import { listTasks, persist, progress } from '../state.ts';
import { artSprite, Paper } from '../art.ts';
import { button, C, fitText, text, type UiButton as Button } from '../ui.ts';
import { sketchEllipse, sketchFill, sketchLine, sketchRect, sketchTile } from '../sketch.ts';
import { track, trackList } from '../stats.ts';

/** Where the sheet starts and what it plays: a fixed letter and column, or a random pick. */
export interface ListOptions {
  letter?: string;
  category?: CategoryId;
  /** A card of the day ladder: list card `index` (0 = card 2, 1 = card 3) of the letter of `day`; saved, one attempt. */
  daily?: { day: string; index: 0 | 1 };
}

/** Columns with enough answers on a letter to fill a minute. */
const LIST_MIN_ANSWERS = 25;
const FIELD_Y = 252;
const WORDS_TOP = 336;

let inkDot: ReturnType<typeof dotTexture> | null = null;

/**
 * The list sheet (prototype, analysis 2026-12-01): one column, one letter, a minute, as many words as you can.
 * Answers one question: is a minute of listing fun, and does the player want another sheet?
 */
export class ListScene extends Scene {
  readonly id = 'list';
  private readonly opts: ListOptions;
  private readonly paper = new Paper();
  private dicts!: Dicts;
  private sfx!: Sfx;
  private round!: ListRound;
  private category!: CategoryId;
  private view: View | null = null;
  private readonly header = new Container();
  private tile!: Container;
  private title!: Text;
  private countText!: Text;
  private timerBar = new Graphics();
  private readonly timerFrame = new Graphics();
  private timerText!: Text;
  private finishBtn!: Button;
  private finishArmed = false;
  private quitting = false;
  private dupNote!: Text;
  private field!: Text;
  private readonly caret = new Graphics();
  private dots!: Text;
  private unknown!: Container;
  private readonly fieldLine = new Graphics();
  /** Positioned block of the list; `words` inside it is what the shaker moves (it owns the position it shakes). */
  private readonly wordsArea = new Container();
  private empty!: Container;
  /** The empty-sheet hint is fading out after the first word (a tween reads its alpha only in update). */
  private emptyFading = false;
  private readonly words = new Container();
  private wordViews: Container[] = [];
  private keyboard!: Keyboard;
  private particles!: Particles;
  private shaker!: Shaker;
  private banner!: Container;
  private bannerText!: Text;
  private readonly bannerNote = new Graphics();
  private result: Container | null = null;
  private newBest = false;
  private resumed = false;

  /** Day ladder: start (or resume) this list card; false when it is not its turn. */
  private startDaily(): boolean {
    const d = this.opts.daily!;
    const day = progress.days[d.day];
    const stage = ladderStage(day);
    if (!day || stage.kind !== 'list' || stage.index !== d.index) return false;
    // Card 1 words of the same column do not count again on the list.
    this.round.exclude(day.categories.map((c, i) => (c === this.category ? (day.answers[i] ?? '') : '')));
    if (stage.resume) {
      const card = day.lists![d.index]!;
      // Wall clock, but never more than the play time the card had left at its last save (a clock set back, code-12).
      this.round.restore(card.words, Math.min(listTimeLeft(card, Date.now()), card.seconds - (card.used ?? 0)));
      this.resumed = true;
    } else {
      const ladder = dailyLadder(d.day);
      const par = d.index === 0 ? dayPar(ladder.lists.map((c) => new LetterIndex(c, ladder.letter, this.dicts[c]))) : undefined;
      startList(progress, d.day, d.index, { category: this.category, startedAt: Date.now(), seconds: this.round.rules.seconds, ...(par ? { par } : {}) });
    }
    persist();
    return true;
  }

  private names(): string[] {
    return this.round.words.map((w) => w.answer.name);
  }

  /** Day ladder: the card is saved after every stamp, so a closed app loses nothing. */
  private snapshot(): void {
    const d = this.opts.daily;
    if (!d || this.round.ended) return;
    snapshotList(progress, d.day, d.index, this.names(), this.round.score, this.round.rules.seconds - this.round.timeLeft);
    persist();
  }
  private diag: Text | null = null;
  private caretTime = 0;
  private lastSecond = 0;
  private hiddenAt = 0;
  private timerKey = '';
  private readonly keyHaptic = params.get('keyhaptic') !== '0' && progress.settings.keyHaptics;
  private inert = false;
  private readonly onVisibility = () => {
    if (this.inert) return;
    // The clock runs on in the background, like every round (owner, 2026-12-01).
    if (document.hidden) {
      this.hiddenAt = Date.now();
      this.snapshot();
    }
    else if (this.hiddenAt) {
      const gap = Math.max(0, Date.now() - this.hiddenAt) / 1000;
      this.hiddenAt = 0;
      if (gap > 0) this.handle(this.round.tick(gap));
    }
  };

  constructor(opts: ListOptions = {}) {
    super();
    this.opts = opts;
  }

  /** A column with plenty of answers on the letter (city and name always qualify). */
  private pick(): { letter: string; category: CategoryId } {
    const rng = this.game.rng;
    if (this.opts.daily) {
      // The letter of card 1 as it was saved; the columns of the ladder of that date.
      const ladder = dailyLadder(this.opts.daily.day);
      const letter = progress.days[this.opts.daily.day]?.letter ?? ladder.letter;
      return { letter, category: ladder.lists[this.opts.daily.index] };
    }
    const askedLetter = (this.opts.letter ?? params.get('letter') ?? '').toLocaleUpperCase('pl');
    const askedCat = this.opts.category ?? (params.get('cat') as CategoryId | null);
    const letter = askedLetter && DAILY_LETTERS.includes(askedLetter) ? askedLetter : rng.pick(DAILY_LETTERS);
    if (askedCat && CATEGORIES.includes(askedCat)) return { letter, category: askedCat };
    const rich = CATEGORIES.filter((c) => new LetterIndex(c, letter, this.dicts[c]).answers.length >= LIST_MIN_ANSWERS);
    return { letter, category: rng.pick(rich.length ? rich : (['city', 'name'] as CategoryId[])) };
  }

  override async enter(): Promise<void> {
    this.dicts = await loadDicts();
    this.sfx = sfx(this.game.sound);
    const res = this.game.pixelRatio;
    const { letter, category } = this.pick();
    this.category = category;
    const seconds = Number(params.get('time')) || undefined;
    this.round = new ListRound(letter, new LetterIndex(category, letter, this.dicts[category]), seconds ? { seconds } : {});
    if (this.opts.daily && !this.startDaily()) {
      // Not this card's turn (already played, or card 1 first): back to the menu. The scene stays empty, so
      // resize and update must not touch what was never built.
      this.inert = true;
      this.game.markReady();
      this.timers.after(0, () => void this.toMenu());
      return;
    }

    this.wordsArea.addChild(this.words);
    // An empty sheet: a pen doodle and one line on what to do; both go with the first word.
    this.empty = new Container();
    const doodle = artSprite('empty-list', 330);
    if (doodle) {
      doodle.alpha = 0.9;
      this.empty.addChild(doodle);
    }
    const emptyText = text(tr('listEmptyHint'), 30, C.muted, this.game.pixelRatio, { fontWeight: '700', align: 'center', wordWrap: true, wordWrapWidth: 520 });
    emptyText.anchor.set(0.5, 0);
    emptyText.y = doodle ? doodle.height / 2 + 12 : 0;
    this.empty.addChild(emptyText);
    this.empty.visible = this.round.words.length === 0;
    this.addChild(this.paper, this.empty, this.wordsArea, this.header);
    // Header: letter tile, "City on K", clock, count and Finish.
    this.tile = new Container();
    const tileText = text(letter, 76, C.ink, res, { fontWeight: '700' });
    tileText.anchor.set(0.5);
    this.tile.addChild(sketchTile(new Graphics(), 104), tileText);
    this.tile.rotation = -0.04;
    this.title = text(tr('listTitle', { cat: tr(`cat_${category}`), letter }), 40, C.ink, res, { fontWeight: '700' });
    fitText(this.title, 440);
    this.timerText = text('60', 48, C.ink, res, { fontWeight: '800' });
    this.timerText.anchor.set(1, 0);
    this.countText = text(this.countLabel(), 34, C.ink, res, { fontWeight: '800' });
    this.finishBtn = button(tr('finish'), res, () => this.onFinish(), { width: 200, height: 88, color: '#e4e8ef', textColor: '#24324a', fontSize: 30 });
    // "Back" only asks "are you sure?": a second one pressed by habit must not end the sheet.
    this.on('back', () => (this.result ? void this.toMenu() : this.finishArmed || this.onFinish()));
    this.header.addChild(this.tile, this.title, this.timerBar, this.timerFrame, this.timerText, this.countText, this.finishBtn);

    // The input line: what is being typed, a caret, the prefix dots and the pencil-circled "unknown".
    this.field = text(letter, 64, C.ink, res, { fontWeight: '700' });
    this.field.anchor.set(0, 0.5);
    this.dots = text('• • •', 34, C.accent, res);
    this.dots.anchor.set(0, 0.5);
    this.caret.rect(0, -30, 5, 60).fill({ color: C.accent });
    this.unknown = new Container();
    const unknownText = text(tr('unknown'), 30, C.muted, res, { fontWeight: '700' });
    unknownText.anchor.set(0.5);
    this.unknown.addChild(sketchEllipse(new Graphics(), 0, 2, unknownText.width / 2 + 22, 30, { seed: 61, color: C.muted, width: 3, amp: 2 }), unknownText);
    this.dupNote = text(tr('listDuplicate'), 30, C.danger, res, { fontWeight: '800' });
    this.dupNote.anchor.set(0, 0.5);
    this.dupNote.visible = false;
    this.addChild(this.fieldLine, this.field, this.caret, this.dots, this.unknown, this.dupNote);

    this.keyboard = new Keyboard(this.tweens, this.timers, res);
    this.keyboard.onKey = (action) => this.onKey(action);
    this.addChild(this.keyboard);

    inkDot ??= dotTexture(this.game.app.renderer, 10);
    this.particles = new Particles(inkDot, this.game.rng);
    this.addChild(this.particles.view);
    this.shaker = new Shaker(this.words, this.game.rng);
    this.shaker.maxOffset = 10;

    this.banner = new Container();
    this.bannerText = text('', 88, C.ink, res, { fontWeight: '800' });
    this.bannerText.anchor.set(0.5);
    this.banner.addChild(this.bannerNote, this.bannerText);
    this.banner.rotation = -0.03;
    this.banner.visible = false;
    this.addChild(this.banner);

    if (params.has('diag')) {
      this.diag = text('', 20, C.muted, res, { fontWeight: '500' });
      this.addChild(this.diag);
    }

    document.addEventListener('visibilitychange', this.onVisibility);
    popIn(this.tweens, this.tile, 0.4, 0.05);
    // Words of a resumed card come back without fanfare.
    this.round.words.forEach((_, i) => {
      const v = this.wordView(i);
      this.wordViews.push(v);
      this.words.addChild(v);
    });
    this.timers.after(0.5, () => {
      this.sfx.drumLand();
      haptics.heavy();
      this.showBanner(tr(this.resumed ? 'resumed' : 'go'), 0.7);
      this.round.start();
      // A card whose minute ran out while the app was closed ends at once with its words.
      if (this.resumed && this.round.timeLeft <= 0) this.handle(this.round.quit());
      this.refresh();
    });
    this.refresh();
    this.game.markReady();
  }

  override exit(): void {
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  override resize(view: View): void {
    if (this.inert) return;
    this.view = view;
    const w = view.width;
    const top = view.safe.top + 16;
    this.paper.layout(w, view.height);
    this.keyboard.layout(w);
    this.keyboard.y = view.height - view.safe.bottom - this.keyboard.totalHeight;
    this.header.position.set(0, top);
    this.tile.position.set(40 + 52, 60);
    this.title.position.set(170, 4);
    this.timerText.position.set(w - 32, 42);
    this.countText.position.set(170, 110);
    this.finishBtn.position.set(w - 132, 160);
    this.timerKey = '';
    this.drawTimer();
    const fy = top + FIELD_Y;
    this.field.position.set(48, fy);
    this.fieldLine.clear();
    sketchLine(this.fieldLine, 36, fy + 44, w - 36, fy + 40, { seed: 141, color: C.accent, width: 4, amp: 2 });
    this.wordsArea.position.set(48, top + WORDS_TOP);
    this.layoutWords();
    this.banner.position.set(w / 2, (top + WORDS_TOP + this.keyboard.y) / 2);
    this.empty.position.set(w / 2, (top + WORDS_TOP + this.keyboard.y) / 2 - 60);
    this.diag?.position.set(48, this.keyboard.y - 30);
    this.result?.position.set(0, this.keyboard.y);
    this.refresh();
  }

  private countLabel(): string {
    return `${trCount('listWords', this.round?.words.length ?? 0)} · ${tr('score', { v: this.round?.score ?? 0 })}`;
  }

  private drawTimer(): void {
    if (!this.view) return;
    const w = this.view.width;
    const x = 170;
    const barW = w - x - 140;
    const t = this.round.timeLeft / this.round.rules.seconds;
    const fill = Math.round(Math.max(30, barW * t));
    const danger = this.round.timeLeft <= 10;
    const key = `${fill}:${Math.ceil(this.round.timeLeft)}:${w}`;
    if (key === this.timerKey) return;
    if (!this.timerKey.endsWith(`:${w}`)) sketchRect(this.timerFrame.clear(), x, 66, barW, 30, { seed: 43, r: 12, width: 3, amp: 1.8 });
    this.timerKey = key;
    this.timerBar.clear();
    sketchFill(this.timerBar, x + 3, 69, fill - 6, 24, { seed: 41, color: danger ? C.danger : C.accent, r: 10, dx: 0, dy: 0, amp: 1.5 });
    this.timerText.text = String(Math.ceil(this.round.timeLeft));
    this.timerText.style.fill = danger ? C.danger : C.ink;
  }

  /**
   * Stamped words flow in rows under the field. When they would reach the keyboard, the block shrinks and the rows
   * wrap again at the wider width that the smaller scale gives, so the whole width is used.
   */
  private layoutWords(): void {
    if (!this.view) return;
    const width = this.view.width - 88;
    const room = this.keyboard.y - this.wordsArea.y - 16;
    const lineH = 66;
    const flow = (scale: number): number => {
      let x = 0;
      let y = 0;
      for (const v of this.wordViews) {
        const vw = v.width / (v.scale.x || 1);
        if (x + vw > width / scale && x > 0) {
          x = 0;
          y += lineH;
        }
        v.position.set(x, y);
        x += vw + 26;
      }
      return (y + lineH) * scale;
    };
    let scale = 1;
    while (flow(scale) > room && scale > 0.45) scale -= 0.05;
    this.words.scale.set(scale);
  }

  private wordView(i: number): Container {
    const word = this.round.words[i]!;
    const res = this.game.pixelRatio;
    const level = stampLevel(word.answer.rarity);
    const v = new Container();
    const name = text(word.answer.name, 40, C.ink, res, { fontWeight: '700' });
    name.position.set(0, 0);
    // Points as a small note in the stamp's ink, readable even when the list shrinks.
    const pts = text(tr('pts', { v: word.points }), 26, C.stampInk[level], res, { fontWeight: '800' });
    pts.position.set(name.width + 4, -6);
    v.addChild(name, pts);
    return v;
  }

  private refresh(): void {
    const r = this.round;

    this.field.text = r.typed;
    this.field.style.fill = r.status === 'unknown' ? C.muted : C.ink;
    fitText(this.field, (this.view?.width ?? 720) - 300);
    const end = this.field.x + this.field.width;
    this.caret.visible = r.running;
    this.caret.position.set(end + 6, this.field.y);
    this.dots.visible = r.status === 'waiting';
    this.dots.position.set(end + 18, this.field.y);
    this.unknown.visible = r.status === 'unknown';
    this.unknown.position.set(Math.min(end + 110, (this.view?.width ?? 720) - 110), this.field.y);
    this.dupNote.position.set(end + 24, this.field.y);
    this.countText.text = this.countLabel();
    fitText(this.countText, 290);
  }

  private onKey(action: KeyAction): void {
    if (!this.round.running) return;
    if (this.keyHaptic) haptics.tap();
    if (action.kind === 'back') {
      this.sfx.back();
      this.handle(this.round.backspace());
    } else if (action.kind === 'done') {
      this.sfx.key(0.7);
      this.handle(this.round.done());
    } else {
      this.sfx.key(0.9 + this.game.rng.next() * 0.25);
      this.handle(this.round.type(action.ch));
    }
    this.refresh();
  }

  private handle(events: ListEvent[]): void {
    for (const e of events) {
      if (e.type === 'stamp') this.onStamp(e.index);
      else if (e.type === 'unstamp') this.onUnstamp(e.index);
      else if (e.type === 'duplicate') this.onDuplicate(e.index);
      else if (e.type === 'unknown') this.onUnknown();
      else if (e.type === 'end') this.onEnd();
    }
    this.refresh();
  }

  private onStamp(i: number): void {
    this.snapshot();
    if (this.empty.visible && !this.emptyFading) {
      this.emptyFading = true;
      this.tweens.killOf(this.empty);
      this.tweens.to(this.empty, { alpha: 0 }, { duration: 0.25 });
      this.timers.after(0.26, () => (this.empty.visible = this.round.words.length === 0));
    }
    const word = this.round.words[i]!;
    const level = stampLevel(word.answer.rarity);
    const v = this.wordView(i);
    this.wordViews.push(v);
    this.words.addChild(v);
    this.layoutWords();
    v.alpha = 0;
    v.scale.set(1.6);
    this.tweens.to(v, { alpha: 1 }, { duration: 0.1 });
    this.tweens.to(v.scale, { x: 1, y: 1 }, { duration: 0.16, ease: 'quadIn' }).done.then(() => {
      if (v.destroyed) return;
      const s = this.words.scale.x;
      this.particles.burst(this.wordsArea.x + (v.x + v.width / 2) * s, this.wordsArea.y + (v.y + 26) * s, {
        count: 8 + level * 6,
        speed: [140, 320 + level * 120],
        life: [0.25, 0.5],
        scale: [0.4, 1],
        drag: 3.5,
        colors: [C.stamps[level], C.ink],
      });
    });
    // A quick run of stamps sounds fuller, like a streak (pitch climbs with the count).
    this.sfx.stamp(level);
    this.shaker.add(0.12 + level * 0.08);
    if (level === 2) haptics.success();
    else haptics.heavy();
    // The letter tile jumps with every stamp (the count keeps its fitted size next to Finish).
    this.tweens.killOf(this.tile.scale);
    this.tile.scale.set(1.15);
    this.tweens.to(this.tile.scale, { x: 1, y: 1 }, { duration: 0.25, ease: 'backOut' });
  }

  private onUnstamp(i: number): void {
    this.snapshot();
    const v = this.wordViews.splice(i, 1)[0];
    v?.destroy({ children: true });
    this.layoutWords();
  }

  /** A word that is already on the list: the old one flashes, the field clears. */
  private onDuplicate(i: number): void {
    const v = this.wordViews[i];
    this.sfx.unknown();
    haptics.tap();
    // "Already there" next to the field for a moment, and the word on the list jumps.
    this.dupNote.visible = true;
    this.dupNote.alpha = 1;
    this.tweens.killOf(this.dupNote);
    this.tweens.to(this.dupNote, { alpha: 0 }, { duration: 0.4, delay: 0.7 });
    if (!v) return;
    this.tweens.killOf(v.scale);
    v.scale.set(1.35);
    this.tweens.to(v.scale, { x: 1, y: 1 }, { duration: 0.45, ease: 'elasticOut' });
  }

  private onUnknown(): void {
    this.sfx.unknown();
    haptics.error();
    const x0 = 48;
    this.tweens.killOf(this.field);
    this.field.x = x0 + 12;
    this.tweens.to(this.field, { x: x0 }, { duration: 0.3, ease: 'elasticOut' });
  }

  private onFinish(): void {
    if (!this.round.running) return;
    if (!this.finishArmed) {
      this.finishArmed = true;
      this.finishBtn.setLabel(tr('finishConfirm'));
      this.timers.after(2.5, () => {
        this.finishArmed = false;
        if (!this.finishBtn.destroyed) this.finishBtn.setLabel(tr('finish'));
      });
      return;
    }
    this.quitting = true;
    this.handle(this.round.quit());
  }

  private onEnd(): void {
    // The sheet is over: the hint on what to do goes away with the result.
    this.empty.visible = false;
    // The clock is drawn only while the sheet runs: show its final state (0 at the buzzer, not the last "1").
    this.drawTimer();
    this.sfx.end();
    haptics.heavy();
    this.finishBtn.visible = false;
    this.dupNote.visible = false;
    this.showBanner(tr(this.quitting ? 'finished' : 'timeUp'), 1.0);
    // The prototype's only goal: beat your best sheet.
    this.newBest = this.round.words.length > progress.listBest;
    if (this.newBest) progress.listBest = this.round.words.length;
    const d = this.opts.daily;
    if (d) finishList(progress, d.day, d.index, this.names(), this.round.score, gradeOf);
    const tasks = listTasks(this.round.words.map((w) => ({ name: w.answer.name, rarity: w.answer.rarity })), d?.day);
    const grade = d ? progress.days[d.day]?.grade : undefined;
    trackList(this.round, this.round.index.category, {
      ...(d ? { card: d.index + 2, ...(grade ? { grade } : {}) } : {}),
      quit: this.quitting,
      ...(tasks.length ? { tasks } : {}),
    });
    persist();
    this.timers.after(1.2, () => this.showResult());
    showTaskNote(this, tasks, 2);
  }

  /** The result replaces the keyboard: count, points, a few popular words not typed, again or menu. */
  private showResult(): void {
    if (!this.view) return;
    const res = this.game.pixelRatio;
    const w = this.view.width;
    const h = this.view.height - this.keyboard.y;
    this.keyboard.visible = false;
    this.caret.visible = false;
    const box = new Container();
    box.addChild(new Graphics().rect(0, 0, w, h).fill({ color: C.keyboardBg }));
    sketchLine(box.addChild(new Graphics()), 0, 2, w, 2, { seed: 97, color: C.ink, width: 3, alpha: 0.5, amp: 1.5 });
    const total = text(this.countLabel(), 46, C.accent, res, { fontWeight: '800' });
    total.anchor.set(0.5, 0);
    total.position.set(w / 2, 24);
    const typed = new Set(this.round.words.map((x) => answerKey(x.answer.name)));
    const missed = this.round.index.answers.filter((a) => !typed.has(answerKey(a.name)) && !this.round.isTaken(a)).slice(0, 4).map((a) => a.name);
    const could = text(missed.length ? tr('listMissed', { list: missed.join(', ') }) : ' ', 26, C.muted, res, {
      fontWeight: '600',
      wordWrap: true,
      wordWrapWidth: w - 96,
      align: 'center',
    });
    could.anchor.set(0.5, 0);
    could.position.set(w / 2, 132);
    const best = text(this.resultLine(), 30, this.newBest && !this.opts.daily ? 0xc25a14 : C.ink, res, { fontWeight: '800' });
    best.anchor.set(0.5, 0);
    best.position.set(w / 2, 84);
    fitText(best, w - 80);
    const wide = this.opts.daily?.index === 0;
    const again = button(this.againLabel(), res, () => void this.again(), { width: wide ? 430 : 300, height: 96, fontSize: 32 });
    const menu = button(tr('menu'), res, () => void this.toMenu(), { width: wide ? 180 : 240, height: 96, color: '#e4e8ef', textColor: '#24324a', fontSize: 34 });
    const by = Math.min(h - 70 - this.view.safe.bottom, 132 + could.height + 80);
    again.position.set(wide ? w / 2 - 100 : w / 2 - 140, by);
    menu.position.set(wide ? w / 2 + 230 : w / 2 + 160, by);
    box.addChild(total, best, could, again, menu);
    box.position.set(0, this.keyboard.y);
    this.result = box;
    this.addChild(box);
  }

  /** Under the count: the list record (free sheet), the day so far (card 2) or the grade of the day (card 3). */
  private resultLine(): string {
    const d = this.opts.daily;
    const day = d ? progress.days[d.day] : undefined;
    if (!d || !day) return this.newBest ? tr('listNewBest') : tr('listBest', { n: progress.listBest });
    const total = dayTotal(day);
    if (d.index === 1 && day.grade) return `${tr('gradeDay', { letter: day.letter, grade: day.grade, name: tr(`gradeName_${day.grade}`) })} · ${tr('dayTotal', { v: total })}`;
    if (!day.par) return tr('dayTotal', { v: total });
    const next = toNextGrade(total, day.par);
    return next ? `${tr('dayTotal', { v: total })} · ${tr('toNext', { grade: tr(`gradeTo_${next.grade}`), v: next.points })}` : tr('dayTotal', { v: total });
  }

  private againLabel(): string {
    const d = this.opts.daily;
    if (!d) return tr('listAgain');
    if (d.index === 0) {
      const ladder = dailyLadder(d.day);
      return tr('listCard3', { cat: tr(`cat_${ladder.lists[1]}`), letter: ladder.letter });
    }
    return tr('share');
  }

  private async again(): Promise<void> {
    const d = this.opts.daily;
    if (d?.index === 1) {
      // The last card: share the day (letter, stamps, lists, grade), never the answers.
      const result = progress.days[d.day];
      if (!result) return;
      this.sfx.share();
      // The streak counts only with a stamp on card 1, as on the card 1 summary.
      const streak = result.levels.some((l) => l >= 0) ? currentStreak(progress, d.day) : 0;
      track('share', { w: 'day', from: 'list' });
      void shareResult(this.game, result, d.day, streak).catch(() => undefined);
      return;
    }
    const next = d ? new ListScene({ daily: { day: d.day, index: 1 } }) : new ListScene();
    await this.game.scenes.go(next, { fade: 0.2, color: 0xfffdf7 });
  }

  private async toMenu(): Promise<void> {
    const { MenuScene } = await import('./menu.ts');
    await this.game.scenes.go(new MenuScene(), { fade: 0.2, color: 0xfffdf7 });
  }

  private showBanner(value: string, seconds: number): void {
    this.bannerText.text = value;
    fitText(this.bannerText, 560);
    const bw = this.bannerText.width + 90;
    const bh = this.bannerText.height + 50;
    this.bannerNote.clear();
    sketchFill(this.bannerNote, -bw / 2, -bh / 2, bw, bh, { seed: 133, color: 0xffd84a, r: 22, dx: 8, dy: 8, amp: 3 });
    sketchFill(this.bannerNote, -bw / 2, -bh / 2, bw, bh, { seed: 131, color: C.paper, r: 22, dx: 0, dy: 0, amp: 2 });
    sketchRect(this.bannerNote, -bw / 2, -bh / 2, bw, bh, { seed: 131, r: 22, width: 5 });
    this.banner.visible = true;
    this.banner.alpha = 1;
    this.banner.scale.set(0.4);
    this.tweens.killOf(this.banner.scale);
    this.tweens.to(this.banner.scale, { x: 1, y: 1 }, { duration: 0.3, ease: 'backOut' });
    this.timers.after(seconds, () => {
      this.tweens.to(this.banner, { alpha: 0 }, { duration: 0.2 });
    });
  }

  override update(dt: number): void {
    if (this.inert) return;
    const events = this.round.tick(dt);
    if (events.length) this.handle(events);
    this.particles.update(dt);
    this.shaker.update(dt);
    this.caretTime += dt;
    this.caret.alpha = Math.floor(this.caretTime * 2.2) % 2 === 0 ? 1 : 0.15;
    if (this.dots.visible) this.dots.alpha = 0.4 + 0.6 * Math.abs(Math.sin(this.caretTime * 6));
    if (this.round.running) {
      this.drawTimer();
      const second = Math.ceil(this.round.timeLeft);
      if (second !== this.lastSecond) {
        this.lastSecond = second;
        if (second <= 10 && second > 0) {
          this.sfx.warn();
          this.tweens.killOf(this.timerText.scale);
          this.timerText.scale.set(1.3);
          this.tweens.to(this.timerText.scale, { x: 1, y: 1 }, { duration: 0.3, ease: 'backOut' });
        }
      }
    }
    if (this.diag) {
      const s = this.round.stats;
      const cps = s.elapsed > 0 ? (s.keys / s.elapsed).toFixed(1) : '0';
      this.diag.text = `words ${this.round.words.length}  keys ${s.keys}  back ${s.backspaces}  dup ${s.duplicates}  unknown ${s.unknowns}  carried ${s.carried}  done ${s.doneKeys}  ${cps}/s`;
    }
  }
}
