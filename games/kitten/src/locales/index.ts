/**
 * On-screen texts in the phone's language, chosen once when the game loads (`?lang=de` forces one, e.g. for shots).
 * Every dictionary has the type of the Polish one (`Texts`), so a missing or extra text fails the typecheck.
 * Outside the list: English.
 */
import { de } from './de.ts';
import { en } from './en.ts';
import { es } from './es.ts';
import { fr } from './fr.ts';
import { it } from './it.ts';
import { pl, type Texts } from './pl.ts';
import { pt } from './pt.ts';

export const LANGS = ['pl', 'en', 'de', 'es', 'fr', 'pt', 'it'] as const;
export type Lang = (typeof LANGS)[number];

export const dictionaries: Record<Lang, Texts> = { pl, en, de, es, fr, pt, it };

/** The first phone language we have (e.g. "de-AT" → de, "pt-PT" → pt), else English. */
export function pickLang(wanted: readonly string[]): Lang {
  for (const l of wanted) {
    const code = l.toLowerCase().slice(0, 2);
    if ((LANGS as readonly string[]).includes(code)) return code as Lang;
  }
  return 'en';
}

const forced = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lang');
declare global {
  /** iOS: the game's languages in the order iOS picked them (SceneDelegate.swift); the web view itself reports only one. */
  interface Window { appLanguages?: string[] }
}
const phone =
  typeof window !== 'undefined' && window.appLanguages?.length ? window.appLanguages
  : typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language]);

export const lang: Lang = pickLang(forced ? [forced] : phone);
/** The texts: `tx.rooms.living`. */
export const tx: Texts = dictionaries[lang];

if (typeof document !== 'undefined') document.documentElement.lang = tx.language;
