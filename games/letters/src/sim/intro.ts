/**
 * First-time cards (the Pixi side is src/intro.ts): how many rules each card has, and the numbers in them taken
 * from the rules themselves, so tuning a rule can never leave a card saying something else (owner-28).
 */
import { COLUMNS } from './calendar.ts';
import { LIST_RULES } from './list.ts';
import { WINS_TO_PROMOTE } from './school.ts';
import { SHEET_RULES } from './sheet.ts';

export type IntroId = 'school' | 'daily' | 'list' | 'training';

/** Rules on each card (locale keys `intro_<id>_<n>`, title `intro_<id>_title`). */
export const INTRO_LINES: Record<IntroId, number> = { school: 5, daily: 4, list: 3, training: 2 };

/** Values for the card texts. */
export function introVars(): Record<string, string | number> {
  const r = SHEET_RULES;
  return {
    columns: COLUMNS,
    seconds: r.seconds,
    first: `${r.firstBase}–${r.firstBase + 5 * r.firstRarity}`,
    bonus: r.fullBonus,
    wins: WINS_TO_PROMOTE,
    listSeconds: LIST_RULES.seconds,
  };
}
