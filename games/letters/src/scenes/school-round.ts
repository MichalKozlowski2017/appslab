import { Container, Graphics, Rectangle, Sprite, type Text, type Texture } from 'pixi.js';
import { haptics, Rng } from '@appslab/core';
import { dotTexture, Particles, popIn, Scene, Shaker, type View } from '@appslab/kit2d';
import { type Dicts, loadDicts, params } from '../data.ts';
import { Keyboard, type KeyAction } from '../keyboard.ts';
import { pickSchoolRound } from '../sim/calendar.ts';
import { ALL_CATEGORIES, type CategoryId, isSpecial, LetterIndex, playableLetters, stampLevel } from '../sim/dictionary.ts';
import { tr } from '../sim/i18n.ts';
import { DRUM_ALPHABET } from '../sim/locales/keyboard-pl.ts';
import { type SheetEvent, SheetRound, sheetScore } from '../sim/sheet.ts';
import { ghostActivityAt, ghostSheetAt, type GhostStep, planSheetGhost, type SheetGhostStamp } from '../sim/ghost.ts';
import { duelOutcome, ghostProfileOf, recordDuel, startDuel } from '../sim/school.ts';
import { type Sfx, sfx } from '../sfx.ts';
import { persist, progress, saveSheet } from '../state.ts';
import { art, Paper } from '../art.ts';
import { introSeen, markIntro } from '../intro.ts';
import { RivalBubble, type RivalMood } from '../rival-ui.ts';
import { button, C, fitText, text, type UiButton as Button } from '../ui.ts';
import { sketchEllipse, sketchFill, sketchRect, sketchStamp, sketchTile } from '../sketch.ts';
import { trackSheet } from '../stats.ts';

/**
 * The School on the open sheet (owner, 2026-12-01): four columns on one letter, as many words in each as you know,
 * the whole minute, against the opponent of your class who plays the same sheet next to you.
 */

let inkDot: Texture | null = null;

interface Row {
  view: Container;
  bg: Graphics;
  label: Text;
  /** The gold marker stroke under the name of a special column (empty otherwise). */
  marker: Graphics;
  /** The column's words and the field, in one line that slides left when it gets longer than the row. */
  line: Container;
  lineMask: Graphics;
  words: Container[];
  /** "+3" before the line when its first words do not fit. */
  more: Text;
  field: Text;
  caret: Graphics;
  dots: Text;
  unknown: Container;
  dupNote: Text;
  /** The first word's big stamp at the right edge. */
  stamp: Container;
  stampPlate: Graphics;
  stampArt: Sprite;
  stampText: Text;
  /** The opponent's progress in this column: a pencil stamp and its word count. */
  ghostMark: Container;
  ghostCount: Text;
  height: number;
}

const FIELD_X = 48;
const STAMP_R = 44;
const WORD_SIZE = 38;
/** Extra words are a size smaller: the line holds more of them. */
const EXTRA_SIZE = 31;
const FIELD_SIZE = 46;
const WORD_GAP = 20;
/** Room for the opponent's points between its face and the Finish button. */
const GHOST_LABEL_W = 250;
/** A small Finish button with air above (the timer) and below (the first row); its touch area still reaches 88 (sketch.ts adds 10 each way). */
const FINISH_W = 168;
const FINISH_H = 68;
/** Marker colour under the name of a special column. */
const SPECIAL_MARKER = 0xffd84a;

export class SchoolRoundScene extends Scene {
  readonly id = 'school';
  private dicts!: Dicts;
  private sheet!: SheetRound;
  private sfx!: Sfx;
  private letter = '';
  private readonly paper = new Paper();
  private readonly notebook = new Container();
  private readonly header = new Container();
  private drum!: Container;
  private drumText!: Text;
  private readonly drumPlate = new Graphics();
  private readonly timerBar = new Graphics();
  private readonly timerFrame = new Graphics();
  private timerFrameW = 0;
  private timerKey = '';
  private timerText!: Text;
  private scoreText!: Text;
  private ghostLabel!: Text;
  private finishBtn!: Button;
  private finishArmed = false;
  private banner!: Container;
  private bannerText!: Text;
  private readonly bannerNote = new Graphics();
  private bannerFade: (() => void) | null = null;
  private rows: Row[] = [];
  private keyboard!: Keyboard;
  private particles!: Particles;
  private shaker!: Shaker;
  private view: View | null = null;
  private landed = false;
  private caretTime = 0;
  private lastSecond = -1;
  private ghost: SheetGhostStamp[] = [];
  /** Opponent stamps already shown (they come in time order). */
  private ghostShown = 0;
  /** The opponent's points on screen now. */
  private ghostScoreShown = 0;
  /** Every go of the opponent (blanks too), for its face and thought bubble. */
  private ghostSteps: GhostStep[] = [];
  private stepsDone = 0;
  private bubble!: RivalBubble;
  /** Column the bubble stands over (-1: hidden). */
  private bubbleColumn = -1;
  private bubbleKey = '';
  /** A face pulled at an event (a word, a blank, your gold stamp) holds until this time, then the activity shows. */
  private moodUntil = 0;
  private sceneTime = 0;
  private ghostLeads = false;
  /** After Finish: the opponent's clock runs fast to the end of its minute, then `done`. */
  private playout: { at: number; speed: number; done: () => void } | null = null;
  private playoutLeft: number | null = null;
  private diag: Text | null = null;
  private hiddenAt = 0;
  private readonly keyHaptic = params.get('keyhaptic') !== '0' && progress.settings.keyHaptics;
  private readonly onVisibility = () => {
    // The clock runs on while the app is hidden: the game loop pauses, so add the gap now (wall clock, code-12/22).
    if (document.hidden) this.hiddenAt = Date.now();
    else if (this.hiddenAt) {
      const gap = Math.max(0, Date.now() - this.hiddenAt) / 1000;
      this.hiddenAt = 0;
      if (gap > 0) this.handle(this.sheet.tick(gap));
    }
  };

  override async enter(): Promise<void> {
    this.dicts = await loadDicts();
    this.sfx = sfx(this.game.sound);
    const res = this.game.pixelRatio;
    const forced = params.get('letter')?.toLocaleUpperCase('pl');
    const asked = (params.get('cats') ?? '').split(',').filter((c): c is CategoryId => ALL_CATEGORIES.includes(c as CategoryId));
    // ?special=1 forces a special column, ?special=0 turns it off (playtests).
    const special = params.get('special');
    const setup = pickSchoolRound(this.game.rng, DRUM_ALPHABET, this.dicts, special === '1' ? 1 : special === '0' ? 0 : undefined, undefined, progress.school.recent);
    const categories = asked.length === 4 ? asked : setup.categories;
    const playable = playableLetters(DRUM_ALPHABET, this.dicts, categories);
    this.letter = forced && playable.includes(forced) ? forced : asked.length === 4 ? this.game.rng.pick(playable) : setup.letter;
    const seconds = Number(params.get('time')) || undefined;
    const indexes = categories.map((c) => new LetterIndex(c, this.letter, this.dicts[c]));
    this.sheet = new SheetRound(this.letter, indexes, seconds ? { seconds } : {});
    // The opponent of the player's class, from its own RNG (one draw from game.rng).
    const ghostRng = new Rng(this.game.rng.int(1, 2 ** 31 - 1));
    const plan = planSheetGhost(indexes, ghostRng, ghostProfileOf(progress.school.level), this.sheet.rules.seconds);
    this.ghost = plan.stamps;
    this.ghostSteps = plan.steps;
    // Saved before the round: a killed app settles this duel as lost next time (no streak kept by quitting).
    startDuel(progress.school, this.letter);
    persist();

    this.addChild(this.paper, this.notebook, this.header);
    this.buildHeader(res);
    this.rows = categories.map((c, i) => this.buildRow(i, tr(`cat_${c}`), res, isSpecial(c)));
    this.bubble = new RivalBubble(res);
    this.bubble.visible = false;
    this.notebook.addChild(this.bubble);
    this.keyboard = new Keyboard(this.tweens, this.timers, res);
    this.keyboard.onKey = (action) => this.onKey(action);
    this.addChild(this.keyboard);

    inkDot ??= dotTexture(this.game.app.renderer, 10);
    this.particles = new Particles(inkDot, this.game.rng);
    this.addChild(this.particles.view);
    this.shaker = new Shaker(this.notebook, this.game.rng);
    this.shaker.maxOffset = 12;

    this.banner = new Container();
    this.bannerText = text('', 80, C.ink, res, { fontWeight: '800' });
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
    this.spinDrum(playable);
    this.game.markReady();
  }

  override exit(): void {
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  // Layout

  override resize(view: View): void {
    this.view = view;
    const w = view.width;
    const top = view.safe.top + 16;
    this.keyboard.layout(w);
    this.keyboard.y = view.height - view.safe.bottom - this.keyboard.totalHeight;
    this.paper.layout(w, view.height);
    this.header.position.set(0, top);
    this.drum.position.set(40 + 75, 75);
    this.timerText.position.set(w - 32, 8);
    this.scoreText.position.set(220, 96);
    this.ghostLabel.position.set(222, 140);
    this.finishBtn.position.set(w - 32 - FINISH_W / 2, 124);
    this.drawTimer();
    const rowsTop = top + 176;
    const rowsBottom = this.keyboard.y - 12;
    const rowH = Math.max(96, Math.min(170, (rowsBottom - rowsTop) / this.rows.length));
    this.rows.forEach((row, i) => {
      row.view.position.set(0, rowsTop + i * rowH);
      row.height = rowH;
      row.view.hitArea = new Rectangle(0, 0, w, rowH);
      row.label.position.set(48, 6);
      row.marker.position.copyFrom(row.label.position);
      row.ghostMark.position.set(row.label.x + row.label.width + 26, row.label.y + 14);
      row.stamp.position.set(w - 78, rowH * 0.55);
      row.lineMask.clear().rect(FIELD_X - 6, 36, this.lineRoom() + 12, rowH - 38).fill({ color: 0xffffff });
      row.line.y = rowH * 0.62;
      this.refreshRow(i);
    });
    // The robot stays with its column when the rows move (rotation, a late safe area).
    if (this.bubbleColumn >= 0) {
      this.tweens.killOf(this.bubble);
      this.bubble.position.copyFrom(this.bubbleSpot(this.bubbleColumn));
      this.bubble.alpha = 1;
    }
    this.banner.position.set(w / 2, (rowsTop + rowsBottom) / 2);
    this.diag?.position.set(48, view.height - view.safe.bottom - this.keyboard.totalHeight - 34);
  }

  /** Width of a row's line of words: up to the first word's stamp. */
  private lineRoom(): number {
    return (this.view?.width ?? 720) - FIELD_X - 140;
  }

  private buildHeader(res: number): void {
    this.drum = new Container();
    const tile = art('drum');
    if (tile) {
      const sprite = new Sprite(tile);
      sprite.anchor.set(0.5);
      sprite.scale.set(176 / tile.width);
      this.drum.addChild(sprite);
    } else {
      sketchTile(this.drumPlate, 146);
      this.drum.rotation = -0.04;
    }
    this.drumText = text('?', 104, tile ? 0xffffff : C.ink, res, { fontWeight: '700' });
    this.drumText.anchor.set(0.5, tile ? 0.52 : 0.5);
    this.drum.addChild(this.drumPlate, this.drumText);
    this.timerText = text('', 64, C.ink, res, { fontWeight: '800' });
    this.timerText.anchor.set(1, 0);
    this.scoreText = text(tr('score', { v: 0 }), 40, C.muted, res, { fontWeight: '700' });
    this.ghostLabel = text(tr('ghostPoints', { v: 0 }), 28, C.muted, res, { fontWeight: '800' });
    fitText(this.ghostLabel, GHOST_LABEL_W);

    this.finishBtn = button(tr('finish'), res, () => this.onFinish(), { width: FINISH_W, height: FINISH_H, color: '#e4e8ef', textColor: '#24324a', fontSize: 27 });
    // "Back" only asks "are you sure?": a second one pressed by habit must not end the round.
    this.on('back', () => this.finishArmed || this.onFinish());
    this.header.addChild(this.drum, this.timerBar, this.timerFrame, this.timerText, this.scoreText, this.ghostLabel, this.finishBtn);
  }

  private drawTimer(): void {
    if (!this.view) return;
    const timeLeft = this.playoutLeft ?? this.sheet.timeLeft;
    const w = this.view.width;
    const x = 220;
    const barW = w - x - 140;
    const danger = timeLeft <= 10;
    const fill = Math.round(Math.max(34, (barW * timeLeft) / this.sheet.rules.seconds));
    const key = `${fill}:${Math.ceil(timeLeft)}:${w}`;
    if (key === this.timerKey) return;
    this.timerKey = key;
    this.timerBar.clear();
    sketchFill(this.timerBar, x + 3, 29, fill - 6, 28, { seed: 41, color: danger ? C.danger : C.accent, r: 12, dx: 0, dy: 0, amp: 1.5 });
    if (barW !== this.timerFrameW) {
      this.timerFrameW = barW;
      sketchRect(this.timerFrame.clear(), x, 26, barW, 34, { seed: 43, r: 14, width: 3, amp: 1.8 });
    }
    this.timerText.text = String(Math.ceil(timeLeft));
    this.timerText.style.fill = danger ? C.danger : C.ink;
  }

  private buildRow(i: number, label: string, res: number, special = false): Row {
    const view = new Container();
    const bg = new Graphics();
    // A special column: its name in ink on a gold marker stroke, with a star, so it reads as the bonus of the round.
    const labelText = text(special ? `★ ${label.toLocaleUpperCase('pl')}` : label.toLocaleUpperCase('pl'), 26, special ? C.ink : C.muted, res, {
      fontWeight: special ? '800' : '700',
      letterSpacing: 2,
    });
    const marker = new Graphics();
    if (special) sketchFill(marker, -8, 4, labelText.width + 16, labelText.height - 4, { seed: 70 + i, color: SPECIAL_MARKER, alpha: 0.6, r: 8, dx: 0, dy: 0, amp: 2 });
    const line = new Container();
    const lineMask = new Graphics();
    line.mask = lineMask;
    const field = text('', FIELD_SIZE, C.ink, res, { fontWeight: '700' });
    field.anchor.set(0, 0.5);
    const caret = new Graphics().rect(0, -26, 5, 52).fill({ color: C.accent });
    const dots = text('• • •', 30, C.accent, res);
    dots.anchor.set(0, 0.5);
    const unknown = new Container();
    const pillText = text(tr('unknown'), 26, C.muted, res, { fontWeight: '700' });
    pillText.anchor.set(0.5);
    unknown.addChild(sketchEllipse(new Graphics(), 0, 2, pillText.width / 2 + 18, 26, { seed: 60 + i, color: C.muted, width: 3, amp: 2 }), pillText);
    unknown.visible = false;
    const dupNote = text(tr('listDuplicate'), 26, C.danger, res, { fontWeight: '700' });
    dupNote.anchor.set(0, 0.5);
    dupNote.visible = false;
    const more = text('', 30, C.muted, res, { fontWeight: '800' });
    more.anchor.set(0, 0.5);
    line.addChild(more, field, caret, dots, unknown, dupNote);
    const stamp = new Container();
    const stampPlate = new Graphics();
    const stampArt = new Sprite();
    stampArt.anchor.set(0.5);
    const stampText = text('', 30, C.ink, res, { fontWeight: '700' });
    stampText.anchor.set(0.5);
    stamp.addChild(stampPlate, stampArt, stampText);
    stamp.visible = false;
    const ghostMark = new Container();
    const ghostCount = text('', 22, C.muted, res, { fontWeight: '800' });
    ghostCount.anchor.set(0, 0.5);
    ghostCount.position.set(20, 0);
    ghostMark.addChild(sketchStamp(new Graphics(), 13, C.muted, 200 + i, 0.4), ghostCount);
    ghostMark.visible = false;
    view.addChild(bg, marker, labelText, ghostMark, lineMask, line, stamp);
    view.eventMode = 'static';
    view.on('pointerdown', () => {
      if (!this.sheet.running) return;
      const events = this.sheet.select(i);
      if (!events.length) return;
      this.sfx.key(0.6);
      haptics.tap();
      this.handle(events);
    });
    this.notebook.addChild(view);
    return { view, bg, marker, label: labelText, line, lineMask, words: [], more, field, caret, dots, unknown, dupNote, stamp, stampPlate, stampArt, stampText, ghostMark, ghostCount, height: 140 };
  }

  /** A stamped word in a row's line: the word, its points as a small note in the stamp's ink. */
  private wordView(column: number, index: number): Container {
    const res = this.game.pixelRatio;
    const word = this.sheet.columns[column]!.words[index]!;
    const level = stampLevel(word.answer.rarity);
    const v = new Container();
    const name = text(word.answer.name, index === 0 ? WORD_SIZE : EXTRA_SIZE, index === 0 ? C.ink : 0x3c4a63, res, { fontWeight: index === 0 ? '800' : '700' });
    name.anchor.set(0, 0.5);
    v.addChild(name);
    if (index > 0) {
      const pts = text(tr('pts', { v: this.sheet.pointsAt(column, index) }), 22, C.stampInk[level], res, { fontWeight: '800' });
      pts.anchor.set(0, 1);
      pts.position.set(name.width + 3, -4);
      v.addChild(pts);
    }
    return v;
  }

  private refreshRow(i: number): void {
    const row = this.rows[i]!;
    const col = this.sheet.columns[i]!;
    const w = this.view?.width ?? 720;
    const active = i === this.sheet.active && !this.sheet.ended && this.landed;
    row.bg.clear();
    if (active) sketchFill(row.bg, 36, 8, w - 48, row.height - 16, { seed: 50 + i, color: C.active, alpha: 0.9, r: 10, dx: 0, dy: 0, amp: 4 });
    row.bg.moveTo(30, row.height - 1).lineTo(w, row.height - 1).stroke({ color: C.faint, width: 2 });
    // The field: the word being typed in the active column; in an empty column the letter, waiting.
    const showField = this.landed && (active || col.words.length === 0);
    row.field.visible = showField;
    row.field.text = active ? col.typed : this.letter;
    row.field.style.fill = !active ? C.faint : col.status === 'unknown' ? C.muted : C.ink;
    row.unknown.visible = active && col.status === 'unknown';
    const fieldW = showField ? row.field.width + (row.unknown.visible ? row.unknown.width + 40 : 30) : 0;
    // The first word stays (the stamp belongs to the column it opened); the words after it hide from the oldest
    // when the line is full, and "+n" says how many.
    const room = this.lineRoom();
    // Widths at rest: a word that has just landed is still popping in at a larger scale.
    const wOf = (v: Container) => v.width / (v.scale.x || 1);
    const first = row.words[0] ? wOf(row.words[0]) + WORD_GAP : 0;
    const widthFrom = (from: number) => row.words.slice(from).reduce((t, v) => t + wOf(v) + WORD_GAP, 0);
    let hidden = 0;
    const moreW = (n: number) => (n ? (row.more.text = `+${n}`, row.more.width + WORD_GAP) : 0);
    while (1 + hidden < row.words.length && first + widthFrom(1 + hidden) + fieldW + moreW(hidden) > room) hidden++;
    row.more.visible = hidden > 0;
    row.more.text = `+${hidden}`;
    let x = 0;
    row.words.forEach((v, n) => {
      v.visible = n === 0 || n > hidden;
      if (!v.visible) return;
      v.x = x;
      x += wOf(v) + WORD_GAP;
      if (n === 0 && hidden) {
        row.more.x = x;
        x += row.more.width + WORD_GAP;
      }
    });
    row.field.x = x;
    const end = x + (showField ? row.field.width : -WORD_GAP);
    row.caret.visible = active;
    row.caret.position.set(end + 6, 0);
    row.dots.visible = active && col.status === 'waiting';
    row.dots.position.set(end + 18, 0);
    row.unknown.position.set(end + row.unknown.width / 2 + 20, 0);
    row.dupNote.position.set(end + 24, 0);
    // A single word longer than the row still slides so its end stays in view.
    row.line.x = FIELD_X - Math.max(0, end + 30 - room);
  }

  private refreshAll(): void {
    this.rows.forEach((_, i) => this.refreshRow(i));
    this.scoreText.text = tr('score', { v: this.sheet.score });
    this.refreshRace();
  }

  // Drum and start

  private spinDrum(playable: readonly string[]): void {
    let delay = 0.045;
    let elapsed = 0;
    let n = 0;
    const step = () => {
      n++;
      elapsed += delay;
      const last = elapsed > 1.35;
      this.drumText.text = last ? this.letter : this.game.rng.pick(playable);
      this.tweens.killOf(this.drumText.scale);
      this.drumText.scale.set(last ? 1.5 : 1.12);
      this.tweens.to(this.drumText.scale, { x: 1, y: 1 }, { duration: last ? 0.35 : 0.08, ease: last ? 'backOut' : 'quadOut' });
      if (last) {
        this.land();
        return;
      }
      this.sfx.drumTick(1 + (n % 2) * 0.12);
      delay *= 1.13;
      this.timers.after(delay, step);
    };
    this.timers.after(0.25, step);
  }

  private land(): void {
    this.sfx.drumLand();
    haptics.heavy();
    this.shaker.add(0.55);
    this.particles.burst(40 + 75, (this.view?.safe.top ?? 0) + 16 + 75, { count: 26, speed: [260, 620], life: [0.35, 0.7], scale: [0.6, 1.4], drag: 3, colors: [C.ink, C.accent, 0x9aa3b2] });
    this.landed = true;
    this.refreshAll();
    this.showBanner(tr('go'), 0.7);
    this.sheet.start();
    // The first special column ever: a note on what the star means, after "Start!", away from the keyboard.
    const special = this.sheet.categories.findIndex(isSpecial);
    if (special >= 0 && !introSeen('special')) {
      const cat = this.sheet.categories[special]!;
      this.timers.after(0.8, () => {
        markIntro('special');
        this.showSpecialNote(special, tr('specialNote', { cat: tr(`cat_${cat}`), examples: tr(`specialExamples_${cat}`) }));
      });
    }
  }

  /** A sticky note over the special row for a few seconds; taps go through it to the rows. */
  private showSpecialNote(row: number, value: string): void {
    const res = this.game.pixelRatio;
    const note = new Container();
    const t = text(value, 30, C.ink, res, { fontWeight: '700', wordWrap: true, wordWrapWidth: 520, align: 'center', lineHeight: 40 });
    t.anchor.set(0.5);
    const w = 580;
    const h = t.height + 44;
    const plate = new Graphics();
    sketchFill(plate, -w / 2, -h / 2, w, h, { seed: 141, color: SPECIAL_MARKER, r: 20, dx: 6, dy: 6, amp: 3 });
    sketchFill(plate, -w / 2, -h / 2, w, h, { seed: 142, color: C.paper, r: 20, dx: 0, dy: 0, amp: 2 });
    sketchRect(plate, -w / 2, -h / 2, w, h, { seed: 143, r: 20, width: 4 });
    note.addChild(plate, t);
    note.rotation = 0.02;
    note.eventMode = 'none';
    const target = this.rows[row]!;
    // Under the name of the special row (the star and the marker stay visible), never over the keyboard.
    const below = target.view.y + 48 + h / 2;
    // A short screen has no room under the name: then the note sits right above the special row.
    const y = below + h / 2 + 8 <= this.keyboard.y ? below : target.view.y - h / 2 + 6;
    note.position.set((this.view?.width ?? 720) / 2, y);
    this.addChild(note);
    void popIn(this.tweens, note, 0.35);
    this.timers.after(4.5, () => {
      if (note.destroyed) return;
      this.tweens.to(note, { alpha: 0 }, { duration: 0.25 });
      this.timers.after(0.26, () => note.destroy({ children: true }));
    });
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
    this.bannerFade?.();
    this.tweens.killOf(this.banner);
    this.tweens.killOf(this.banner.scale);
    this.tweens.to(this.banner.scale, { x: 1, y: 1 }, { duration: 0.3, ease: 'backOut' });
    this.bannerFade = this.timers.after(seconds, () => {
      this.tweens.to(this.banner, { alpha: 0 }, { duration: 0.2 });
    });
  }

  // Input and events

  private onKey(action: KeyAction): void {
    if (!this.sheet.running) return;
    if (this.keyHaptic) haptics.tap();
    if (action.kind === 'back') {
      this.sfx.back();
      this.handle(this.sheet.backspace());
    } else if (action.kind === 'done') {
      this.sfx.key(0.7);
      this.handle(this.sheet.done());
    } else {
      this.sfx.key(0.9 + this.game.rng.next() * 0.25);
      this.handle(this.sheet.type(action.ch));
    }
    this.refreshAll();
  }

  private handle(events: SheetEvent[]): void {
    for (const e of events) {
      if (e.type === 'stamp') this.onStamp(e.column, e.index);
      else if (e.type === 'unstamp') this.onUnstamp(e.column, e.index);
      else if (e.type === 'duplicate') this.onDuplicate(e.column, e.index);
      else if (e.type === 'unknown') this.onUnknown(e.column);
      else if (e.type === 'full') this.onFull();
      else if (e.type === 'end') this.onEnd(e.reason);
    }
    this.refreshAll();
  }

  private onStamp(column: number, index: number): void {
    const row = this.rows[column]!;
    const word = this.sheet.columns[column]!.words[index]!;
    const level = stampLevel(word.answer.rarity);
    const v = this.wordView(column, index);
    row.words.splice(index, 0, v);
    row.line.addChildAt(v, 0);
    this.refreshRow(column);
    v.alpha = 0;
    v.scale.set(1.5);
    this.tweens.to(v, { alpha: 1 }, { duration: 0.1 });
    this.tweens.to(v.scale, { x: 1, y: 1 }, { duration: 0.15, ease: 'quadIn' });
    if (index === 0) this.bigStamp(column, level, this.columnPoints(column));
    else {
      this.updateStamp(column);
      // An extra word: a lighter stamp, the points float up from it.
      const gx = row.line.x + v.x + v.width / 2;
      const gy = row.view.y + row.line.y;
      this.particles.burst(gx, gy, { count: 6 + level * 4, speed: [120, 280 + level * 80], life: [0.25, 0.45], scale: [0.4, 0.9], drag: 3.5, colors: [C.stamps[level], C.ink] });
      this.sfx.stamp(Math.min(level, 1));
      this.shaker.add(0.08 + level * 0.05);
      haptics.tap();
    }
    this.tweens.killOf(this.scoreText.scale);
    this.scoreText.scale.set(1.2);
    this.tweens.to(this.scoreText.scale, { x: 1, y: 1 }, { duration: 0.25, ease: 'backOut' });
    // A rare word of yours: the robot gapes.
    if (level === 2) this.react('shock', 1.1);
  }

  /** All the points of a column: what its big stamp shows. */
  private columnPoints(column: number): number {
    return this.sheet.columns[column]!.words.reduce((t, _w, n) => t + this.sheet.pointsAt(column, n), 0);
  }

  /** A word was added or taken back: the column's stamp shows its new total with a small jolt. */
  private updateStamp(column: number): void {
    const row = this.rows[column]!;
    if (!row.stamp.visible) return;
    const points = this.columnPoints(column);
    row.stampText.text = tr('pts', { v: points });
    row.stampText.style.fontSize = points >= 100 ? 25 : 30;
    this.tweens.killOf(row.stamp.scale);
    row.stamp.scale.set(1.18);
    this.tweens.to(row.stamp.scale, { x: 1, y: 1 }, { duration: 0.2, ease: 'backOut' });
  }

  /** The column's first word: the big rubber stamp at the right edge, as on the classic sheet. */
  private bigStamp(column: number, level: 0 | 1 | 2, points: number): void {
    const row = this.rows[column]!;
    const metal = art(level === 2 ? 'stamp-gold' : level === 1 ? 'stamp-silver' : 'stamp-bronze');
    row.stampPlate.clear();
    if (metal) {
      row.stampArt.texture = metal;
      row.stampArt.scale.set(((STAMP_R + 10) * 2) / metal.width);
      row.stampArt.visible = true;
      row.stampText.style.fill = 0xffffff;
      row.stampText.style.stroke = { color: C.ink, width: 6 };
    } else {
      row.stampArt.visible = false;
      sketchStamp(row.stampPlate, STAMP_R, C.stampInk[level], 80 + column * 3 + level);
      row.stampText.style.fill = C.stampInk[level];
      row.stampText.style.stroke = { color: C.stampInk[level], width: 0 };
    }
    row.stampText.text = tr('pts', { v: points });
    row.stampText.style.fontSize = points >= 100 ? 25 : 30;
    row.stamp.visible = true;
    row.stamp.alpha = 0;
    row.stamp.scale.set(2.4);
    row.stamp.rotation = -0.5;
    this.tweens.killOf(row.stamp.scale);
    this.tweens.to(row.stamp, { alpha: 1, rotation: -0.14 }, { duration: 0.12, ease: 'quadIn' });
    this.tweens.to(row.stamp.scale, { x: 1, y: 1 }, { duration: 0.12, ease: 'quadIn' }).done.then(() => {
      // killOf settles `done` (code-23): no burst for a stamp taken back meanwhile.
      if (!this.sheet.columns[column]!.words.length) return;
      this.particles.burst(row.stamp.x, row.view.y + row.stamp.y, { count: 14 + level * 10, speed: [180, 420 + level * 160], life: [0.3, 0.6 + level * 0.2], scale: [0.5, 1.2], drag: 3.5, colors: [C.stamps[level], C.ink] });
      this.shaker.add(0.25 + level * 0.15);
      this.sfx.stamp(level);
      if (level === 2) haptics.success();
      else haptics.heavy();
    });
  }

  private onUnstamp(column: number, index: number): void {
    const row = this.rows[column]!;
    const [v] = row.words.splice(index, 1);
    v?.destroy({ children: true });
    if (index > 0) this.updateStamp(column);
    if (index === 0) {
      this.tweens.killOf(row.stamp.scale);
      this.tweens.to(row.stamp.scale, { x: 0, y: 0 }, { duration: 0.12 }).done.then(() => {
        if (!this.sheet.columns[column]!.words.length) row.stamp.visible = false;
      });
    }
    haptics.tap();
  }

  private onDuplicate(column: number, index: number): void {
    const row = this.rows[column]!;
    this.sfx.unknown();
    haptics.tap();
    row.dupNote.visible = true;
    row.dupNote.alpha = 1;
    this.tweens.killOf(row.dupNote);
    this.tweens.to(row.dupNote, { alpha: 0 }, { duration: 0.4, delay: 0.7 });
    const v = row.words[index];
    if (!v) return;
    this.tweens.killOf(v.scale);
    v.scale.set(1.3);
    this.tweens.to(v.scale, { x: 1, y: 1 }, { duration: 0.45, ease: 'elasticOut' });
  }

  private onUnknown(column: number): void {
    const row = this.rows[column]!;
    this.sfx.unknown();
    haptics.error();
    this.tweens.killOf(row.field.scale);
    row.field.scale.set(1.12);
    this.tweens.to(row.field.scale, { x: 1, y: 1 }, { duration: 0.3, ease: 'elasticOut' });
  }

  /** Every column has a word: the bonus, with a fanfare. The round goes on. */
  private onFull(): void {
    this.showBanner(tr('sheetFull', { v: this.sheet.rules.fullBonus }), 0.9);
    this.sfx.fanfare();
    haptics.success();
    const w = this.view?.width ?? 720;
    this.particles.burst(w / 2, this.banner.y, { count: 40, speed: [260, 680], life: [0.4, 0.8], scale: [0.6, 1.4], drag: 3, colors: [C.stamps[2], C.accent, C.ink] });
  }

  private onFinish(): void {
    if (!this.sheet.running) return;
    if (!this.finishArmed) {
      this.finishArmed = true;
      this.finishBtn.setLabel(tr('finishConfirm'));
      // Under the score, where the opponent's points are: giving up does not stop it.
      const before = this.ghostLabel.text;
      this.ghostLabel.text = tr('finishGhostNote');
      this.ghostLabel.style.fill = C.accent;
      fitText(this.ghostLabel, GHOST_LABEL_W);
      this.refreshRace();
      this.timers.after(2.5, () => {
        this.finishArmed = false;
        if (!this.finishBtn.destroyed) this.finishBtn.setLabel(tr('finish'));
        if (this.sheet.running && this.ghostLabel.text === tr('finishGhostNote')) {
          this.ghostLabel.text = before;
          fitText(this.ghostLabel, GHOST_LABEL_W);
          this.refreshRace();
        }
      });
      return;
    }
    this.handle(this.sheet.quit());
  }

  // The opponent

  private ghostWordsAt(at: number) {
    return ghostSheetAt(this.ghost, this.sheet.columns.length, at);
  }

  /** Shows the opponent's stamps up to `at`: a pencil stamp and its word count next to each column's name. */
  private showGhost(at: number): void {
    let changed = false;
    while (this.ghostShown < this.ghost.length && this.ghost[this.ghostShown]!.at <= at) {
      const s = this.ghost[this.ghostShown]!;
      this.ghostShown++;
      changed = true;
      const row = this.rows[s.column]!;
      // Points of each word over its own column (several can come in one frame: playout, back from the background).
      const after = sheetScore(this.sheet.rules, this.ghostWordsAt(s.at));
      this.floatGhostPoints(s.column, after - this.ghostScoreShown);
      this.ghostScoreShown = after;
      const count = this.ghost.slice(0, this.ghostShown).filter((g) => g.column === s.column).length;
      row.ghostCount.text = count > 1 ? `×${count}` : '';
      row.ghostMark.visible = true;
      row.ghostMark.scale.set(1.7);
      this.tweens.killOf(row.ghostMark.scale);
      this.tweens.to(row.ghostMark.scale, { x: 1, y: 1 }, { duration: 0.18, ease: 'backOut' });
    }
    if (!changed) return;
    this.sfx.key(1.5);
    const score = sheetScore(this.sheet.rules, this.ghostWordsAt(at));
    this.ghostScoreShown = score;
    this.ghostLabel.text = tr(this.playout ? 'ghostPlaysOnPts' : 'ghostPoints', { v: score });
    fitText(this.ghostLabel, this.playout ? 420 : GHOST_LABEL_W);
    this.react('happy', 1.0);
    this.refreshRace();
  }

  /** The opponent's points rise from its mark by the column's name, in pencil grey. */
  private floatGhostPoints(column: number, points: number): void {
    if (points <= 0) return;
    const row = this.rows[column]!;
    const note = text(`+${points}`, 24, C.muted, this.game.pixelRatio, { fontWeight: '800' });
    note.anchor.set(0.5);
    note.position.set(row.ghostMark.x, row.view.y + row.ghostMark.y - 6);
    this.notebook.addChild(note);
    this.tweens.to(note, { y: note.y - 46, alpha: 0 }, { duration: 0.9, ease: 'quadOut' }).done.then(() => note.destroy());
  }

  /** Who leads: the opponent's points turn red while it is ahead, and the label jumps when the lead changes. */
  private refreshRace(): void {
    const leads = this.ghostScoreShown > this.sheet.score;
    const fill = this.playout || this.ghostLabel.text === tr('finishGhostNote') ? C.accent : leads ? C.danger : C.muted;
    this.ghostLabel.style.fill = fill;
    if (leads === this.ghostLeads) return;
    this.ghostLeads = leads;
    if (!this.sheet.running && !this.playout) return;
    this.tweens.killOf(this.ghostLabel.scale);
    this.ghostLabel.scale.set(1.1);
    this.tweens.to(this.ghostLabel.scale, { x: 1, y: 1 }, { duration: 0.35, ease: 'backOut' });
    // Overtaken: the robot is pleased with itself; caught up by you: it frowns.
    // Your rare word that also takes the lead keeps the robot's gape (it came first, in onStamp).
    if (this.bubble.face.current === 'shock' && this.sceneTime < this.moodUntil) return;
    this.react(leads ? 'happy' : 'sad', 1.2);
  }

  /** Pulls a face for a moment (a word, a blank, a lead change), then the face follows what it does again. */
  private react(mood: RivalMood, seconds: number): void {
    const face = this.bubble.face;
    face.setMood(mood);
    this.moodUntil = this.sceneTime + seconds;
    this.tweens.killOf(face.scale);
    this.bubble.bounce();
    const k = this.bubble.faceScale;
    this.tweens.to(face.scale, { x: k, y: k }, { duration: 0.35, ease: 'backOut' });
  }

  /** The opponent at `at`: the face shows thinking or typing, the bubble stands over its column; blanks sadden it. */
  private showActivity(at: number): void {
    while (this.stepsDone < this.ghostSteps.length && this.ghostSteps[this.stepsDone]!.to <= at) {
      const step = this.ghostSteps[this.stepsDone]!;
      this.stepsDone++;
      if (!step.answer) this.react('sad', 0.9);
    }
    const now = ghostActivityAt(this.ghostSteps, at);
    if (this.sceneTime >= this.moodUntil) this.bubble.face.setMood(now.kind === 'idle' ? 'idle' : now.kind);
    if (now.kind === 'idle') {
      // Out of ideas for good: only the face stays where it was.
      this.bubble.faceOnly();
      return;
    }
    if (now.kind === 'think') this.bubble.think();
    else this.bubble.type(this.letter, now.typed);
    this.moveBubble(now.column);
  }

  private moveBubble(column: number): void {
    // Moves when the column changes, or when a new mark of the opponent pushes it right in the same column.
    const key = `${column}:${this.ghostShown}`;
    if (key === this.bubbleKey) return;
    this.bubbleKey = key;
    const target = this.bubbleSpot(column);
    const first = this.bubbleColumn < 0;
    this.bubbleColumn = column;
    this.bubble.visible = true;
    this.tweens.killOf(this.bubble);
    if (first) {
      this.bubble.position.copyFrom(target);
      this.bubble.alpha = 0;
      this.tweens.to(this.bubble, { alpha: 1 }, { duration: 0.2 });
    } else this.tweens.to(this.bubble, { x: target.x, y: target.y, alpha: 1 }, { duration: 0.28, ease: 'quadOut' });
  }

  /** Right of the column's name and the opponent's mark there, kept clear of your big stamp at the right edge. */
  private bubbleSpot(column: number): { x: number; y: number } {
    const row = this.rows[column]!;
    const mark = row.ghostMark.visible ? row.ghostMark.x + 34 + (row.ghostCount.text ? row.ghostCount.width : 0) : row.label.x + row.label.width + 30;
    const w = this.view?.width ?? 720;
    return { x: Math.min(mark, w - 380), y: row.view.y + row.label.y + 27 };
  }

  private onEnd(reason: 'time' | 'quit'): void {
    this.drawTimer();
    const seconds = this.sheet.rules.seconds;
    // The opponent always plays its whole minute: giving up early does not stop it.
    const ghostWords = this.ghostWordsAt(seconds);
    const rival = sheetScore(this.sheet.rules, ghostWords);
    const outcome = duelOutcome(this.sheet.score, rival);

    const level = progress.school.level;
    const duel = { outcome, ...recordDuel(progress.school, outcome) };
    const saved = saveSheet(this.sheet);
    trackSheet(this.sheet, { out: outcome, ghost: rival, promoted: duel.promoted, quit: reason === 'quit', lvl: level, ...(saved.tasks.length ? { tasks: saved.tasks } : {}) });
    this.sfx.end();
    haptics.heavy();
    const result = { ghost: this.ghost, score: rival, ...duel };
    const toSummary = async () => {
      const { SchoolSummaryScene } = await import('./school-summary.ts');
      void this.game.scenes.go(new SchoolSummaryScene(this.sheet, result, saved), { fade: 0.25, color: 0xfffdf7 });
    };
    const elapsed = this.sheet.elapsed;
    if (reason === 'quit' && elapsed < seconds - 0.05) {
      // Gave up: the opponent plays on to the end of its minute, on the clock and in its marks (owner, 2026-12-01).
      this.showBanner(tr('finished'), 0.6);
      this.timers.after(0.8, () => {
        this.playout = { at: elapsed, speed: Math.max(12, (seconds - elapsed) / 3), done: toSummary };
        this.finishBtn.visible = false;
        this.ghostLabel.style.fill = C.accent;
        this.ghostLabel.text = tr('ghostPlaysOnPts', { v: sheetScore(this.sheet.rules, this.ghostWordsAt(elapsed)) });
        fitText(this.ghostLabel, 420);
      });
      return;
    }
    // Back from the background after the minute: its last words and points first, then the face of the result.
    this.showGhost(seconds);
    this.bubble.faceOnly();
    // Your win saddens the robot, its win pleases it; it holds that face to the summary.
    this.react(rival > this.sheet.score ? 'happy' : rival < this.sheet.score ? 'sad' : 'shock', 99);
    this.showBanner(tr('timeUp'), 1.0);
    this.timers.after(1.3, toSummary);
  }

  private updatePlayout(dt: number): void {
    const p = this.playout;
    if (!p) return;
    const seconds = this.sheet.rules.seconds;
    p.at = Math.min(seconds, p.at + dt * p.speed);
    this.playoutLeft = seconds - p.at;
    this.drawTimer();
    this.showGhost(p.at);
    this.showActivity(p.at);
    if (p.at < seconds) return;
    this.bubble.faceOnly();
    this.playout = null;
    this.ghostLabel.text = tr('ghostPoints', { v: sheetScore(this.sheet.rules, this.ghostWordsAt(seconds)) });
    fitText(this.ghostLabel, GHOST_LABEL_W);
    this.refreshRace();
    const final = sheetScore(this.sheet.rules, this.ghostWordsAt(seconds));
    this.react(final > this.sheet.score ? 'happy' : final < this.sheet.score ? 'sad' : 'shock', 99);
    this.timers.after(1.1, p.done);
  }

  override update(dt: number): void {
    const events = this.sheet.tick(dt);
    if (events.length) this.handle(events);
    this.particles.update(dt);
    this.shaker.update(dt);
    this.caretTime += dt;
    const blink = Math.floor(this.caretTime * 2.2) % 2 === 0;
    for (const row of this.rows) {
      row.caret.alpha = blink ? 1 : 0.15;
      if (row.dots.visible) row.dots.alpha = 0.4 + 0.6 * Math.abs(Math.sin(this.caretTime * 6));
    }
    this.sceneTime += dt;
    this.bubble.tick(dt);
    this.updatePlayout(dt);
    if (this.sheet.running) {
      this.showGhost(this.sheet.elapsed);
      this.showActivity(this.sheet.elapsed);
      this.drawTimer();
      const second = Math.ceil(this.sheet.timeLeft);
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
    if (this.diag) this.diag.text = `words ${this.sheet.wordCount}  ghost ${this.ghostShown}/${this.ghost.length}  active ${this.sheet.active}`;
  }
}
