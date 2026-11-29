import { describe, expect, it } from 'vitest';
import { features, isNew, markSeen, UNLOCK_DAY } from './progress.ts';

const at = (day: number, piggy = 0, seen: string[] = [], upgrades: string[] = []) => features({ day, piggy, seen, upgrades });

describe('progress', () => {
  it('the first day is only a neighbour and a calm shop without a clock', () => {
    expect(at(0)).toEqual({ promos: false, timed: false, speedUps: false, forMe: false, home: false });
  });

  it('one new thing per day', () => {
    expect(at(UNLOCK_DAY.promos).promos).toBe(true);
    expect(at(UNLOCK_DAY.promos).forMe).toBe(false);
    expect(at(UNLOCK_DAY.forMe).forMe).toBe(true);
    expect(at(UNLOCK_DAY.forMe).speedUps).toBe(false);
    expect(at(UNLOCK_DAY.speedUps).speedUps).toBe(true);
  });

  it('home opens when the piggy bank can buy something, and stays open', () => {
    expect(at(3, 500).home).toBe(false);
    expect(at(3, 1500).home).toBe(true);
    expect(at(1, 5000).home).toBe(false); // not before cooking for yourself
    expect(at(UNLOCK_DAY.forMe, 5000).home).toBe(false); // nor on the cookbook day
    expect(at(3, 0, ['home']).home).toBe(true);
    expect(at(3, 0, [], ['breadBox']).home).toBe(true);
  });

  it('intros are shown once', () => {
    const seen = markSeen([], 'promos');
    expect(isNew(seen, 'promos')).toBe(false);
    expect(isNew(seen, 'cookbook')).toBe(true);
    expect(markSeen(seen, 'promos')).toEqual(['promos']);
  });
});
