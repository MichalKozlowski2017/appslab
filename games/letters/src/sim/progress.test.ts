import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DAILY_LETTERS, DAILY_POOL, dailyRound, dayKey, daysBetween, nextDay, weekKey } from './calendar.ts';
import { CATEGORIES, type DictEntry, playableLetters } from './dictionary.ts';
import { DRUM_ALPHABET } from './locales/keyboard-pl.ts';
import { averageDaily, currentStreak, dailyTimeLeft, type DayResult, finalizeExpiredDaily, finishDaily, freshProgress, migrate, recordDaily, recordRanked, recordRound, snapshotDaily, startDaily, weeklyBest } from './progress.ts';

const dict = (id: string): DictEntry[] =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../../public/dict', `${id}.json`), 'utf8')) as DictEntry[];
const dicts = Object.fromEntries(CATEGORIES.map((c) => [c, dict(c)]));

const result = (score: number): Omit<DayResult, 'done'> => ({ letter: 'K', categories: ['city'], score, max: 10, answers: ['Kalisz'], levels: [1] });

describe('calendar', () => {
  it('day keys and distances', () => {
    expect(dayKey(new Date(2026, 10, 30, 23, 59))).toBe('2026-11-30');
    expect(nextDay('2026-11-30')).toBe('2026-12-01');
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  });

  it('the same day gives the same letter and columns, other days vary', () => {
    const a = dailyRound('2026-12-01');
    expect(dailyRound('2026-12-01')).toEqual(a);
    const week = Array.from({ length: 7 }, (_, i) => dailyRound(`2026-12-0${i + 1}`).letter);
    expect(new Set(week).size).toBeGreaterThan(2);
    expect(a.categories.length).toBe(4);
  });

  it('golden days: the letter of a date never changes between versions', () => {
    expect(['2026-12-01', '2026-12-24', '2027-01-01'].map((d) => dailyRound(d))).toMatchSnapshot();
  });

  it('frozen daily letters stay playable in every set of columns', () => {
    const n = DAILY_POOL.length;
    for (let a = 0; a < n; a++)
      for (let b = a + 1; b < n; b++)
        for (let c = b + 1; c < n; c++)
          for (let e = c + 1; e < n; e++) {
            const cats = [a, b, c, e].map((i) => DAILY_POOL[i]!);
            expect(playableLetters(DAILY_LETTERS, dicts, cats, 5)).toEqual([...DAILY_LETTERS]);
          }
  });
});

describe('weekly record', () => {
  it('weeks start on Monday', () => {
    expect(weekKey(new Date(2026, 10, 29))).toBe('2026-W48');
    expect(weekKey(new Date(2026, 10, 30))).toBe('2026-W49');
    expect(weekKey(new Date(2027, 0, 1))).toBe('2026-W53');
  });

  it('keeps the best round of the week and resets the next week', () => {
    const p = freshProgress();
    expect(recordRanked(p, '2026-W49', 20)).toBe(true);
    expect(recordRanked(p, '2026-W49', 15)).toBe(false);
    expect(weeklyBest(p, '2026-W49')).toBe(20);
    expect(weeklyBest(p, '2026-W50')).toBe(0);
    expect(recordRanked(p, '2026-W50', 5)).toBe(true);
    expect(p.weekly).toEqual({ week: '2026-W50', best: 5, rounds: 1 });
  });
});

describe('progress', () => {
  it('streak grows day by day and resets after a gap', () => {
    const p = freshProgress();
    recordDaily(p, '2026-12-01', result(20));
    recordDaily(p, '2026-12-02', result(25));
    expect(p.streak.count).toBe(2);
    expect(currentStreak(p, '2026-12-03')).toBe(2);
    expect(currentStreak(p, '2026-12-04')).toBe(0);
    recordDaily(p, '2026-12-05', result(30));
    expect(p.streak.count).toBe(1);
    expect(p.streak.best).toBe(2);
  });

  it('one attempt per day', () => {
    const p = freshProgress();
    expect(recordDaily(p, '2026-12-01', result(20))).toBe(true);
    expect(recordDaily(p, '2026-12-01', result(40))).toBe(false);
    expect(p.days['2026-12-01']!.score).toBe(20);
  });

  it('a clock set back keeps the streak, and a wrong future date does not lock it', () => {
    const p = freshProgress();
    recordDaily(p, '2026-12-05', result(20));
    recordDaily(p, '2026-12-06', result(20));
    expect(currentStreak(p, '2026-12-01')).toBe(2);
    recordDaily(p, '2026-12-01', result(20));
    expect(p.streak.count).toBe(2);
    recordDaily(p, '2026-12-02', result(20));
    expect(p.streak.count).toBe(3);
  });

  it('a daily without any stamp does not grow the streak', () => {
    const p = freshProgress();
    recordDaily(p, '2026-12-01', result(20));
    recordDaily(p, '2026-12-02', { ...result(0), answers: [''], levels: [-1] });
    expect(currentStreak(p, '2026-12-02')).toBe(1);
    expect(currentStreak(p, '2026-12-03')).toBe(0);
  });

  it('an interrupted daily resumes with the time that passed, then counts its stamps', () => {
    const p = freshProgress();
    const t0 = 1_000_000;
    startDaily(p, '2026-12-01', { letter: 'K', categories: ['city'], max: 10, startedAt: t0, seconds: 60 });
    snapshotDaily(p, '2026-12-01', { typed: ['Kalisz'], answers: ['Kalisz'], levels: [1], score: 8 });
    expect(dailyTimeLeft(p.days['2026-12-01']!, t0 + 20_000)).toBe(40);
    expect(finalizeExpiredDaily(p, '2026-12-01', t0 + 20_000)).toBe(false);
    expect(finalizeExpiredDaily(p, '2026-12-01', t0 + 61_000)).toBe(true);
    expect(p.days['2026-12-01']!).toMatchObject({ done: true, score: 8 });
    expect(p.streak.count).toBe(1);
  });

  it('a started daily counts even if the app is closed before the end', () => {
    const p = freshProgress();
    expect(startDaily(p, '2026-12-01', { letter: 'K', categories: ['city'], max: 10 })).toBe(true);
    expect(startDaily(p, '2026-12-01', { letter: 'K', categories: ['city'], max: 10 })).toBe(false);
    expect(p.days['2026-12-01']!.done).toBe(false);
    expect(finishDaily(p, '2026-12-01', result(7))).toBe(true);
    expect(finishDaily(p, '2026-12-01', result(9))).toBe(false);
    expect(p.days['2026-12-01']!.score).toBe(7);
  });

  it('rounds, record, collection and average', () => {
    const p = freshProgress();
    recordRound(p, 30, [{ category: 'city', word: 'Kalisz' }]);
    recordRound(p, 22, [{ category: 'city', word: 'Kalisz' }, { category: 'name', word: 'Kamil' }]);
    expect(p.rounds).toBe(2);
    expect(p.bestScore).toBe(30);
    expect(p.words.city).toEqual(['Kalisz']);
    recordDaily(p, '2026-12-01', result(20));
    recordDaily(p, '2026-12-02', result(31));
    expect(averageDaily(p)).toBe(26);
  });

  it('an old or broken save migrates to the current shape', () => {
    expect(migrate(null).settings.sound).toBe(true);
    const old = migrate({ rounds: 5 } as never);
    expect(old.rounds).toBe(5);
    expect(old.streak.count).toBe(0);
    expect(old.settings.keyHaptics).toBe(true);
  });
});

describe('column pool', () => {
  it('every set of 4 columns from the pool has at least 14 playable letters', () => {
    const n = CATEGORIES.length;
    for (let a = 0; a < n; a++)
      for (let b = a + 1; b < n; b++)
        for (let c = b + 1; c < n; c++)
          for (let e = c + 1; e < n; e++) {
            const cats = [a, b, c, e].map((i) => CATEGORIES[i]!);
            expect(playableLetters(DRUM_ALPHABET, dicts, cats).length, cats.join(',')).toBeGreaterThanOrEqual(14);
          }
  });
});
