/**
 * The month certificate ("świadectwo"): a school report of the letters of the day of one month, with the red stripe
 * of a Polish certificate for an average of 4.75 and more. Shared as an image like the result card.
 */
import { Container, Graphics, Rectangle } from 'pixi.js';
import { shareImage } from '@appslab/core/share';
import type { Game } from '@appslab/kit2d';
import { locale, tr } from './sim/i18n.ts';
import type { MonthSheet } from './sim/journal.ts';
import { C, fitText, text } from './ui.ts';
import { sketchFill, sketchLine, sketchRect, sketchStamp } from './sketch.ts';
import { artSprite, Paper } from './art.ts';

export const CERT_W = 720;
export const CERT_H = 1000;
/** The red of the stripe on a Polish school certificate. */
const STRIPE = 0xd8343a;

export const monthLabel = (year: number, month: number): string =>
  new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));

const dateLabel = (day: string): string => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long' }).format(new Date(y, m - 1, d));
};

/** "4,82" with the decimal separator of the locale. */
export const formatAverage = (v: number): string => new Intl.NumberFormat(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);

/** Grade colours: a six in gold, a one in red, the rest in ink and blue. */
export function gradeColor(grade: number): number {
  return grade >= 6 ? C.stampInk[2] : grade === 5 ? C.accent : grade === 4 ? C.ink : grade === 3 ? 0x5b6577 : grade === 2 ? 0xe8742c : C.danger;
}

export function certificateCard(sheet: MonthSheet, resolution: number, asOf: string): Container {
  const card = new Container();
  const paper = new Paper();
  paper.layout(CERT_W, CERT_H);
  card.addChild(paper);
  sketchRect(card.addChild(new Graphics()), 24, 24, CERT_W - 48, CERT_H - 48, { seed: 401, r: 18, width: 5, amp: 2.5 });
  sketchRect(card.addChild(new Graphics()), 40, 40, CERT_W - 80, CERT_H - 80, { seed: 402, r: 12, width: 2, amp: 2, alpha: 0.6 });
  if (sheet.honours) {
    // The red stripe, corner to corner across the top of the certificate.
    const stripe = new Graphics();
    stripe.moveTo(24, 210).lineTo(CERT_W - 24, 150).lineTo(CERT_W - 24, 186).lineTo(24, 246).closePath().fill({ color: STRIPE, alpha: 0.9 });
    card.addChild(stripe);
  }
  const title = text(tr('certTitle'), 74, C.ink, resolution, { fontWeight: '800', letterSpacing: 6 });
  title.anchor.set(0.5, 0);
  title.position.set(CERT_W / 2, 72);
  const sub = text(tr('certSub', { month: monthLabel(sheet.year, sheet.month) }), 32, C.muted, resolution, { fontWeight: '700' });
  sub.anchor.set(0.5, 0);
  sub.position.set(CERT_W / 2, 262);
  fitText(sub, CERT_W - 140);
  card.addChild(title, sub);
  if (sheet.honours) {
    const honours = text(tr('certHonours'), 34, STRIPE, resolution, { fontWeight: '800' });
    honours.anchor.set(0.5, 0);
    honours.position.set(CERT_W / 2, 306);
    card.addChild(honours);
  }

  const rows: [string, string][] = [
    [tr('certAverage'), sheet.average === null ? '–' : formatAverage(sheet.average)],
    [tr('certBest'), sheet.best ? tr('certBestValue', { letter: sheet.best.letter, grade: sheet.best.grade, date: dateLabel(sheet.best.day) }) : '–'],
    [tr('certSixes'), String(sheet.sixes)],
    [tr('certGraded'), String(sheet.graded)],
    [tr('certRun'), String(sheet.bestRun)],
  ];
  let y = 380;
  rows.forEach(([label, value], i) => {
    const l = text(label, 32, C.ink, resolution, { fontWeight: '700' });
    l.position.set(84, y);
    const v = text(value, 34, i === 0 && sheet.average !== null ? gradeColor(Math.round(sheet.average)) : C.ink, resolution, { fontWeight: '800' });
    v.anchor.set(1, 0);
    // A long value (the best day with its date) goes on its own line under the label.
    const own = v.width > CERT_W - 168 - l.width - 40;
    v.position.set(CERT_W - 84, own ? y + 46 : y - 2);
    fitText(v, CERT_W - 168);
    // A dotted line from the label to the value, as on a printed form.
    const dots = new Graphics();
    const end = own ? CERT_W - 84 : CERT_W - 84 - v.width - 12;
    for (let x = 84 + l.width + 16; x < end; x += 14) dots.circle(x, y + 30, 2).fill({ color: C.faint });
    card.addChild(dots, l, v);
    y += own ? 118 : 74;
  });
  sketchLine(card.addChild(new Graphics()), 84, y + 10, CERT_W - 84, y + 6, { seed: 403, color: C.faint, width: 2, amp: 1.5 });

  // The school seal in the lower right corner, the date in the lower left.
  const seal = artSprite('promotion-rosette', 170);
  if (seal) {
    seal.anchor.set(0.5);
    seal.position.set(CERT_W - 160, CERT_H - 150);
    card.addChild(seal);
  } else {
    const stamp = sketchStamp(new Graphics(), 80, C.stampInk[2], 404, 0.9);
    stamp.position.set(CERT_W - 160, CERT_H - 150);
    card.addChild(stamp);
  }
  const note = text(sheet.closed ? tr('certClosed') : tr('certAsOf', { date: dateLabel(asOf) }), 26, C.muted, resolution, { fontWeight: '600' });
  note.position.set(84, CERT_H - 150);
  const brand = text(tr('title'), 40, C.ink, resolution, { fontWeight: '700' });
  brand.position.set(84, CERT_H - 110);
  sketchFill(card.addChild(new Graphics()), 80, CERT_H - 98, brand.width + 10, 28, { seed: 405, color: 0xffd84a, alpha: 0.55, r: 8, dx: 0, dy: 0, amp: 2 });
  card.addChild(note, brand);
  return card;
}

/** Renders the certificate to a PNG (1080 px wide) and opens the share sheet (a download in the browser). */
export async function shareCertificate(game: Game, sheet: MonthSheet, asOf: string): Promise<boolean> {
  const scale = 1080 / CERT_W;
  const card = certificateCard(sheet, scale, asOf);
  try {
    const url = await game.app.renderer.extract.base64({ target: card, format: 'png', resolution: scale, frame: new Rectangle(0, 0, CERT_W, CERT_H) });
    const month = `${sheet.year}-${String(sheet.month).padStart(2, '0')}`;
    return await shareImage(url, tr('certFile', { month }), tr('certShareTitle', { month: monthLabel(sheet.year, sheet.month) }));
  } catch {
    // Lost WebGL context or a cancelled share: nothing to do.
    return false;
  } finally {
    card.destroy({ children: true });
  }
}
