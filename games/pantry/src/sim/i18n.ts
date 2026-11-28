/**
 * On-screen texts. Keys are English ids; dictionaries live in sim/locales/<lang>.ts (Polish first, English later).
 * Placeholders in braces: tr('money', { v: '4,29' }).
 */
import { PL } from './locales/pl.ts';

const DICT: Record<string, Record<string, string>> = { pl: PL };
let current = 'pl';

export function setLang(lang: string): void {
  if (DICT[lang]) current = lang;
}

export function tr(key: string, vars?: Record<string, string | number>): string {
  let s = DICT[current]?.[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export const dictionaries = DICT;
