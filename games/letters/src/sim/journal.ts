/**
 * The grade book: every letter of the day of a month with its grade 1..6, and the month certificate (average,
 * best day, sixes, longest run of days played), from the save alone (docs/na-litere-wciaganie.md, section 4.3).
 */
import { DAILY_LETTERS, dayKey } from './calendar.ts';
import { dayTotal, type Progress } from './progress.ts';

export interface JournalDay {
  /** Day key YYYY-MM-DD. */
  day: string;
  /** Day of the month 1..31. */
  date: number;
  /** Column in a week that starts on Monday: 0 = Monday .. 6 = Sunday. */
  weekday: number;
  /** The letter played that day, or null. */
  letter: string | null;
  /** Grade 1..6 once card 3 is done, else null (not played, or the ladder not finished). */
  grade: number | null;
  /** Played (card 1 at least) without a grade yet. */
  ungraded: boolean;
  /** The day of the month is still to come. */
  future: boolean;
  today: boolean;
}

export interface MonthSheet {
  year: number;
  /** 1..12 */
  month: number;
  days: JournalDay[];
  /** Days with a grade. */
  graded: number;
  /** Days played at all. */
  played: number;
  /** Average grade, two decimals, null without grades. */
  average: number | null;
  sixes: number;
  /** The best graded day (highest grade, then highest day total; earlier day on a tie). */
  best: { day: string; letter: string; grade: number } | null;
  /** Longest run of days in a row played within the month. */
  bestRun: number;
  /** With honours (the red stripe of a Polish school certificate): average at least HONOURS_AVERAGE over at least HONOURS_DAYS days. */
  honours: boolean;
  /** The month is over (its certificate is final). */
  closed: boolean;
}

/** A Polish certificate has the red stripe from an average of 4.75. */
export const HONOURS_AVERAGE = 4.75;
export const HONOURS_DAYS = 10;

const keyOf = (y: number, m: number, d: number) => dayKey(new Date(y, m - 1, d));

export function monthSheet(p: Progress, year: number, month: number, today: string): MonthSheet {
  const length = new Date(year, month, 0).getDate();
  const days: JournalDay[] = [];
  let run = 0;
  let bestRun = 0;
  let sum = 0;
  let best: { day: string; letter: string; grade: number; total: number } | null = null;
  for (let d = 1; d <= length; d++) {
    const day = keyOf(year, month, d);
    // A day after today comes from a clock set forward and back (code-12): it is not counted, nor shown.
    const r = day > today ? undefined : p.days[day];
    const grade = r?.grade ?? null;
    const played = !!r && (r.done || !!r.lists?.length);
    days.push({
      day,
      date: d,
      weekday: (new Date(year, month - 1, d).getDay() + 6) % 7,
      letter: r?.letter ?? null,
      grade,
      ungraded: played && grade === null,
      future: day > today,
      today: day === today,
    });
    run = played ? run + 1 : 0;
    bestRun = Math.max(bestRun, run);
    if (grade !== null && r) {
      sum += grade;
      const total = dayTotal(r);
      if (!best || grade > best.grade || (grade === best.grade && total > best.total)) best = { day, letter: r.letter, grade, total };
    }
  }
  const graded = days.filter((d) => d.grade !== null).length;
  const average = graded ? Math.round((sum / graded) * 100) / 100 : null;
  return {
    year,
    month,
    days,
    graded,
    played: days.filter((d) => d.grade !== null || d.ungraded).length,
    average,
    sixes: days.filter((d) => d.grade === 6).length,
    best: best ? { day: best.day, letter: best.letter, grade: best.grade } : null,
    bestRun,
    honours: average !== null && average >= HONOURS_AVERAGE && graded >= HONOURS_DAYS,
    closed: keyOf(year, month, length) < today,
  };
}

/**
 * Months to page through: the months with a played day, and this month always (a clock once set to another year
 * does not leave dozens of empty pages).
 */
export function journalMonths(p: Progress, today: string): { year: number; month: number }[] {
  const keys = new Set(Object.keys(p.days).filter((k) => k <= today).map((k) => k.slice(0, 7)));
  keys.add(today.slice(0, 7));
  return [...keys].sort().map((k) => {
    const [year, month] = k.split('-').map(Number) as [number, number];
    return { year, month };
  });
}

/** The best grade a letter of the day ever got (the alphabet card: a rematch with the letter when it comes back). */
export interface LetterRecord {
  letter: string;
  /** Best grade, null when the letter never got one. */
  best: number | null;
  /** Day of the best grade (the earliest of equal ones). */
  day: string | null;
  /** Days this letter was the letter of the day and got a grade. */
  times: number;
}

/** Records of every letter of the day up to `today` (days after it, from a clock set back, do not count). */
export function letterRecords(p: Progress, today: string, letters: readonly string[] = DAILY_LETTERS): LetterRecord[] {
  const out = new Map(letters.map((l) => [l, { letter: l, best: null, day: null, times: 0 } as LetterRecord]));
  for (const day of Object.keys(p.days).sort()) {
    if (day > today) continue;
    const r = p.days[day]!;
    const rec = out.get(r.letter);
    if (!rec || !r.grade) continue;
    rec.times++;
    if (rec.best === null || r.grade > rec.best) {
      rec.best = r.grade;
      rec.day = day;
    }
  }
  return [...out.values()];
}

/** Best grade of `letter` on the days before `day` (null: the first graded time). */
export function letterBestBefore(p: Progress, letter: string, day: string): number | null {
  let best: number | null = null;
  for (const [k, r] of Object.entries(p.days)) if (k < day && r.letter === letter && r.grade) best = Math.max(best ?? 0, r.grade);
  return best;
}
