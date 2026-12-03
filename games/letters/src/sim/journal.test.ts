import { describe, expect, it } from 'vitest';
import { journalMonths, letterBestBefore, letterRecords, monthSheet } from './journal.ts';
import { type DayResult, freshProgress, type Progress } from './progress.ts';

function day(letter: string, grade?: number, score = 200): DayResult {
  return { letter, categories: ['city'], score, max: 400, answers: [], levels: [], done: true, ...(grade ? { grade, lists: [] } : {}) };
}

function save(days: Record<string, DayResult>): Progress {
  return { ...freshProgress(), days };
}

describe('grade book', () => {
  it('lays out a month from Monday, with grades, played days and the days to come', () => {
    const p = save({ '2026-12-01': day('K', 5), '2026-12-02': day('M'), '2026-12-03': { ...day('P'), done: false } });
    const s = monthSheet(p, 2026, 12, '2026-12-03');
    expect(s.days).toHaveLength(31);
    // 1 December 2026 is a Tuesday.
    expect(s.days[0]).toMatchObject({ day: '2026-12-01', date: 1, weekday: 1, letter: 'K', grade: 5, ungraded: false, future: false });
    expect(s.days[1]).toMatchObject({ grade: null, ungraded: true });
    // A letter of the day still running (not done, no list yet) is not "played" yet.
    expect(s.days[2]).toMatchObject({ ungraded: false, today: true });
    expect(s.days[3]!.future).toBe(true);
    expect(s).toMatchObject({ graded: 1, played: 2, average: 5, sixes: 0, closed: false });
  });

  it('average, sixes, the best day and the longest run of days', () => {
    const days: Record<string, DayResult> = {};
    const grades = [6, 4, 5, 6, 0, 3, 6];
    grades.forEach((g, i) => {
      if (g) days[`2026-11-0${i + 1}`] = day(String.fromCharCode(65 + i), g, 100 * (i + 1));
    });
    const s = monthSheet(save(days), 2026, 11, '2026-12-01');
    expect(s.average).toBe(5);
    expect(s.sixes).toBe(3);
    // Three sixes: the one with the highest day total wins (the 7th, G).
    expect(s.best).toEqual({ day: '2026-11-07', letter: 'G', grade: 6 });
    expect(s.bestRun).toBe(4);
    expect(s.closed).toBe(true);
    // Average 5 but only 6 graded days: no red stripe yet.
    expect(s.honours).toBe(false);
  });

  it('the red stripe needs an average of 4.75 over at least 10 graded days', () => {
    const days: Record<string, DayResult> = {};
    for (let d = 1; d <= 10; d++) days[`2026-11-${String(d).padStart(2, '0')}`] = day('K', d <= 3 ? 4 : 5);
    expect(monthSheet(save(days), 2026, 11, '2026-12-01')).toMatchObject({ average: 4.7, honours: false });
    days['2026-11-11'] = day('K', 6);
    expect(monthSheet(save(days), 2026, 11, '2026-12-01')).toMatchObject({ average: 4.82, honours: true });
  });

  it('pages through the months played and this month, across a new year; no empty pages from an old clock', () => {
    expect(journalMonths(save({}), '2027-01-05')).toEqual([{ year: 2027, month: 1 }]);
    expect(journalMonths(save({ '2020-03-02': day('K'), '2026-11-30': day('K') }), '2027-01-05')).toEqual([
      { year: 2020, month: 3 },
      { year: 2026, month: 11 },
      { year: 2027, month: 1 },
    ]);
  });

  it('the red stripe at exactly 4.75 and 10 days; 9 days are not enough', () => {
    const days: Record<string, DayResult> = {};
    // 3 fours and 9 fives: 57 / 12 = 4.75.
    for (let d = 1; d <= 12; d++) days[`2026-11-${String(d).padStart(2, '0')}`] = day('K', d <= 3 ? 4 : 5);
    expect(monthSheet(save(days), 2026, 11, '2026-12-01')).toMatchObject({ average: 4.75, graded: 12, honours: true });
    const nine: Record<string, DayResult> = {};
    for (let d = 1; d <= 9; d++) nine[`2026-11-0${d}`] = day('K', 6);
    expect(monthSheet(save(nine), 2026, 11, '2026-12-01').honours).toBe(false);
  });

  it('a best day tie (grade and total) goes to the earlier day; days after today do not count', () => {
    const p = save({ '2026-12-01': day('K', 6, 300), '2026-12-02': day('M', 6, 300), '2026-12-09': day('Z', 1) });
    const s = monthSheet(p, 2026, 12, '2026-12-03');
    expect(s.best).toEqual({ day: '2026-12-01', letter: 'K', grade: 6 });
    expect(s.graded).toBe(2);
    expect(s.days[8]).toMatchObject({ grade: null, letter: null, future: true });
  });

  it('letters of the day card: the best grade of every letter, how often it came, the earliest best day; a clock set back does not count', () => {
    const p = save({ '2026-11-02': day('K', 4), '2026-11-20': day('K', 6), '2026-11-25': day('K', 6), '2026-11-21': day('M'), '2026-12-09': day('A', 6) });
    const recs = letterRecords(p, '2026-12-01');
    expect(recs).toHaveLength(16);
    expect(recs.find((r) => r.letter === 'K')).toEqual({ letter: 'K', best: 6, day: '2026-11-20', times: 3 });
    // M was played without finishing the day (no grade), A only on a day after today.
    expect(recs.find((r) => r.letter === 'M')).toMatchObject({ best: null, times: 0 });
    expect(recs.find((r) => r.letter === 'A')).toMatchObject({ best: null, times: 0 });
    expect(letterBestBefore(p, 'K', '2026-11-20')).toBe(4);
    expect(letterBestBefore(p, 'K', '2026-11-02')).toBe(null);
  });
});

