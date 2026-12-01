/**
 * The School (owner, 2026-12-01: "a model that makes you want to play and is fun"): every ranked round is a duel
 * with a visible ghost of your class. Three wins promote you to the next class with a stronger ghost; a loss takes
 * nothing away, it only ends the win streak. Classes 1-8, then the final exam, then three university years, then
 * "professor" for good.
 */
import type { GhostProfile } from './ghost.ts';

/** Wins needed in a class to be promoted. */
export const WINS_TO_PROMOTE = 3;
/** Last level: the professor's chair, no promotion beyond it. */
export const TOP_LEVEL = 13;

export interface School {
  /** 1..8 classes, 9 final exam, 10..12 university, 13 professor. */
  level: number;
  /** Wins in the current class (0..WINS_TO_PROMOTE-1). */
  wins: number;
  /** Duels won in a row. */
  streak: number;
  bestStreak: number;
  duels: number;
  won: number;
  /** A duel started and not settled yet: an app killed mid-duel counts it as lost (no streak saved by quitting). */
  pending?: boolean;
}

export const freshSchool = (): School => ({ level: 1, wins: 0, streak: 0, bestStreak: 0, duels: 0, won: 0 });

export type DuelOutcome = 'win' | 'tie' | 'loss';

export const duelOutcome = (player: number, ghost: number): DuelOutcome => (player > ghost ? 'win' : player === ghost ? 'tie' : 'loss');

/** Records a duel; returns whether it promoted the player. */
export function recordDuel(s: School, outcome: DuelOutcome): { promoted: boolean } {
  s.pending = false;
  s.duels++;
  if (outcome !== 'win') {
    if (outcome === 'loss') s.streak = 0;
    return { promoted: false };
  }
  s.won++;
  s.streak++;
  s.bestStreak = Math.max(s.bestStreak, s.streak);
  if (s.level >= TOP_LEVEL) return { promoted: false };
  s.wins++;
  if (s.wins < WINS_TO_PROMOTE) return { promoted: false };
  s.level++;
  s.wins = 0;
  return { promoted: true };
}

/**
 * Until when the ghost's stamps count. Its own STOP ends the duel at its full sheet; a full sheet of the player
 * ends it at the player's; any other end (the clock, or giving up with Finish) lets the ghost play its whole round:
 * giving up while ahead must not win the duel.
 */
export function duelEndAt(end: { ghostStop: number | null; playerFilled: number | null; seconds: number }): number {
  if (end.ghostStop !== null) return end.ghostStop;
  if (end.playerFilled !== null) return end.playerFilled;
  return end.seconds;
}

/** Starts a duel (saved at once): settled by recordDuel, or as a loss by settlePending after the app was killed. */
export function startDuel(s: School): void {
  s.pending = true;
}

/** A duel left unsettled (app killed mid-round) counts as lost. True when one was settled. */
export function settlePending(s: School): boolean {
  if (!s.pending) return false;
  recordDuel(s, 'loss');
  return true;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * The ghost of a class: class 1 knows some popular answers and types slowly; the professor knows almost
 * everything, reaches for rarer answers and is quick. Tuned with the bot (scripts in the session, 2026-12-01).
 */
export function ghostProfileOf(level: number): GhostProfile {
  // Steeper early: a strong player meets resistance around the middle of primary school, not only at university.
  const t = Math.min(1, Math.max(0, (level - 1) / (TOP_LEVEL - 1))) ** 0.75;
  return {
    knows: lerp(0.6, 0.97, t),
    breadth: Math.round(lerp(6, 60, t)),
    think: [lerp(6, 1.5, t), lerp(11, 4, t)],
    speed: lerp(2, 4.5, t),
    lean: lerp(2.5, 0.9, t),
  };
}
