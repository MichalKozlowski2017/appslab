import type { Life } from './life.ts';

/** Games with a result. The points that make one button. */
export const GAMES = { fish: 12, cups: 2 } as const;
export type GameId = keyof typeof GAMES;
/** The most buttons that all games together pay in a day. */
export const MOST_BUTTONS = 6;

export interface Arcade { best: Partial<Record<GameId, number>>; day: string; paid: number }

/** Pays for a game and keeps the record. */
export function reward(life: Life, game: GameId, score: number, now: number): { buttons: number; best: number; record: boolean } {
  const { arcade } = life;
  const today = new Date(now).toDateString();
  if (arcade.day !== today) Object.assign(arcade, { day: today, paid: 0 });
  const buttons = Math.min(MOST_BUTTONS - arcade.paid, Math.floor(score / GAMES[game]));
  arcade.paid += buttons;
  life.buttons += buttons;
  const before = arcade.best[game] ?? 0;
  const best = Math.max(before, score);
  arcade.best[game] = best;
  return { buttons, best, record: score > before };
}
