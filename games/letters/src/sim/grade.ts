/**
 * The grade of the day on the Polish school scale 1..6 (analysis 2026-12-01, docs/na-litere-wciaganie.md). The day total
 * (card 1 + both lists) is compared with the par of that day: what a good player gets, estimated from the
 * dictionaries (card 1: four common answers; a list: the most popular answers of the column, at most 12, at most
 * half of the column). A six needs clearly more than a good player.
 */
import type { LetterIndex } from './dictionary.ts';

/** Card 1 par: four answers of rarity 1 (60 points each). */
export const CARD_PAR = 240;
const LIST_WORDS = 12;

/**
 * Grade thresholds as a share of the par, from 2 up to 6. Tuned on 60 days with player profiles (2026-12-01): a slow
 * beginner -> 2-3, everyday answers -> 3, a good player -> 4 (sometimes 5), a strong one -> 5-6, an expert -> 6.
 * A 1 is only for an (almost) empty day: a first grade of "insufficient" put the playtester off.
 */
export const GRADE_STEPS: readonly number[] = [0.05, 0.4, 0.75, 1.15, 1.65];

/** What a good player lists in a minute: the most popular answers, at most 12 and at most half of the column. */
export function listPar(index: LetterIndex, basePoints = 50, rarityPoints = 10): number {
  const words = Math.min(LIST_WORDS, Math.ceil(index.answers.length / 2));
  return index.answers.slice(0, words).reduce((sum, a) => sum + basePoints + a.rarity * rarityPoints, 0);
}

export function dayPar(lists: readonly LetterIndex[]): number {
  return CARD_PAR + lists.reduce((sum, index) => sum + listPar(index), 0);
}

/** Grade 1..6 for a day total. */
export function gradeOf(total: number, par: number): number {
  const ratio = par > 0 ? total / par : 0;
  return 1 + GRADE_STEPS.filter((step) => ratio >= step).length;
}

/** Points still needed for the next grade (null at 6). */
export function toNextGrade(total: number, par: number): { grade: number; points: number } | null {
  const grade = gradeOf(total, par);
  const step = GRADE_STEPS[grade - 1];
  if (step === undefined) return null;
  return { grade: grade + 1, points: Math.max(1, Math.ceil(step * par - total)) };
}
