/**
 * Guards on the data around the dictionaries (retro 2026-12-01): rules that the night broke and the reviews caught,
 * moved from lessons into tests.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_CATEGORIES, type DictEntry, plainKey } from './dictionary.ts';

const root = join(import.meta.dirname, '../..');
const HAND_LISTS = ['name', 'animal', 'plant', 'fruitveg', 'carbrand', 'job', 'sport', 'dish'] as const;

describe('data guards', () => {
  it('no hand-made alias is its shown name cut by 1-2 letters (Pieróg for Pierogi ate the next word: Pieróg + Piotr -> Potr)', () => {
    const bad: string[] = [];
    for (const c of HAND_LISTS) {
      const entries = JSON.parse(readFileSync(join(root, 'public/dict', `${c}.json`), 'utf8')) as DictEntry[];
      for (const e of entries) {
        const name = plainKey(e.n);
        for (const a of e.a ?? []) {
          const alias = plainKey(a);
          if (alias.length < name.length && name.length - alias.length <= 2 && name.startsWith(alias)) bad.push(`${c}: ${a} < ${e.n}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('a diminutive belongs to one full name and is not a full name itself (Darek is Dariusz only)', () => {
    const forms = JSON.parse(readFileSync(join(root, 'data/name-diminutives.json'), 'utf8')) as Record<string, string[]>;
    const all = Object.values(forms).flat();
    expect(all.filter((d, i) => all.indexOf(d) !== i)).toEqual([]);
    expect(all.filter((d) => d in forms)).toEqual([]);
  });

  it('every category of the game is known to the word-report service and the words page (a new one was silently dropped)', () => {
    const service = readFileSync(join(root, '../../services/letters-stats/api/words.ts'), 'utf8');
    const page = readFileSync(join(root, 'scripts/words-page/index.html'), 'utf8');
    for (const c of ALL_CATEGORIES) {
      expect(service, `letters-stats CATEGORIES lacks ${c}`).toContain(`'${c}'`);
      expect(page, `words page lacks a label for ${c}`).toContain(`['${c}',`);
    }
  });
});
