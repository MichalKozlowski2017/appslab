/**
 * The result card of the letter of the day, to share like Wordle: letter, date, one coloured square per column
 * (stamp level), points and streak. Never the answers, so it does not spoil the day for friends.
 */
import { Container, Graphics, Rectangle } from 'pixi.js';
import { shareImage } from '@appslab/core/share';
import { Scene, type Game, type View } from '@appslab/kit2d';
import { locale, tr, trCount } from './sim/i18n.ts';
import { type DayResult, dayTotal } from './sim/progress.ts';
import { C, fitText, text } from './ui.ts';
import { sketchLine, sketchRect, sketchStamp, sketchTile } from './sketch.ts';
import { artSprite, Paper } from './art.ts';

export const CARD_W = 720;
export const CARD_H = 1060;

export function resultCard(result: DayResult, day: string, streak: number, resolution: number): Container {
  const card = new Container();
  const bg = new Paper();
  bg.layout(CARD_W, CARD_H);
  card.addChild(bg);

  const logo = artSprite('logo', 520);
  const title = logo ?? text(tr('title'), 96, C.ink, resolution, { fontWeight: '700' });
  title.anchor.set(0.5, 0);
  title.position.set(CARD_W / 2, logo ? 10 : 30);
  if (!logo) {
    const t = title;
    card.addChild(sketchLine(new Graphics(), CARD_W / 2 - t.width / 2 + 10, 30 + t.height - 10, CARD_W / 2 + t.width / 2 - 4, 30 + t.height - 16, { seed: 5, color: C.accent, width: 7, amp: 3 }));
  }
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const date = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(y, m - 1, d));
  const sub = text(`${tr('daily')} · ${date}`, 30, C.muted, resolution, { fontWeight: '700' });
  sub.anchor.set(0.5, 0);
  sub.position.set(CARD_W / 2, logo ? 222 : 170);
  card.addChild(title, sub);

  const tile = new Container();
  const drum = artSprite('drum', 200);
  const letter = text(result.letter, 120, drum ? 0xffffff : C.ink, resolution, { fontWeight: '700' });
  letter.anchor.set(0.5, drum ? 0.52 : 0.5);
  tile.addChild(drum ?? sketchTile(new Graphics(), 170), letter);
  if (!drum) tile.rotation = -0.04;
  tile.position.set(CARD_W / 2, 370);
  card.addChild(tile);

  // One row per column: a square in the stamp colour, the column name; no answers.
  let rowY = 500;
  result.categories.forEach((cat, i) => {
    const level = result.levels[i] ?? -1;
    const lv = Math.min(2, level) as 0 | 1 | 2;
    // The stamp in the column's metal or coloured ink; an empty pencil square when the column is empty.
    const metal = level >= 0 ? artSprite(level >= 2 ? 'stamp-gold' : level === 1 ? 'stamp-silver' : 'stamp-bronze', 76) : null;
    const square =
      metal ??
      (level >= 0
        ? sketchStamp(new Graphics(), 32, C.stampInk[lv], 80 + i * 3 + lv, 0.55)
        : sketchRect(new Graphics(), -28, -28, 56, 56, { seed: 120 + i, r: 10, width: 3, color: C.faint }));
    square.position.set(182, rowY + 32);
    const label = text(tr(`cat_${cat}`), 36, level >= 0 ? C.ink : C.muted, resolution, { fontWeight: '700' });
    label.anchor.set(0, 0.5);
    label.position.set(240, rowY + 32);
    card.addChild(square, label);
    rowY += 84;
  });

  // Day ladder: one line for the list cards (column and how many words), still no answers.
  if (result.lists?.length) {
    const lists = result.lists.map((l) => `${tr(`cat_${l.category}`)}: ${trCount('listWords', l.words.length)}`).join(' · ');
    const line = text(lists, 30, C.ink, resolution, { fontWeight: '700' });
    line.anchor.set(0.5, 0);
    line.position.set(CARD_W / 2, rowY + 4);
    fitText(line, CARD_W - 120);
    card.addChild(line);
    rowY += 56;
  }
  const headline = result.grade
    ? `${tr('gradeShort', { letter: result.letter, grade: result.grade })} · ${tr('score', { v: dayTotal(result) })}`
    : tr('scoreOf', { v: result.score, max: result.max });
  const score = text(headline, 56, C.accent, resolution, { fontWeight: '800' });
  fitText(score, CARD_W - 80);
  score.anchor.set(0.5, 0);
  score.position.set(CARD_W / 2, rowY + 24);
  const streakText = text(streak > 0 ? trCount('cardStreak', streak) : ' ', 30, 0xe8742c, resolution, { fontWeight: '800' });
  streakText.anchor.set(0.5, 0);
  streakText.position.set(CARD_W / 2, rowY + 100);
  card.addChild(score, streakText);
  return card;
}

/** Address in the shared text: one page with both stores (to be published on mkdev). */
export const SHARE_URL = 'https://mkdev.com.pl/apps/letters';

/** One square per column in the colour of its stamp, like the result card (never the answers). */
const SQUARES = ['🟫', '⬜', '🟨'] as const;

/**
 * The result as text, like the Wordle squares: it pastes anywhere (a comment, an SMS) and brings the link along.
 * Lines: title and date, letter with points (and the grade), the squares, the streak, the link.
 */
export function resultText(result: DayResult, day: string, streak: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const date = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long' }).format(new Date(y, m - 1, d));
  const squares = result.levels.map((l) => (l >= 0 ? SQUARES[Math.min(2, l) as 0 | 1 | 2] : '⬛')).join('');
  const total = dayTotal(result);
  const lines = [
    tr('shareTextHead', { date }),
    result.grade ? tr('shareTextGrade', { letter: result.letter, v: total, grade: result.grade }) : tr('shareTextScore', { letter: result.letter, v: total }),
    squares,
  ];
  if (streak > 1) lines.push(trCount('shareTextStreak', streak));
  lines.push(SHARE_URL);
  return lines.join('\n');
}

/** Renders the card to a PNG (1080 px wide) and opens the system share sheet with the text (a download in the browser). */
export async function shareResult(game: Game, result: DayResult, day: string, streak: number): Promise<boolean> {
  const scale = 1080 / CARD_W;
  const card = resultCard(result, day, streak, scale);
  try {
    const url = await game.app.renderer.extract.base64({ target: card, format: 'png', resolution: scale, frame: new Rectangle(0, 0, CARD_W, CARD_H) });
    return await shareImage(url, tr('shareFile', { day }), tr('shareTitle', { letter: result.letter }), resultText(result, day, streak));
  } catch {
    // Lost WebGL context after the app came back from the background, or a cancelled share: nothing to do.
    return false;
  } finally {
    card.destroy({ children: true });
  }
}

/** ?scene=card: shows the card of the last played day on screen (playtests and store screenshots). */
export class CardScene extends Scene {
  readonly id = 'card';
  private card: Container | null = null;
  private readonly result: DayResult;
  private readonly day: string;
  private readonly streak: number;

  constructor(result: DayResult, day: string, streak: number) {
    super();
    this.result = result;
    this.day = day;
    this.streak = streak;
  }

  override enter(): void {
    this.card = resultCard(this.result, this.day, this.streak, this.game.pixelRatio);
    this.addChild(this.card);
    this.game.markReady();
  }

  override resize(view: View): void {
    if (!this.card) return;
    const k = Math.min(view.width / CARD_W, view.height / CARD_H);
    this.card.scale.set(k);
    this.card.position.set((view.width - CARD_W * k) / 2, (view.height - CARD_H * k) / 2);
  }
}
