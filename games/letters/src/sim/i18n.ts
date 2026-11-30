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
