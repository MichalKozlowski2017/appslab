import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Rng } from '@appslab/core';
import { DAILY_CYCLES_FROM, DAILY_GAP, DAILY_LETTERS, DAILY_POOL, dailyLadder, dailyRound, dayKey, daysBetween, LADDER_HARD, nextDay, pickFresh, pickSchoolRound, specialFits, weekKey } from './calendar.ts';
import { gradeOf, toNextGrade } from './grade.ts';
import { ALL_CATEGORIES, CATEGORIES, type DictEntry, isSpecial, LetterIndex, playableLetters, SPECIAL_CATEGORIES } from './dictionary.ts';
import { DRUM_ALPHABET } from './locales/keyboard-pl.ts';
import { averageDaily, currentStreak, dailyTimeLeft, type DayResult, dayTotal, finalizeExpiredDaily, finalizeExpiredLists, finishDaily, finishList, ladderStage, listTimeLeft, snapshotList, startList, freshProgress, migrate, NO_ADS_OFFER_ID, noteFullAd, recordDaily, recordRanked, recordRound, snapshotDaily, startDaily, usedThisWeek, weeklyBest } from './progress.ts';

const dict = (id: string): DictEntry[] =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../../public/dict', `${id}.json`), 'utf8')) as DictEntry[];
const dicts = Object.fromEntries(ALL_CATEGORIES.map((c) => [c, dict(c)]));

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

  it('days before the cycles keep the letters they were played with', () => {
    expect(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'].map((d) => dailyRound(d).letter)).toEqual(['L', 'A', 'D', 'D']);
  });

  it('from the cycles on a letter of the day comes back after DAILY_GAP + 1 days at the soonest (3 years)', () => {
    const seen = new Map<string, number>();
    let key = DAILY_CYCLES_FROM;
    for (let [y, m, d] = [2026, 11, 3 - DAILY_GAP]; d < 3; d++) seen.set(dailyRound(dayKey(new Date(y, m, d))).letter, d - 3);
    for (let i = 0; i < 365 * 3; i++) {
      const letter = dailyRound(key).letter;
      const last = seen.get(letter);
      if (last !== undefined) expect(i - last, `${key} ${letter}`).toBeGreaterThan(DAILY_GAP);
      seen.set(letter, i);
      key = nextDay(key);
    }
  });

  it('every letter once per cycle', () => {
    const [y, m, d] = DAILY_CYCLES_FROM.split('-').map(Number) as [number, number, number];
    for (let c = 0; c < 5; c++) {
      const cycle = DAILY_LETTERS.map((_, i) => dailyRound(dayKey(new Date(y, m - 1, d + c * DAILY_LETTERS.length + i))).letter);
      expect([...cycle].sort()).toEqual([...DAILY_LETTERS].sort());
    }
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
    // ~2.5 s alone, over the default 5 s under the load of the full pnpm check: a red check must always mean a bug.
  }, 30_000);
});

describe('weekly record', () => {
  it('weeks reset like the Play Games weekly board: Sunday 07:00 UTC', () => {
    // Sunday 2026-11-29: before 07:00 UTC it is still the week that began on 2026-11-22.
    expect(weekKey(new Date(Date.UTC(2026, 10, 29, 6, 59)))).toBe('R-2026-11-22');
    expect(weekKey(new Date(Date.UTC(2026, 10, 29, 7, 0)))).toBe('R-2026-11-29');
    expect(weekKey(new Date(Date.UTC(2026, 11, 5, 23, 0)))).toBe('R-2026-11-29');
    expect(weekKey(new Date(Date.UTC(2027, 0, 1, 12, 0)))).toBe('R-2026-12-27');
  });

  it('collects the words of the week and forgets them with the week', () => {
    const p = freshProgress();
    recordRanked(p, 'R-2026-11-29', 300, ['city:alisz', 'name:amil']);
    recordRanked(p, 'R-2026-11-29', 250, ['city:alisz', 'country:enia']);
    expect([...usedThisWeek(p, 'R-2026-11-29')].sort()).toEqual(['city:alisz', 'country:enia', 'name:amil']);
    expect(usedThisWeek(p, 'R-2026-12-06').size).toBe(0);
    recordRanked(p, 'R-2026-12-06', 100, ['plant:lon']);
    expect(p.weekly.used).toEqual(['plant:lon']);
    // A clock set back to an earlier week keeps this week's record and words (code-12).
    expect(recordRanked(p, 'R-2026-11-29', 400, ['city:alisz'])).toBe(false);
    expect(p.weekly).toMatchObject({ week: 'R-2026-12-06', best: 100, used: ['plant:lon'] });
  });

  it('keeps the best round of the week and resets the next week', () => {
    const p = freshProgress();
    expect(recordRanked(p, '2026-W49', 20)).toBe(true);
    expect(recordRanked(p, '2026-W49', 15)).toBe(false);
    expect(weeklyBest(p, '2026-W49')).toBe(20);
    expect(weeklyBest(p, '2026-W50')).toBe(0);
    expect(recordRanked(p, '2026-W50', 5)).toBe(true);
    expect(p.weekly).toEqual({ week: '2026-W50', best: 5, rounds: 1, used: [] });
  });
});

describe('progress', () => {
  it('first-time cards: an old save has none seen, a new save keeps them', () => {
    expect(migrate({ bestScore: 10 } as never).intro).toEqual([]);
    expect(migrate({ ...freshProgress(), intro: ['school'] }).intro).toEqual(['school']);
    expect(migrate({ bestScore: 10 } as never).noAds).toBe(false);
    expect(migrate({ ...freshProgress(), noAds: true }).noAds).toBe(true);
  });

  it('streak grows day by day and resets after a gap', () => {
    const p = freshProgress();
    recordDaily(p, '2026-12-01', result(20));
    recordDaily(p, '2026-12-02', result(25));
    expect(p.streak.count).toBe(2);
    expect(currentStreak(p, '2026-12-03')).toBe(2);
    // One missed day is forgiven (rest day), two are not.
    expect(currentStreak(p, '2026-12-04')).toBe(2);
    expect(currentStreak(p, '2026-12-05')).toBe(0);
    recordDaily(p, '2026-12-05', result(30));
    expect(p.streak.count).toBe(1);
    expect(p.streak.best).toBe(2);
  });

  it('a rest day left in the future by a clock set forward does not block the next one (code-12)', () => {
    const p = freshProgress();
    p.streak.freeDay = '2027-06-09';
    recordDaily(p, '2026-12-01', result(20));
    recordDaily(p, '2026-12-03', result(20));
    expect(p.streak.count).toBe(2);
  });

  it('the rest day is forgiven once in 7 days', () => {
    const p = freshProgress();
    recordDaily(p, '2026-12-01', result(20));
    recordDaily(p, '2026-12-03', result(20)); // 12-02 missed: forgiven
    expect(p.streak.count).toBe(2);
    expect(p.streak.freeDay).toBe('2026-12-02');
    expect(currentStreak(p, '2026-12-05')).toBe(0); // 12-04 missed too soon after the last rest day
    recordDaily(p, '2026-12-05', result(20));
    expect(p.streak.count).toBe(1);
    recordDaily(p, '2026-12-06', result(20));
    recordDaily(p, '2026-12-08', result(20)); // 12-07 missed, 5 days after the rest day: not yet
    expect(p.streak.count).toBe(1);
    recordDaily(p, '2026-12-09', result(20));
    recordDaily(p, '2026-12-11', result(20)); // 12-10 missed, 8 days after: forgiven
    expect(p.streak.count).toBe(3);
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
    expect(currentStreak(p, '2026-12-03')).toBe(1); // 12-02 counts as the forgiven rest day
    expect(currentStreak(p, '2026-12-04')).toBe(0);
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

  it('version 1 scores move to the x10 scale (stamps 5..10 became 50..100)', () => {
    const v1 = {
      version: 1,
      bestScore: 31,
      weekly: { week: '2026-W49', best: 38, rounds: 4 },
      days: { '2026-12-01': { letter: 'K', categories: ['city'], score: 31, max: 40, answers: [], levels: [], done: true } },
    } as never;
    const p = migrate(v1);
    expect(p.version).toBe(2);
    expect(p.bestScore).toBe(310);
    expect(p.weekly.best).toBe(380);
    expect(p.weekly.used).toEqual([]);
    expect(p.days['2026-12-01']).toMatchObject({ score: 310, max: 400 });
    expect(p.streak.freeDay).toBe('');
    // A version 2 save is not scaled again.
    expect(migrate(p).bestScore).toBe(310);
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

describe('fresh letters', () => {
  it('a duel avoids the recent letters, fewer of them when the columns leave no other', () => {
    const rng = new Rng(7);
    for (let i = 0; i < 50; i++) expect(['A', 'B', 'C']).not.toContain(pickFresh(rng, ['A', 'B', 'C', 'D'], ['A', 'B', 'C']));
    // Only A and B are playable and both are recent: the newest half (B) is avoided.
    for (let i = 0; i < 50; i++) expect(pickFresh(rng, ['A', 'B'], ['A', 'B'])).toBe('A');
    expect(pickFresh(rng, ['A'], ['A'])).toBe('A');
  });

  it('School rounds do not repeat a letter of the last eight duels', () => {
    const rng = new Rng(11);
    const recent: string[] = [];
    for (let i = 0; i < 20; i++) {
      const { letter } = pickSchoolRound(rng, DRUM_ALPHABET, dicts, undefined, undefined, recent);
      expect(recent).not.toContain(letter);
      recent.push(letter);
      if (recent.length > 8) recent.shift();
    }
  }, 30_000);
});

describe('special column', () => {
  const draw = (seed: number, chance?: number) => pickSchoolRound(new Rng(seed), DRUM_ALPHABET, dicts, chance);

  it('comes now and then, always last, on a letter where it has enough well-known answers', () => {
    let special = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const r = draw(seed);
      expect(r.categories).toHaveLength(4);
      expect(r.categories.slice(0, 3).some(isSpecial)).toBe(false);
      const last = r.categories[3]!;
      if (!isSpecial(last)) continue;
      special++;
      expect(specialFits(new LetterIndex(last, r.letter, dicts[last]!))).toBe(true);
      expect(playableLetters([r.letter], dicts, r.categories)).toEqual([r.letter]);
    }
    // About a quarter of 80 rounds (each draw builds the big town index, so the sample stays small).
    expect(special).toBeGreaterThan(8);
    expect(special).toBeLessThan(34);
  }, 60_000);

  it('never with chance 0, always with chance 1; every special category has letters of its own', () => {
    for (let seed = 1; seed <= 12; seed++) {
      expect(draw(seed, 0).categories.some(isSpecial)).toBe(false);
      expect(isSpecial(draw(seed, 1).categories[3]!)).toBe(true);
    }
    // Pinned, not recomputed: letters with only niche brands (G: Geely, Genesis; I: Iveco, Isuzu) stay out.
    const fits = Object.fromEntries(SPECIAL_CATEGORIES.map((c) => [c, DRUM_ALPHABET.filter((l) => specialFits(new LetterIndex(c, l, dicts[c]!))).join(' ')]));
    expect(fits).toEqual({
      carbrand: 'A B C D F H L M P R S T',
      job: 'A B C D E F G H I K L M N O P R S T W Z',
      sport: 'B C F J K M N P R S T W Z',
      dish: 'B C D F G J K M N O P R S T Z',
    });
  }, 60_000);
});

describe('day ladder', () => {
  const day = '2026-12-01';
  const played = () => {
    const p = freshProgress();
    recordDaily(p, day, { ...result(200), max: 400 });
    return p;
  };

  it('goes card 1, card 2, card 3, done; each card once and in order', () => {
    const p = freshProgress();
    expect(ladderStage(p.days[day])).toEqual({ kind: 'card1' });
    expect(startList(p, day, 0, { category: 'city', startedAt: 0, seconds: 60 })).toBe(false);
    recordDaily(p, day, { ...result(200), max: 400 });
    expect(ladderStage(p.days[day])).toEqual({ kind: 'list', index: 0, resume: false });
    expect(startList(p, day, 1, { category: 'plant', startedAt: 0, seconds: 60 })).toBe(false);
    expect(startList(p, day, 0, { category: 'city', startedAt: 0, seconds: 60, par: 1600 })).toBe(true);
    expect(startList(p, day, 0, { category: 'city', startedAt: 0, seconds: 60 })).toBe(false);
    expect(ladderStage(p.days[day])).toEqual({ kind: 'list', index: 0, resume: true });
    snapshotList(p, day, 0, ['Kalisz'], 80);
    expect(finishList(p, day, 0, ['Kalisz', 'Kutno'], 170)).toBe(true);
    expect(finishList(p, day, 0, ['Kalisz'], 999)).toBe(false);
    expect(startList(p, day, 1, { category: 'plant', startedAt: 0, seconds: 60 })).toBe(true);
    expect(finishList(p, day, 1, ['Klon'], 60, gradeOf)).toBe(true);
    expect(ladderStage(p.days[day])).toEqual({ kind: 'done' });
    expect(dayTotal(p.days[day]!)).toBe(430);
    expect(p.days[day]!.par).toBe(1600);
    expect(p.days[day]!.grade).toBe(gradeOf(430, 1600));
  });

  it('an interrupted list card resumes with the time that passed, then counts its words', () => {
    const p = played();
    startList(p, day, 0, { category: 'city', startedAt: 1_000_000, seconds: 60, par: 1500 });
    snapshotList(p, day, 0, ['Kalisz'], 80);
    const card = p.days[day]!.lists![0]!;
    expect(listTimeLeft(card, 1_000_000 + 20_000)).toBeCloseTo(40);
    expect(finalizeExpiredLists(p, 1_000_000 + 30_000)).toBe(false);
    expect(finalizeExpiredLists(p, 1_000_000 + 61_000)).toBe(true);
    expect(card).toMatchObject({ done: true, words: ['Kalisz'], score: 80 });
    expect(ladderStage(p.days[day])).toEqual({ kind: 'list', index: 1, resume: false });
  });

  it('a card left open on another day closes too, and the used play time survives a clock set back', () => {
    const p = played();
    startList(p, day, 0, { category: 'city', startedAt: 1_000_000, seconds: 60, par: 1500 });
    snapshotList(p, day, 0, ['Kalisz'], 80, 50);
    snapshotList(p, day, 0, ['Kalisz'], 80, 20);
    expect(p.days[day]!.lists![0]!.used).toBe(50);
    expect(finalizeExpiredLists(p, 9_000_000)).toBe(true);
    expect(p.days[day]!.lists![0]!.done).toBe(true);
  });
});

describe('grade of the day', () => {
  it('maps the day total against the par onto 1..6', () => {
    expect(gradeOf(0, 1000)).toBe(1);
    expect(gradeOf(50, 1000)).toBe(2);
    expect(gradeOf(749, 1000)).toBe(3);
    expect(gradeOf(750, 1000)).toBe(4);
    expect(gradeOf(1650, 1000)).toBe(6);
    expect(toNextGrade(650, 1000)).toEqual({ grade: 4, points: 100 });
    expect(toNextGrade(2000, 1000)).toBeNull();
  });

  it('the ladder of a date is frozen (golden)', () => {
    // Snapshot: changing the seed, the RNG or LADDER_HARD changes these days and must be deliberate (code-21).
    expect(['2026-12-01', '2026-12-24', '2027-01-01', '2027-03-15'].map((d) => dailyLadder(d))).toMatchSnapshot();
    for (let i = 0; i < 40; i++) {
      const d = new Date(2027, 0, 1 + i);
      const L = dailyLadder(dayKey(d));
      expect(['city', 'name']).toContain(L.lists[0]);
      expect([...(LADDER_HARD[L.letter] ?? []), 'city', 'name']).toContain(L.lists[1]);
      expect(L.lists[0]).not.toBe(L.lists[1]);
    }
  });

  it('every frozen card 3 column still has enough answers on its letter', () => {
    const read = (id: string) => JSON.parse(readFileSync(join(import.meta.dirname, '../../public/dict', `${id}.json`), 'utf8'));
    for (const [letter, cats] of Object.entries(LADDER_HARD))
      for (const c of cats) expect(new LetterIndex(c, letter, read(c)).answers.length, `${letter} ${c}`).toBeGreaterThanOrEqual(12);
  });
});

describe('school in the save', () => {
  it('an old save gets a fresh school', () => {
    expect(migrate({ version: 2 } as never).school).toMatchObject({ level: 1, wins: 0, streak: 0 });
    expect(migrate({ version: 2, school: { level: 4 } } as never).school).toMatchObject({ level: 4, wins: 0 });
  });
});

describe('no ads offer', () => {
  it('comes once, after the third full-screen ad, and never to a buyer', () => {
    const p = freshProgress();
    expect([noteFullAd(p), noteFullAd(p), noteFullAd(p)]).toEqual([false, false, true]);
    p.intro.push(NO_ADS_OFFER_ID);
    expect(noteFullAd(p)).toBe(false);
    const buyer = { ...freshProgress(), noAds: true, fullAds: 5 };
    expect(noteFullAd(buyer)).toBe(false);
  });

  it('an older save starts the count at zero, a broken one too', () => {
    expect(migrate({ bestScore: 10 } as never).fullAds).toBe(0);
    expect(migrate({ ...freshProgress(), fullAds: -2 }).fullAds).toBe(0);
    expect(migrate({ ...freshProgress(), fullAds: 4 }).fullAds).toBe(4);
  });
});
