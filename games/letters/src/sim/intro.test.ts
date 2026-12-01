import { describe, expect, it } from 'vitest';
import { INTRO_LINES, introVars } from './intro.ts';
import { PL } from './locales/pl.ts';
import { SPECIAL_CATEGORIES } from './dictionary.ts';

describe('first-time cards', () => {
  it('every line of every card is in the dictionary and every placeholder gets a value', () => {
    const vars = introVars();
    for (const [id, n] of Object.entries(INTRO_LINES)) {
      expect(PL[`intro_${id}_title`], id).toBeTruthy();
      for (let i = 1; i <= n; i++) {
        const line = PL[`intro_${id}_${i}`];
        expect(line, `intro_${id}_${i}`).toBeTruthy();
        for (const [, key] of line!.matchAll(/\{(\w+)\}/g)) expect(vars[key!], `${id}_${i}: {${key}}`).toBeDefined();
      }
    }
    for (const c of SPECIAL_CATEGORIES) expect(PL[`specialExamples_${c}`], c).toBeTruthy();
  });

  it('the School card says the numbers of the rules', () => {
    expect(introVars()).toMatchObject({ first: '50–100', bonus: 100, seconds: 60, wins: 3, columns: 4 });
  });
});
