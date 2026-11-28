import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Owner's rule: no Polish in code. Polish lives only in src/sim/locales/ (on-screen texts).
 */
const GAME = join(import.meta.dirname, '../..');
const SKIP_DIRS = ['src/sim/locales'];
/** Files whose string/regex literals hold Polish letters as language data. */
const LANGUAGE_DATA: Record<string, string> = {
  'src/sim/no-polish.test.ts': 'this check',
};
// Without ó, which other languages share.
const POLISH = /[ąćęłńśźżĄĆĘŁŃŚŹŻ]/;
// Common Polish words that also catch comments written without diacritics.
const WORDS = /\b(jest|sie|oraz|albo|ktory|ktora|ktore|zeby|tylko|potem|gdy|jesli|takze|wiec)\b/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return SKIP_DIRS.includes(relative(GAME, p)) ? [] : files(p);
    return /\.(ts|mjs|sh|py)$/.test(f) ? [p] : [];
  });
}

describe('no Polish in code', () => {
  it('comments, names and messages are English', () => {
    const bad: string[] = [];
    for (const f of [...files(join(GAME, 'src'))]) {
      const rel = relative(GAME, f);
      readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        const comment = /^\s*(\/\/|\/?\*|#)/.test(line) ? line : (line.match(/\s(\/\/|#)\s.*$/)?.[0] ?? '');
        const code = comment && line.endsWith(comment) ? line.slice(0, line.length - comment.length) : line;
        if (POLISH.test(comment) || WORDS.test(comment.toLowerCase())) bad.push(`${rel}:${i + 1} comment`);
        else if (POLISH.test(code) && !LANGUAGE_DATA[rel]) bad.push(`${rel}:${i + 1} ${line.trim().slice(0, 60)}`);
      });
    }
    expect(bad).toEqual([]);
  });
});
