import { describe, expect, it } from 'vitest';
import { daysSince, statsContext } from './stats.ts';

describe('stats context', () => {
  it('counts days since the first launch', () => {
    expect(daysSince('2026-11-28', '2026-11-30')).toBe(2);
    expect(daysSince(undefined, '2026-11-30')).toBe(0);
    expect(daysSince('2026-12-01', '2026-11-30')).toBe(0);
  });

  it('describes the trial without anything about the child', () => {
    expect(statsContext({ firstDay: '2026-11-29' }, '2026-11-29')).toEqual({ day: 0, full: false, trial: 'none' });
    expect(statsContext({ firstDay: '2026-11-20', trialStarted: true, trialStart: '2026-11-29' }, '2026-11-30')).toEqual({ day: 10, full: false, trial: 'active' });
    expect(statsContext({ trialStarted: true, trialStart: '2026-11-01' }, '2026-11-30').trial).toBe('ended');
    expect(statsContext({ full: true }, '2026-11-30').full).toBe(true);
    expect(Object.keys(statsContext({}, '2026-11-30')).sort()).toEqual(['day', 'full', 'trial']);
  });
});
