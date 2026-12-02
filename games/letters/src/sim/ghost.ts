/**
 * The ghost (2026-12-01, docs/na-litere-model.md): a rival sheet played next to yours in the School. For now it is
 * a bot, always labelled as a bot: per column it knows answers (mostly popular ones) or not, and stamps each after a
 * think time plus typing time. Later the same shape can come from recorded rounds of real players.
 */
import type { Rng } from '@appslab/core';
import type { Answer, LetterIndex } from './dictionary.ts';

export interface GhostProfile {
  /** Chance to know an answer for a column. */
  knows: number;
  /** Answers are picked among this many most popular ones. */
  breadth: number;
  /** Think time per column in seconds (min, max). */
  think: [number, number];
  /** Typing speed in letters per second. */
  speed: number;
  /** How strongly the pick leans to popular answers (u^lean of the list; 1 = even, higher = more popular). */
  lean?: number;
}

/** A decent everyday player: mostly popular answers, now and then a blank, done in about 30-45 s. */
export const GHOST_PROFILE: GhostProfile = { knows: 0.85, breadth: 15, think: [3, 8], speed: 3 };

/** One stamp of the opponent on the open sheet. */
export interface SheetGhostStamp {
  column: number;
  answer: Answer;
  /** Seconds after the start. */
  at: number;
}

/** One go of the opponent at a column: thinking from `from`, then typing from `typeFrom` (null: it found no word). */
export interface GhostStep {
  column: number;
  from: number;
  typeFrom: number | null;
  /** End of the go: the stamp, the moment it gave up, or past the minute when time ran out. */
  to: number;
  /** The word it typed (stamped only when `stamped`), null when it found none. */
  answer: Answer | null;
  stamped: boolean;
}

/** What the opponent does at a moment, for the screen: never the word itself, only how far into it it is. */
export type GhostActivity =
  | { kind: 'idle' }
  | { kind: 'think'; column: number; since: number }
  | { kind: 'type'; column: number; typed: number; letters: number };

/**
 * The opponent on the open sheet: first one word per column in order (or a blank when it does not know one), then
 * extra words column by column until the minute is up. Extra words take longer to think of the more a column
 * already holds, and come from the same pool of popular answers, never twice.
 */
export function makeSheetGhost(indexes: readonly LetterIndex[], rng: Rng, profile: GhostProfile = GHOST_PROFILE, seconds = 60): SheetGhostStamp[] {
  return planSheetGhost(indexes, rng, profile, seconds).stamps;
}

/** The same opponent with every go it takes, also the blanks and the word cut off by the end of the minute. */
export function planSheetGhost(
  indexes: readonly LetterIndex[],
  rng: Rng,
  profile: GhostProfile = GHOST_PROFILE,
  seconds = 60,
): { stamps: SheetGhostStamp[]; steps: GhostStep[] } {
  const stamps: SheetGhostStamp[] = [];
  const steps: GhostStep[] = [];
  const used = indexes.map(() => new Set<Answer>());
  let clock = 0;
  const attempt = (column: number): boolean => {
    const index = indexes[column]!;
    const count = used[column]!.size;
    const from = clock;
    // Thinking of one more word in a column gets slower as it fills up.
    clock += (profile.think[0] + rng.next() * (profile.think[1] - profile.think[0])) * (1 + 0.25 * count);
    const pool = index.answers.slice(0, Math.min(profile.breadth, index.answers.length)).filter((a) => !used[column]!.has(a));
    if (!pool.length || rng.next() >= profile.knows) {
      steps.push({ column, from, typeFrom: null, to: clock, answer: null, stamped: false });
      return false;
    }
    const answer = pool[Math.min(pool.length - 1, Math.floor(rng.next() ** (profile.lean ?? 2) * pool.length))]!;
    const typeFrom = clock;
    clock += Math.max(1, answer.name.length - 1) / profile.speed;
    const stamped = clock <= seconds;
    steps.push({ column, from, typeFrom, to: clock, answer, stamped });
    if (!stamped) return false;
    used[column]!.add(answer);
    stamps.push({ column, answer, at: clock });
    return true;
  };
  for (let c = 0; c < indexes.length && clock < seconds; c++) attempt(c);
  // Then round and round: empty columns first, otherwise the column with the fewest words.
  // A column whose pool of known answers is used up is left alone.
  const open = (c: number) => used[c]!.size < Math.min(profile.breadth, indexes[c]!.answers.length);
  for (let guard = 0; clock < seconds && guard < 400; guard++) {
    const order = indexes.map((_, c) => c).filter(open).sort((a, b) => used[a]!.size - used[b]!.size || a - b);
    if (!order.length) break;
    attempt(order[0]!);
  }
  return { stamps, steps };
}

/** What the opponent is doing `at` seconds from the start: thinking over a column, typing a word, or nothing. */
export function ghostActivityAt(steps: readonly GhostStep[], at: number): GhostActivity {
  const step = steps.find((s) => s.from <= at && at < s.to);
  if (!step) return { kind: 'idle' };
  if (step.typeFrom === null || at < step.typeFrom || !step.answer) return { kind: 'think', column: step.column, since: step.from };
  // The first letter is the round's letter, already on the sheet: it types the rest.
  const letters = step.answer.name.length;
  const typed = Math.min(letters, 1 + Math.floor(((at - step.typeFrom) / (step.to - step.typeFrom)) * (letters - 1)));
  return { kind: 'type', column: step.column, typed, letters };
}

/** The opponent's words per column by `at` seconds from the start (what its score counts then). */
export function ghostSheetAt(stamps: readonly SheetGhostStamp[], columns: number, at: number): Answer[][] {
  const words = Array.from({ length: columns }, () => [] as Answer[]);
  for (const s of stamps) if (s.at <= at + 0.01) words[s.column]!.push(s.answer);
  return words;
}
