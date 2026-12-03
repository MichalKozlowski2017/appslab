import { describe, expect, it } from 'vitest';
import { freshProgress, migrate } from './progress.ts';
import { dailyTasks, recordTaskRound, TASKS, tasksDone, type TaskRound } from './tasks.ts';

const round = (mode: TaskRound['mode'], words: [string, number, number][], full = false): TaskRound => ({
  mode,
  words: words.map(([name, rarity, column]) => ({ name, rarity, column })),
  full,
});

describe('tasks of the day', () => {
  it('three a day, the same for everyone: the letter of the day first, at most one in the School', () => {
    for (let d = 1; d <= 60; d++) {
      const day = `2027-01-${String((d % 28) + 1).padStart(2, '0')}`;
      const t = dailyTasks(day);
      expect(t).toHaveLength(3);
      expect(t[0]).toBe('daily');
      expect(new Set(t).size).toBe(3);
      expect(t.filter((id) => TASKS[id].school).length).toBeLessThanOrEqual(1);
    }
    // Golden days: the tasks of a date never change between versions (code-21). Changing a pool changes them.
    // Before POOL_V2_FROM the first pool (what players saw), from it the longer one.
    expect(['2026-12-01', '2026-12-02'].map(dailyTasks)).toEqual([
      ['daily', 'polish', 'list10'],
      ['daily', 'schoolFull', 'shiny3'],
    ]);
    expect(['2026-12-03', '2026-12-24', '2027-01-01', '2027-03-15'].map(dailyTasks)).toEqual([
      ['daily', 'schoolFull', 'longword'],
      ['daily', 'list10', 'column4'],
      ['daily', 'longword', 'list10'],
      ['daily', 'list10', 'gold2'],
    ]);
    // Every task of the longer pool comes up in a year.
    const year = new Set(Array.from({ length: 365 }, (_, i) => dailyTasks(new Date(Date.UTC(2026, 11, 3) + i * 86_400_000).toISOString().slice(0, 10))).flat());
    expect(year.size).toBe(Object.keys(TASKS).length);
    const kinds = new Set(Array.from({ length: 40 }, (_, i) => dailyTasks(`2027-02-${String((i % 28) + 1).padStart(2, '0')}`).join()));
    expect(kinds.size).toBeGreaterThan(10);
  });

  it('every task can be met by a plain round', () => {
    expect(TASKS.gold.met(round('training', [['Kalisz', 4, 0]]))).toBe(true);
    expect(TASKS.shiny3.met(round('daily', [['A', 2, 0], ['B', 2, 1], ['C', 3, 2]]))).toBe(true);
    expect(TASKS.longword.met(round('school', [['Kołobrzeg', 0, 0]]))).toBe(false);
    expect(TASKS.longword.met(round('school', [['Świętochłowice', 0, 0]]))).toBe(true);
    expect(TASKS.polish.met(round('list', [['Łódź', 0, 0]]))).toBe(true);
    expect(TASKS.list10.met(round('list', Array.from({ length: 10 }, (_, i) => [`W${i}`, 0, 0] as [string, number, number])))).toBe(true);
    expect(TASKS.column4.met(round('school', [['A', 0, 1], ['B', 0, 1], ['C', 0, 1], ['D', 0, 1]]))).toBe(true);
    expect(TASKS.schoolFull.met(round('school', [], true))).toBe(true);
    expect(TASKS.schoolFull.met(round('daily', [], true))).toBe(false);
    expect(TASKS.fullRound.met(round('training', [], true))).toBe(true);
    expect(TASKS.fullRound.met(round('school', [], true))).toBe(false);
    expect(TASKS.short4.met(round('daily', [['Oslo', 0, 1]]))).toBe(true);
    expect(TASKS.short4.met(round('daily', [['Opole', 0, 1]]))).toBe(false);
    expect(TASKS.twoParts.met(round('list', [['Nowy Sącz', 0, 0]]))).toBe(true);
    expect(TASKS.twoParts.met(round('list', [['Kędzierzyn-Koźle', 0, 0]]))).toBe(true);
    expect(TASKS.twoParts.met(round('list', [['Nysa', 0, 0]]))).toBe(false);
    expect(TASKS.double.met(round('daily', [['Anna', 0, 2]]))).toBe(true);
    expect(TASKS.double.met(round('daily', [['Ania', 0, 2]]))).toBe(false);
    expect(TASKS.gold2.met(round('list', [['A', 4, 0], ['B', 5, 0]]))).toBe(true);
    expect(TASKS.gold2.met(round('list', [['A', 4, 0], ['B', 3, 0]]))).toBe(false);
    expect(TASKS.schoolGold.met(round('school', [['A', 4, 0]]))).toBe(true);
    expect(TASKS.schoolGold.met(round('training', [['A', 4, 0]]))).toBe(false);
  });

  it('met tasks are kept for the day, reported once, and a new day starts empty; an old save has none', () => {
    const p = freshProgress();
    const day = '2027-01-05';
    p.days[day] = { letter: 'K', categories: [], score: 0, max: 0, answers: [], levels: [], done: true };
    expect(recordTaskRound(p, day, round('daily', []))).toEqual(['daily']);
    expect(recordTaskRound(p, day, round('daily', []))).toEqual([]);
    expect(tasksDone(p, day)).toEqual(['daily']);
    expect(tasksDone(p, '2027-01-06')).toEqual([]);
    recordTaskRound(p, '2027-01-06', round('training', []));
    expect(p.tasks.day).toBe('2027-01-06');
    expect(migrate({ bestScore: 1 } as never).tasks).toEqual({ day: '', done: [] });
  });

  it('the letter of the day counts from the day itself: settled after a killed app, or played before this version', () => {
    const p = freshProgress();
    p.days['2027-01-05'] = { letter: 'K', categories: [], score: 0, max: 0, answers: [], levels: [], done: true };
    expect(tasksDone(p, '2027-01-05')).toEqual(['daily']);
    expect(tasksDone(p, '2027-01-06')).toEqual([]);
  });

  it("a round of yesterday's letter ending after midnight ticks nothing today (code-22)", () => {
    const p = freshProgress();
    p.days['2027-01-05'] = { letter: 'K', categories: [], score: 0, max: 0, answers: [], levels: [], done: true };
    expect(recordTaskRound(p, '2027-01-06', round('daily', [['Kalisz', 5, 0]]), '2027-01-05')).toEqual([]);
    expect(tasksDone(p, '2027-01-06')).toEqual([]);
  });
});
