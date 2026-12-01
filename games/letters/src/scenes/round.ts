import { Container, Graphics, Rectangle, type Text, type Texture } from 'pixi.js';
import { haptics, Rng } from '@appslab/core';
import { dotTexture, Particles, Scene, Shaker, type View } from '@appslab/kit2d';
import { type Dicts, loadDicts, params } from '../data.ts';
import { Keyboard, type KeyAction } from '../keyboard.ts';
import { dailyRound, pickRound, type RoundSetup } from '../sim/calendar.ts';
import { type CategoryId, CATEGORIES, LetterIndex, playableLetters, stampLevel } from '../sim/dictionary.ts';
import { tr } from '../sim/i18n.ts';
import { DRUM_ALPHABET } from '../sim/locales/keyboard-pl.ts';
import { Round, type RoundEvent, shownText } from '../sim/round.ts';
import { type Sfx, sfx } from '../sfx.ts';
import { persist, progress, saveRound } from '../state.ts';
import { art, Paper } from '../art.ts';
import { Sprite } from 'pixi.js';
import { dailyTimeLeft, snapshotDaily, startDaily } from '../sim/progress.ts';
import { type Ghost, ghostScore, makeGhost } from '../sim/ghost.ts';
import { duelEndAt, duelOutcome, ghostProfileOf, recordDuel, startDuel } from '../sim/school.ts';
import { button, C, fitText, text, type UiButton as Button } from '../ui.ts';
import { sketchEllipse, sketchFill, sketchRect, sketchStamp, sketchTile } from '../sketch.ts';

/**
 * Daily: the letter of the day (one attempt). Ranked: random letter, 60 s, the weekly leaderboard.
 * Training: random letter without a clock. Tutorial: the first launch.
 */
export type RoundMode = { kind: 'daily'; day: string } | { kind: 'ranked' } | { kind: 'training' } | { kind: 'tutorial' };

/** One particle texture for every round (rounds are unlimited, so no new texture per round). */
let inkDot: Texture | null = null;

interface Row {
  view: Container;
  bg: Graphics;
  label: Text;
  field: Text;
  hint: Text;
  caret: Graphics;
  dots: Text;
  unknown: Container;
  stamp: Container;
  /** The ghost's stamp of this column (variant C of the ghost test). */
  ghostMark: Container;
  stampPlate: Graphics;
  stampText: Text;
  height: number;
}

const FIELD_SIZE = 54;
const FIELD_X = 48;
const STAMP_R = 44;

/** Playtest overrides for training rounds: ?cats=city,name and ?letter=K. */
function askedCategories(): CategoryId[] {
  return (params.get('cats') ?? '').split(',').filter((c): c is CategoryId => CATEGORIES.includes(c as CategoryId));
}

export class RoundScene extends Scene {
  readonly id = 'round';
  private dicts!: Dicts;
  private round!: Round;
  private sfx!: Sfx;
  private letter = '';
  private readonly paper = new Paper();
  private readonly notebook = new Container();
  private readonly header = new Container();
  private drum!: Container;
  private drumPlate!: Graphics;
  private drumText!: Text;
  private timerBar!: Graphics;
  /** The pen frame of the clock bar, redrawn only when the width changes. */
  private readonly timerFrame = new Graphics();
  private timerFrameW = 0;
  private timerText!: Text;
  private scoreText!: Text;
  private banner!: Container;
  private bannerText!: Text;
  private readonly bannerNote = new Graphics();
  private diag: Text | null = null;
  private rows: Row[] = [];
  private keyboard!: Keyboard;
  private particles!: Particles;
  private shaker!: Shaker;
  private caretTime = 0;
  private lastSecond = -1;
  /** The School (ranked): the ghost of the player's class and which of its stamps are already shown. */
  private ghost: Ghost | null = null;
  private ghostShown: boolean[] = [];
  private ghostLabel: Text | null = null;
  private ghostStopped = false;
  /** After Finish in a duel: the ghost's clock (seconds from the start) running to `to`, then `done`. */
  private playout: { at: number; to: number; speed: number; done: () => void } | null = null;
  /** The clock shown during and after the playout (stays at its end until the summary opens). */
  private playoutLeft: number | null = null;
  /** Seconds from the start when the round ended (what the ghost managed by then counts). */
  private endedAt = 0;
  private bannerFade: (() => void) | null = null;
  /** The drum has stopped: columns show the letter and the caret. */
  private landed = false;
  private timerKey = '';
  private view: View | null = null;
  private readonly keyHaptic = params.get('keyhaptic') !== '0' && progress.settings.keyHaptics;
  readonly mode: RoundMode;
  private hint: Text | null = null;
  private finishBtn!: Button;
  private finishArmed = false;
  private resumed = false;
  private hiddenAt = 0;
  private readonly onVisibility = () => {
    // The clock runs on while the app is hidden (owner, 2026-12-01): the game loop pauses, so add the gap now.
    // Wall clock: performance.now() stops while the phone sleeps; a clock set back counts as no gap (code-12).
    if (document.hidden) this.hiddenAt = Date.now();
    else if (this.hiddenAt) {
      const gap = Math.max(0, Date.now() - this.hiddenAt) / 1000;
      this.hiddenAt = 0;
      if (gap > 0) this.handle(this.round.tick(gap));
    }
  };
  private hintCard: Container | null = null;
  private hintPlate: Graphics | null = null;

  constructor(mode: RoundMode = { kind: 'training' }) {
    super();
    this.mode = mode;
  }

  private setup(): RoundSetup {
    if (this.mode.kind === 'daily') return dailyRound(this.mode.day);
    // The first round is the classic four columns on an easy letter.
    if (this.mode.kind === 'tutorial') return { letter: this.game.rng.pick(['K', 'M', 'P', 'B', 'S']), categories: ['country', 'city', 'name', 'fruitveg'] };
    const asked = askedCategories();
    const forced = params.get('letter')?.toLocaleUpperCase('pl');
    if (asked.length || forced) {
      const categories = asked.length ? asked : pickRound(this.game.rng, CATEGORIES, DRUM_ALPHABET, this.dicts).categories;
      const letters = playableLetters(DRUM_ALPHABET, this.dicts, categories);
      return { categories, letter: forced && DRUM_ALPHABET.includes(forced) ? forced : this.game.rng.pick(letters) };
    }
    return pickRound(this.game.rng, CATEGORIES, DRUM_ALPHABET, this.dicts);
  }

  override async enter(): Promise<void> {
    this.dicts = await loadDicts();
    this.sfx = sfx(this.game.sound);
    const res = this.game.pixelRatio;
    const { letter, categories } = this.setup();
    this.letter = letter;
    const playable = playableLetters(DRUM_ALPHABET, this.dicts, categories);
    const seconds = Number(params.get('time')) || undefined;
    const untimed = this.mode.kind === 'training';
    this.round = new Round(
      this.letter,
      categories.map((c) => new LetterIndex(c, this.letter, this.dicts[c])),
      {
        ...(seconds ? { seconds } : {}),
        untimed,
        // The School: speed bonus; no weekly freshness, the ghost has none either (a fair duel, 2026-12-01).
        ...(this.mode.kind === 'ranked' ? { speedBonus: true } : {}),
      },
    );

    if (this.mode.kind === 'ranked') {
      // The ghost of the player's class, from its own RNG (one draw from game.rng).
      const ghostRng = new Rng(this.game.rng.int(1, 2 ** 31 - 1));
      const profile = ghostProfileOf(progress.school.level);
      this.ghost = makeGhost(this.round.slots.map((s) => s.index), ghostRng, profile, this.round.rules.seconds);
      // Saved before the round: a killed app settles this duel as lost next time (no streak kept by quitting).
      startDuel(progress.school);
      persist();
    }

    this.addChild(this.paper, this.notebook, this.header);
    this.buildHeader(res);
    if (this.ghost) {
      this.ghostLabel = text(this.ghostLine(), 24, C.muted, res, { fontWeight: '700' });
      fitText(this.ghostLabel, 250);
      this.header.addChild(this.ghostLabel);
    }
    this.rows = this.round.slots.map((slot, i) => this.buildRow(i, tr(`cat_${slot.category}`), res));

    this.keyboard = new Keyboard(this.tweens, this.timers, res);
    this.keyboard.onKey = (action) => this.onKey(action);
    this.addChild(this.keyboard);

    inkDot ??= dotTexture(this.game.app.renderer, 10);
    this.particles = new Particles(inkDot, this.game.rng);
    this.addChild(this.particles.view);
    this.shaker = new Shaker(this.notebook, this.game.rng);
    this.shaker.maxOffset = 14;

    // "Start!", "Time's up!" and the like: a paper note in the middle of the notebook, above the keyboard.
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
    if (this.mode.kind === 'tutorial') {
      // Tutorial hints sit in a card over the clock area, so they never cover a column.
      this.hintCard = new Container();
      this.hint = text('', 26, C.ink, res, { fontWeight: '700', wordWrap: true, wordWrapWidth: 440, lineHeight: 32 });
      this.hint.anchor.set(0, 0.5);
      this.hintPlate = new Graphics();
      this.hintCard.addChild(this.hintPlate, this.hint);
      this.hintCard.visible = false;
      // The card covers the Finish button: it takes the taps (a tap closes it) instead of letting them through.
      this.hintCard.eventMode = 'static';
      this.hintCard.on('pointerdown', () => this.hideHint());
      this.addChild(this.hintCard);
    }

    document.addEventListener('visibilitychange', this.onVisibility);
    this.spinDrum(playable);
    this.game.markReady();
  }

  // Layout

  override resize(view: View): void {
    this.view = view;
    const w = view.width;
    const top = view.safe.top + 16;
    this.keyboard.layout(w);
    this.keyboard.y = view.height - view.safe.bottom - this.keyboard.totalHeight;

    this.paper.layout(w, view.height);

    // Header: drum on the left, clock and score on the right.
    this.header.position.set(0, top);
    this.drum.position.set(40 + 75, 75);
    this.timerText.position.set(w - 32, 8);
    this.scoreText.position.set(220, 96);
    this.ghostLabel?.position.set(222, 142);
    this.finishBtn.position.set(w - 132, 124);
    this.drawTimer();

    // Notebook rows between the header and the keyboard.
    const rowsTop = top + 176;
    const rowsBottom = this.keyboard.y - 12;
    const rowH = Math.max(88, Math.min(170, (rowsBottom - rowsTop) / this.rows.length));
    this.notebook.position.set(0, 0);
    this.shaker.setBase(0, 0);
    this.rows.forEach((row, i) => {
      row.view.position.set(0, rowsTop + i * rowH);
      row.height = rowH;
      row.view.hitArea = new Rectangle(0, 0, w, rowH);
      row.label.position.set(48, 6);
      row.field.position.set(FIELD_X, rowH * 0.58);
      row.stamp.position.set(w - 78, rowH * 0.52);
      // Next to the column name, so it never covers the typed word, "unknown" or the stamp.
      row.ghostMark.position.set(row.label.x + row.label.width + 26, row.label.y + 14);
      row.unknown.position.set(w - 150, rowH * 0.58);
      this.refreshRow(i);
    });
    // In the middle of the notebook (a short moment: at the start the columns are empty, at the end the round is over).
    this.banner.position.set(w / 2, (rowsTop + rowsBottom) / 2);
    this.diag?.position.set(48, view.height - view.safe.bottom - this.keyboard.totalHeight - 34);
    // Over the lower rows, not over the clock and score (playtest 2026-12-01): the player starts in the first row.
    this.hintCard?.position.set((w - 492) / 2, rowsTop + Math.min(2, this.rows.length - 1) * rowH + 8);
  }

  private buildHeader(res: number): void {
    this.drum = new Container();
    this.drumPlate = new Graphics();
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
    this.timerBar = new Graphics();
    this.timerText = text('', 64, C.ink, res, { fontWeight: '800' });
    this.timerText.anchor.set(1, 0);
    this.scoreText = text(tr('score', { v: 0 }), 40, C.muted, res, { fontWeight: '700' });
    // "Finish" ends the round early (every mode); two taps, so a stray touch does not end the letter of the day.
    this.finishBtn = button(tr('finish'), res, () => this.onFinish(), { width: 200, height: 88, color: '#e4e8ef', textColor: '#24324a', fontSize: 30 });
    this.header.addChild(this.drum, this.timerBar, this.timerFrame, this.timerText, this.scoreText, this.finishBtn);
  }

  /** The clock shows the round's time, or the ghost's playout clock after Finish in a duel (also on resize). */
  private drawTimer(): void {
    const timeLeft = this.playoutLeft ?? this.round.timeLeft;
    if (!this.view) return;
    if (this.round.rules.untimed) {
      // Training: no clock, just a calm label where the clock would be.
      this.timerBar.clear();
      this.timerFrame.clear();
      this.timerFrameW = 0;
      this.timerText.text = tr('noClock');
      this.timerText.style.fill = C.muted;
      this.timerText.style.fontSize = 34;
      return;
    }
    const w = this.view.width;
    const x = 220;
    const barW = w - x - 140;
    const t = timeLeft / this.round.rules.seconds;
    const danger = timeLeft <= 10;
    const fill = Math.round(Math.max(34, barW * t));
    const key = `${fill}:${Math.ceil(timeLeft)}:${w}`;
    if (key === this.timerKey) return;
    this.timerKey = key;
    // A pen-drawn bar coloured in with a marker; fixed seeds, so it does not shimmer while it shrinks.
    this.timerBar.clear();
    sketchFill(this.timerBar, x + 3, 29, fill - 6, 28, { seed: 41, color: danger ? C.danger : C.accent, r: 12, dx: 0, dy: 0, amp: 1.5 });
    if (barW !== this.timerFrameW) {
      this.timerFrameW = barW;
      sketchRect(this.timerFrame.clear(), x, 26, barW, 34, { seed: 43, r: 14, width: 3, amp: 1.8 });
    }
    this.timerText.text = String(Math.ceil(timeLeft));
    this.timerText.style.fill = danger ? C.danger : C.ink;
  }

  private buildRow(i: number, label: string, res: number): Row {
    const view = new Container();
    const bg = new Graphics();
    const labelText = text(label.toLocaleUpperCase('pl'), 26, C.muted, res, { fontWeight: '700', letterSpacing: 2 });
    const field = text('', FIELD_SIZE, C.ink, res, { fontWeight: '700' });
    field.anchor.set(0, 0.5);
    const hint = text('…', FIELD_SIZE, C.faint, res);
    hint.anchor.set(0, 0.5);
    const caret = new Graphics().rect(0, -30, 5, 60).fill({ color: C.accent });
    const dots = text('• • •', 34, C.accent, res);
    dots.anchor.set(0, 0.5);
    const unknown = new Container();
    // "Unknown" circled in grey pencil, no plate under the text.
    const pillText = text(tr('unknown'), 30, C.muted, res, { fontWeight: '700' });
    pillText.anchor.set(0.5);
    const rx = pillText.width / 2 + 22;
    unknown.addChild(sketchEllipse(new Graphics(), 0, 2, rx, 30, { seed: 60 + i, color: C.muted, width: 3, amp: 2 }), pillText);
    // The ghost's stamp: a small pencil circle tinted with its rarity, no word (variant C).
    const ghostMark = new Container();
    ghostMark.visible = false;
    const stamp = new Container();
    const stampPlate = new Graphics();
    const stampText = text('', 36, C.ink, res, { fontWeight: '700' });
    stampText.anchor.set(0.5);
    // The Flux stamp (three metals) sits under the points; without art the plate is drawn in code.
    const stampArt = new Sprite();
    stampArt.anchor.set(0.5);
    stamp.addChild(stampPlate, stampArt, stampText);
    stamp.visible = false;
    view.addChild(bg, labelText, hint, field, caret, dots, unknown, ghostMark, stamp);
    view.eventMode = 'static';
    view.on('pointerdown', () => {
      if (!this.round.running) return;
      const events = this.round.select(i);
      if (events.length === 0) return;
      this.sfx.key(0.6);
      haptics.tap();
      this.handle(events);
    });
    this.notebook.addChild(view);
    return { view, bg, label: labelText, field, hint, caret, dots, unknown, stamp, ghostMark, stampPlate, stampText, height: 140 };
  }

  /** Redraws a row from the round state. */
  private refreshRow(i: number): void {
    const row = this.rows[i]!;
    const slot = this.round.slots[i]!;
    const w = this.view?.width ?? 720;
    const active = i === this.round.active && !this.round.ended;
    row.bg.clear();
    // The active row is swiped with a highlighter.
    if (active) sketchFill(row.bg, 36, 8, w - 48, row.height - 16, { seed: 50 + i, color: C.active, alpha: 0.9, r: 10, dx: 0, dy: 0, amp: 4 });
    row.bg.moveTo(30, row.height - 1).lineTo(w, row.height - 1).stroke({ color: C.faint, width: 2 });

    row.field.text = this.landed ? shownText(slot) : '';
    row.field.style.fill = slot.status === 'unknown' ? C.muted : C.ink;
    // Leave room for the stamp, or for the wider "unknown" pill.
    const maxW = w - 48 - (slot.status === 'unknown' ? 250 : 180);
    row.field.scale.set(Math.min(1, maxW / Math.max(1, row.field.width / row.field.scale.x)));
    // From the resting x: the field may be mid-shake after "unknown".
    const end = FIELD_X + row.field.width;
    row.hint.visible = false;
    row.hint.position.set(end + 4, row.field.y);
    row.caret.visible = this.landed && active && slot.status !== 'stamped';
    row.caret.position.set(end + 6, row.field.y);
    row.dots.visible = slot.status === 'waiting';
    row.dots.position.set(end + 18, row.field.y);
    row.unknown.visible = slot.status === 'unknown';
    // The stamp hides itself when its shrink animation ends (onUnstamp).
  }

  // Drum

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
    this.particles.burst(40 + 75, (this.view?.safe.top ?? 0) + 16 + 75, {
      count: 26,
      speed: [260, 620],
      life: [0.35, 0.7],
      scale: [0.6, 1.4],
      drag: 3,
      colors: [C.ink, C.accent, 0x9aa3b2],
    });
    this.landed = true;
    this.rows.forEach((_, i) => this.refreshRow(i));
    if (this.mode.kind === 'tutorial') {
      // First launch: the clock waits for the first key, and a hint says what to do.
      this.showHint(tr('tutorialType'));
      return;
    }
    if (this.mode.kind === 'daily') {
      const day = progress.days[this.mode.day];
      if (day && !day.done) {
        // Resumed after the app was closed: the words come back, the clock shows what really is left.
        this.round.restore(day.typed ?? [], dailyTimeLeft(day, Date.now()));
        this.rows.forEach((_, i) => this.refreshRow(i));
        this.rows.forEach((row, i) => {
          const a = this.round.slots[i]!.answer;
          const slot = this.round.slots[i]!;
          if (a) this.onStamp(i, a.rarity, this.round.pointsFor(a, slot.category), this.round.isUsed(a, slot.category));
        });
        this.refreshAll();
        this.resumed = true;
      } else {
        // The attempt counts from the first second: closing the app now does not give a second try (code-13).
        startDaily(progress, this.mode.day, {
          letter: this.letter,
          categories: this.round.slots.map((s) => s.category),
          max: this.round.maxScore,
          startedAt: Date.now(),
          seconds: this.round.rules.seconds,
        });
        persist();
      }
    }
    this.showBanner(tr(this.resumed ? 'resumed' : 'go'), 0.7);
    this.round.start();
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
    // A new banner replaces the previous one completely: its fade-out must not eat this one.
    this.bannerFade?.();
    this.tweens.killOf(this.banner);
    this.tweens.killOf(this.banner.scale);
    this.tweens.to(this.banner.scale, { x: 1, y: 1 }, { duration: 0.3, ease: 'backOut' });
    this.bannerFade = this.timers.after(seconds, () => {
      this.tweens.to(this.banner, { alpha: 0 }, { duration: 0.2 });
    });
  }

  // Input and events

  private showHint(value: string, seconds = 0): void {
    if (!this.hint || !this.hintCard || !this.hintPlate) return;
    this.hint.text = value;
    const h = Math.max(140, this.hint.height + 36);
    // A sticky note in pen: paper under the text so the hint stays readable over the clock.
    this.hintPlate.clear();
    sketchFill(this.hintPlate, 0, 0, 492, h, { seed: 71, color: C.paper, r: 20, dx: 0, dy: 0, amp: 2 });
    sketchRect(this.hintPlate, 0, 0, 492, h, { seed: 71, color: C.accent, r: 20, width: 4 });
    this.hint.position.set(24, h / 2);
    const card = this.hintCard;
    card.visible = true;
    card.alpha = 0;
    this.tweens.killOf(card);
    this.tweens.to(card, { alpha: 1 }, { duration: 0.3 });
    if (seconds > 0) this.timers.after(seconds, () => this.hideHint());
  }

  private hideHint(): void {
    const card = this.hintCard;
    if (!card?.visible) return;
    this.tweens.killOf(card);
    this.tweens.to(card, { alpha: 0 }, { duration: 0.3 }).done.then(() => {
      if (card.alpha === 0) card.visible = false;
    });
  }

  private onKey(action: KeyAction): void {
    if (this.mode.kind === 'tutorial' && this.landed && !this.round.running && !this.round.ended) {
      this.round.start();
      this.timers.after(2.5, () => this.hideHint());
    }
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
    this.refreshAll();
  }

  private handle(events: RoundEvent[]): void {
    for (const e of events) {
      if (e.type === 'stamp') this.onStamp(e.slot, e.answer.rarity, e.points, e.used);
      else if (e.type === 'unstamp') this.onUnstamp(e.slot);
      else if (e.type === 'unknown') this.onUnknown(e.slot);
      else if (e.type === 'end') this.onEnd(e.reason);
    }
    this.refreshAll();
  }

  private refreshAll(): void {
    this.rows.forEach((_, i) => this.refreshRow(i));
    this.scoreText.text = tr('score', { v: this.round.score });
  }

  /** Letter of the day: saves the typed words and stamps, so a closed app resumes where it was. */
  private snapshot(): void {
    if (this.mode.kind !== 'daily') return;
    const r = this.round;
    snapshotDaily(progress, this.mode.day, {
      typed: r.slots.map((s) => s.typed),
      answers: r.slots.map((s) => s.answer?.name ?? ''),
      levels: r.slots.map((s) => (s.answer ? stampLevel(s.answer.rarity) : -1)),
      score: r.score,
    });
    persist();
  }

  /** `used`: the word was already stamped in this column this week (ranked): a grey stamp "already", base points. */
  private onStamp(i: number, rarity: number, points: number, used = false): void {
    const row = this.rows[i]!;
    if (this.round.running) this.snapshot();
    if (this.hint && this.round.stats.stamps === 1) this.showHint(tr('tutorialTap'), 4);
    // A word used again this week (base points only) stamps and celebrates like the commonest answer.
    const level = used ? 0 : stampLevel(rarity);
    const color = used ? C.muted : C.stamps[level];
    const metal = used ? null : art(level === 2 ? 'stamp-gold' : level === 1 ? 'stamp-silver' : 'stamp-bronze');
    const stampArt = row.stamp.children[1] as Sprite;
    row.stampPlate.clear();
    if (metal) {
      stampArt.texture = metal;
      stampArt.scale.set(((STAMP_R + 10) * 2) / metal.width);
      stampArt.visible = true;
      row.stampText.style.fill = 0xffffff;
      row.stampText.style.stroke = { color: C.ink, width: 6 };
    } else {
      // A rubber stamp in coloured ink (grey when the word was already used this week).
      stampArt.visible = false;
      const ink = used ? C.muted : C.stampInk[level];
      sketchStamp(row.stampPlate, STAMP_R, ink, 80 + i * 3 + level);
      row.stampText.style.fill = ink;
      row.stampText.style.stroke = { color: ink, width: 0 };
    }
    row.stampText.text = used ? tr('usedStamp') : tr('pts', { v: points });
    row.stampText.style.fontSize = used ? 24 : points >= 100 ? 25 : 30;
    row.stamp.visible = true;
    row.stamp.alpha = 0;
    row.stamp.scale.set(2.4);
    row.stamp.rotation = -0.5;
    this.tweens.killOf(row.stamp.scale);
    this.tweens.to(row.stamp, { alpha: 1, rotation: -0.14 }, { duration: 0.12, ease: 'quadIn' });
    this.tweens.to(row.stamp.scale, { x: 1, y: 1 }, { duration: 0.12, ease: 'quadIn' }).done.then(() => {
      // killOf settles `done`: if the stamp was taken back meanwhile, no burst for a stamp that is gone.
      if (this.round.slots[i]?.status !== 'stamped') return;
      const gx = row.stamp.x;
      const gy = row.view.y + row.stamp.y;
      this.particles.burst(gx, gy, {
        count: 14 + level * 10,
        speed: [180, 420 + level * 160],
        life: [0.3, 0.6 + level * 0.2],
        scale: [0.5, 1.2],
        drag: 3.5,
        colors: [color, C.ink],
      });
      this.shaker.add(0.25 + level * 0.15);
      this.sfx.stamp(level);
      if (level === 2) haptics.success();
      else haptics.heavy();
    });
    this.tweens.killOf(this.scoreText.scale);
    this.scoreText.scale.set(1.25);
    this.tweens.to(this.scoreText.scale, { x: 1, y: 1 }, { duration: 0.25, ease: 'backOut' });
  }

  private onUnstamp(i: number): void {
    this.snapshot();
    const row = this.rows[i]!;
    this.tweens.killOf(row.stamp.scale);
    this.tweens.to(row.stamp.scale, { x: 0, y: 0 }, { duration: 0.12 }).done.then(() => {
      // A new stamp may have landed on this row in the meantime: keep it.
      if (this.round.slots[i]?.status !== 'stamped') row.stamp.visible = false;
    });
    haptics.tap();
  }

  private onUnknown(i: number): void {
    const row = this.rows[i]!;
    this.sfx.unknown();
    haptics.error();
    const x0 = FIELD_X;
    this.tweens.killOf(row.field);
    row.field.x = x0 + 12;
    this.tweens.to(row.field, { x: x0 }, { duration: 0.3, ease: 'elasticOut' });
  }

  override exit(): void {
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private onFinish(): void {
    if (!this.round.running) return;
    if (!this.finishArmed) {
      this.finishArmed = true;
      // In a duel giving up does not stop the ghost: say so before the second tap.
      this.finishBtn.setLabel(tr(this.ghost ? 'finishConfirmDuel' : 'finishConfirm'));
      this.timers.after(2.5, () => {
        this.finishArmed = false;
        if (!this.finishBtn.destroyed) this.finishBtn.setLabel(tr('finish'));
      });
      return;
    }
    this.handle(this.round.quit());
  }

  private onEnd(reason: 'time' | 'filled' | 'quit'): void {
    // The clock is drawn only while the round runs: show its final state (0 at the buzzer, not the last "1").
    this.drawTimer();
    // Until when the ghost's stamps count (sim/school.ts): giving up while ahead lets the ghost play on.
    this.endedAt = duelEndAt({
      ghostStop: this.ghostStopped && this.ghost ? this.ghost.filledAt : null,
      playerFilled: this.round.filledElapsed,
      seconds: this.round.rules.seconds,
    });
    const saved = saveRound(this.round, this.mode);
    const rival = this.ghost ? this.ghostPoints() : null;
    let duel: { outcome: ReturnType<typeof duelOutcome>; promoted: boolean } | null = null;
    if (this.ghost && rival !== null) {
      const outcome = duelOutcome(this.round.score, rival);
      duel = { outcome, ...recordDuel(progress.school, outcome) };
      persist();
    }
    if (reason === 'filled') this.sfx.fanfare();
    else this.sfx.end();
    haptics.heavy();
    const ghost = this.ghost && rival !== null && duel ? { columns: this.ghost.columns, score: rival, endAt: this.endedAt, ...duel } : undefined;
    const toSummary = async () => {
      const { SummaryScene } = await import('./summary.ts');
      void this.game.scenes.go(new SummaryScene(this.round, this.mode, saved, ghost), { fade: 0.25, color: 0xfffdf7 });
    };
    const elapsed = this.round.rules.seconds - this.round.timeLeft;
    if (this.ghost && this.endedAt > elapsed + 0.05) {
      // Gave up in a duel: the ghost plays on to the end of its minute, shown on the clock and in its marks,
      // so the result on the summary is not a surprise (owner, 2026-12-01: "Finish looks unfair").
      this.showBanner(tr('finished'), 0.6);
      this.timers.after(0.8, () => {
        const span = this.endedAt - elapsed;
        this.playout = { at: elapsed, to: this.endedAt, speed: Math.max(12, span / 3), done: toSummary };
        this.finishBtn.visible = false;
        if (this.ghostLabel) {
          this.ghostLabel.text = tr('ghostPlaysOn', { n: this.ghostShown.filter(Boolean).length, of: this.round.slots.length });
          this.ghostLabel.style.fill = C.accent;
          // Finish is hidden during the playout: the label may take its place.
          fitText(this.ghostLabel, 440);
        }
      });
      return;
    }
    this.showBanner(tr(this.ghostStopped ? 'ghostStop' : reason === 'filled' ? 'allFilled' : reason === 'quit' ? 'finished' : 'timeUp'), 1.0);
    this.timers.after(1.3, toSummary);
  }

  /** The ghost's playout after Finish: its clock runs fast to the end and its later stamps land one by one. */
  private updatePlayout(dt: number): void {
    const p = this.playout;
    if (!p) return;
    p.at = Math.min(p.to, p.at + dt * p.speed);
    this.playoutLeft = this.round.rules.seconds - p.at;
    this.drawTimer();
    this.showGhostStamps(p.at, 'ghostPlaysOn');
    if (p.at < p.to) return;
    this.playout = null;
    if (this.ghostLabel) {
      this.ghostLabel.text = this.ghostLine();
      this.ghostLabel.style.fill = C.muted;
      fitText(this.ghostLabel, 250);
    }
    this.timers.after(1.1, p.done);
  }

  private ghostLine(): string {
    const done = this.ghostShown.filter(Boolean).length;
    return tr('ghostProgress', { n: done, of: this.round.slots.length });
  }

  /** The ghost's points with the player's stamp values (no freshness: the bot has no week), plus its speed bonus. */
  private ghostPoints(): number {
    const r = this.round.rules;
    return ghostScore(this.ghost!, (a) => r.basePoints + a.rarity * r.rarityPoints, r.seconds, r.speedBonus, this.endedAt + 0.01);
  }

  /** Variant C: the ghost's stamps appear when it stamps; a full ghost sheet stops the round (the STOP of paper). */
  private updateGhost(): void {
    if (!this.ghost || this.ghostStopped) return;
    const elapsed = this.round.rules.seconds - this.round.timeLeft;
    this.showGhostStamps(elapsed, 'ghostProgress');
    // The ghost's STOP counts only if the player has not filled the sheet first.
    const playerDone = this.round.slots.every((s) => s.status === 'stamped');
    if (!playerDone && Number.isFinite(this.ghost.filledAt) && elapsed >= this.ghost.filledAt + 0.3) {
      // Pens down at once, as on paper; the end banner says why.
      this.ghostStopped = true;
      if (this.round.running) this.handle(this.round.quit());
    }
  }

  /** Shows the ghost's stamps made by `elapsed` (seconds from the start) next to the column names. */
  private showGhostStamps(elapsed: number, line: 'ghostProgress' | 'ghostPlaysOn'): void {
    if (!this.ghost) return;
    let sounded = false;
    this.ghost.columns.forEach((col, i) => {
      if (this.ghostShown[i] || !col.answer || col.at > elapsed) return;
      this.ghostShown[i] = true;
      const row = this.rows[i]!;
      const level = stampLevel(col.answer.rarity);
      row.ghostMark.removeChildren().forEach((c) => c.destroy());
      row.ghostMark.addChild(sketchStamp(new Graphics(), 14, C.stampInk[level], 200 + i, 0.4));
      if (line === 'ghostPlaysOn') {
        // The round is over: the ghost's word may be shown (during the round only its stamps are).
        const word = text(col.answer.name, 24, C.muted, this.game.pixelRatio, { fontWeight: '600' });
        word.anchor.set(0, 0.5);
        word.position.set(26, 0);
        fitText(word, Math.max(80, (this.view?.width ?? 720) - row.ghostMark.x - 140));
        row.ghostMark.addChild(word);
      }
      row.ghostMark.visible = true;
      row.ghostMark.scale.set(1.8);
      this.tweens.to(row.ghostMark.scale, { x: 1, y: 1 }, { duration: 0.18, ease: 'backOut' });
      // After a return from the background several stamps land at once: one sound for all of them.
      if (!sounded) this.sfx.key(1.5);
      sounded = true;
      if (this.ghostLabel) {
        this.ghostLabel.text = tr(line, { n: this.ghostShown.filter(Boolean).length, of: this.round.slots.length });
        fitText(this.ghostLabel, line === 'ghostPlaysOn' ? 440 : 250);
      }
    });
  }

  override update(dt: number): void {
    if (!this.finishBtn.destroyed) this.finishBtn.tick(dt);
    const events = this.round.tick(dt);
    if (events.length) this.handle(events);
    this.particles.update(dt);
    this.shaker.update(dt);
    this.caretTime += dt;
    const blink = Math.floor(this.caretTime * 2.2) % 2 === 0;
    for (const row of this.rows) row.caret.alpha = blink ? 1 : 0.15;
    for (const row of this.rows) if (row.dots.visible) row.dots.alpha = 0.4 + 0.6 * Math.abs(Math.sin(this.caretTime * 6));
    this.updatePlayout(dt);
    if (this.round.running) {
      this.updateGhost();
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
      this.diag.text = `keys ${s.keys}  back ${s.backspaces}  stamps ${s.stamps}  reopen ${s.reopens}  early ${s.earlyStamps}  unknown ${s.unknowns}  done ${s.doneKeys}  ${cps}/s`;
    }
  }
}
