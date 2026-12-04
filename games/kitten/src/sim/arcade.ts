import type { Life } from './life.ts';

/** Games with a result. The points that make one button. */
export const GAMES = { fish: 12, cups: 2, hurdles: 8 } as const;
export type GameId = keyof typeof GAMES;
/** The most buttons that all games together pay in a day, until the next `payday`. */
export const MOST_BUTTONS = 4;

export interface Arcade { best: Partial<Record<GameId, number>>; paid: number }

/** Pays for a game and keeps the record. */
export function reward(life: Life, game: GameId, score: number): { buttons: number; best: number; record: boolean } {
  const { arcade } = life;
  // A save from a time with a higher limit may be over it.
  const buttons = Math.max(0, Math.min(MOST_BUTTONS - arcade.paid, Math.floor(score / GAMES[game])));
  arcade.paid += buttons;
  life.buttons += buttons;
  const before = arcade.best[game] ?? 0;
  const best = Math.max(before, score);
  arcade.best[game] = best;
  return { buttons, best, record: score > before };
}
