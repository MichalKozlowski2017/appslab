import { describe, expect, it } from 'vitest';
import { neighborTrip, NEIGHBORS, selfTrip } from './recipes.ts';
import { runToResume, sameTrip, startRun } from './run.ts';

describe('day run', () => {
  it('only today\'s errand is resumed', () => {
    const run = startRun(3, neighborTrip(NEIGHBORS[0]!));
    expect(runToResume(run, 3)).toBe(run);
    expect(runToResume(run, 4)).toBeNull();
    expect(runToResume(null, 3)).toBeNull();
  });

  it('a different neighbour or dishes is a new errand', () => {
    const a = neighborTrip(NEIGHBORS[0]!);
    expect(sameTrip(a, neighborTrip(NEIGHBORS[0]!))).toBe(true);
    expect(sameTrip(a, neighborTrip(NEIGHBORS[1]!))).toBe(false);
    expect(sameTrip(selfTrip(['pancakes']), selfTrip(['pancakes', 'tomatoSoup']))).toBe(false);
  });
});
