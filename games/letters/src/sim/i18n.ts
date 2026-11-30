/**
 * On-screen texts. Keys are English ids; dictionaries live in sim/locales/<lang>.ts.
 * Placeholders in braces: tr('score', { v: 42 }).
 */
import { PL } from './locales/pl.ts';

const DICT: Record<string, Record<string, string>> = { pl: PL };
const current = 'pl';

export function tr(key: string, vars?: Record<string, string | number>): string {
  let s = DICT[current]?.[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** BCP 47 locale of the current language (dates, numbers). */
export const locale = (): string => 'pl-PL';

/** Polish plural form: one, a few (2-4, not 12-14), many (keys key_1, key_2, key_5). */
export function trCount(key: string, n: number): string {
  const tens = n % 100;
  const units = n % 10;
  const form = n === 1 ? '1' : units >= 2 && units <= 4 && (tens < 12 || tens > 14) ? '2' : '5';
  return tr(`${key}_${form}`, { n });
}
