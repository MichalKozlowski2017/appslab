import { FURNITURE, type FurnitureId, type HatId } from './decor.ts';
import { age, type Life } from './life.ts';

/** Days with a present: month and day. */
const CALENDAR = {
  '12-06': 'mikolajki', '12-24': 'christmas', '01-01': 'new-year', '02-17': 'cat-day', '10-04': 'animal-day',
} as const;
export type HolidayId = (typeof CALENDAR)[keyof typeof CALENDAR] | 'birthday';

const PRESENTS: Record<HolidayId, { hat: HatId } | { piece: FurnitureId }> = {
  mikolajki: { hat: 'santa' }, christmas: { piece: 'xmas-tree' }, 'new-year': { hat: 'party' }, 'cat-day': { hat: 'bow' }, 'animal-day': { hat: 'wreath' }, birthday: { hat: 'party' },
};
/** For something it has already. */
export const HOLIDAY_BUTTONS = 12;
const MONTH = 30;

export interface Present {
  id: HolidayId;
  /** What it is, as in the shop, or buttons. */
  hat: HatId | null;
  piece: FurnitureId | null;
  buttons: number;
}

/** What is celebrated on this day (`dayKey`): a feast, or another month together. */
export function holiday(day: string, life: Life): HolidayId | null {
  const together = Math.floor(age(life));
  return CALENDAR[day.slice(5) as keyof typeof CALENDAR] ?? (together > 0 && together % MONTH === 0 ? 'birthday' : null);
}

/** Gives today's present and puts it on or up. */
export function unwrap(life: Life, id: HolidayId): Present {
  const present = PRESENTS[id];
  const hat = 'hat' in present ? present.hat : null;
  const piece = 'piece' in present ? present.piece : null;
  const slot = piece ? FURNITURE[piece].slot : 'hat';
  const key = `${slot}:${hat ?? piece}`;
  const had = life.owned.includes(key);
  if (had) life.buttons += HOLIDAY_BUTTONS;
  else life.owned.push(key);
  life.decor[slot] = (hat ?? piece)!;
  return { id, hat, piece, buttons: had ? HOLIDAY_BUTTONS : 0 };
}
