/**
 * Words the game did not know: collected after every round and sent anonymously to letters-stats, where the
 * owner reviews them and adds the good ones to the dictionaries (scripts/review-words.ts).
 *
 * Anonymous: only the word, its column and the letter (no install, session or device id).
 * The player can switch sending off in the settings; words then stay only in the local queue.
 */
import { isNative, platformName, SaveStore } from '@appslab/core';
import { params } from './data.ts';
import { progress } from './state.ts';
import type { CategoryId } from './sim/dictionary.ts';
import { type Round, unknownWords } from './sim/round.ts';
import type { SheetRound } from './sim/sheet.ts';

export const WORDS_ENABLED = true;
export const WORDS_URL = 'https://letters-stats.vercel.app/api/words';
const MAX_QUEUE = 300;

export interface WordReport {
  c: CategoryId;
  l: string;
  w: string;
}

const store = new SaveStore<{ queue: WordReport[] }>('letters.unknownWords', { queue: [] });
let queue: WordReport[] = [];
let sending = false;

export async function loadWordReports(): Promise<void> {
  queue = (await store.load()).queue ?? [];
}

export function reportWords(round: Round): void {
  queueWords(unknownWords(round));
}

/** Unknown words of a School duel on the open sheet (kept by each column as typed). */
export function reportSheetWords(sheet: SheetRound): void {
  queueWords(sheet.columns.flatMap((col, i) => col.unknownTyped.filter((w) => !col.index.hasPrefix(w)).map((w) => ({ c: sheet.categories[i]!, l: sheet.letter, w }))));
}

function queueWords(words: WordReport[]): void {
  if (!words.length) return;
  queue = [...queue, ...words].slice(-MAX_QUEUE);
  void store.save({ queue });
  void flushWordReports();
}

/** Build number for the reports (the app version from package.json via Vite). */
function build(): string {
  return import.meta.env.VITE_APP_VERSION ?? 'dev';
}

/** Sends the queue (native builds, or the browser with ?stats); keeps it on failure for the next try. */
export async function flushWordReports(): Promise<void> {
  if (!WORDS_ENABLED || !progress.settings.reportWords || sending || !queue.length || (!isNative() && !params.has('stats'))) return;
  sending = true;
  const batch = queue.slice(0, 50);
  try {
    const res = await fetch(WORDS_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ build: build(), platform: platformName(), dev: import.meta.env.DEV || params.has('dev'), words: batch }),
    });
    if (res.ok) {
      const sent = new Set(batch);
      queue = queue.filter((w) => !sent.has(w));
      await store.save({ queue });
    }
  } catch {
    // Offline: try again after the next round.
  } finally {
    sending = false;
  }
}

/** The local queue (playtests: ?diag shows how many words wait). */
export const pendingWordReports = (): number => queue.length;
