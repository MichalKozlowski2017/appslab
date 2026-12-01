import { describe, expect, it } from 'vitest';
import { duelEndAt, duelOutcome, freshSchool, ghostProfileOf, recordDuel, settlePending, startDuel, TOP_LEVEL, WINS_TO_PROMOTE } from './school.ts';

describe('school', () => {
  it('three wins promote to the next class; a loss ends the streak but takes no wins away', () => {
    const s = freshSchool();
    expect(recordDuel(s, 'win').promoted).toBe(false);
    expect(recordDuel(s, 'loss').promoted).toBe(false);
    expect(s).toMatchObject({ level: 1, wins: 1, streak: 0, bestStreak: 1 });
    recordDuel(s, 'tie');
    expect(s.wins).toBe(1);
    recordDuel(s, 'win');
    expect(recordDuel(s, 'win').promoted).toBe(true);
    expect(s).toMatchObject({ level: 2, wins: 0, streak: 2, duels: 5, won: 3 });
  });

  it('the professor is the last level', () => {
    const s = { ...freshSchool(), level: TOP_LEVEL };
    for (let i = 0; i < WINS_TO_PROMOTE + 1; i++) expect(recordDuel(s, 'win').promoted).toBe(false);
    expect(s.level).toBe(TOP_LEVEL);
    expect(s.streak).toBe(WINS_TO_PROMOTE + 1);
  });

  it('ghosts get stronger class by class', () => {
    const low = ghostProfileOf(1);
    const high = ghostProfileOf(TOP_LEVEL);
    expect(high.knows).toBeGreaterThan(low.knows);
    expect(high.breadth).toBeGreaterThan(low.breadth);
    expect(high.speed).toBeGreaterThan(low.speed);
    expect(high.think[1]).toBeLessThan(low.think[1]);
    expect(duelOutcome(10, 9)).toBe('win');
    expect(duelOutcome(9, 9)).toBe('tie');
  });

  it('giving up while ahead does not stop the ghost; its STOP or the player full sheet do', () => {
    expect(duelEndAt({ ghostStop: null, playerFilled: null, seconds: 60 })).toBe(60);
    expect(duelEndAt({ ghostStop: 31.5, playerFilled: null, seconds: 60 })).toBe(31.5);
    expect(duelEndAt({ ghostStop: null, playerFilled: 22, seconds: 60 })).toBe(22);
  });

  it('a duel left open by a killed app counts as lost', () => {
    const s = freshSchool();
    recordDuel(s, 'win');
    recordDuel(s, 'win');
    startDuel(s);
    expect(settlePending(s)).toBe(true);
    expect(s).toMatchObject({ streak: 0, wins: 2, duels: 3, pending: false });
    expect(settlePending(s)).toBe(false);
    startDuel(s);
    recordDuel(s, 'win');
    expect(s.pending).toBe(false);
  });
});
