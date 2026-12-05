import { describe, expect, it } from 'vitest';
import { dictionaries, pickLang } from './index.ts';

type Leaf = { path: string; value: unknown };

function leaves(node: unknown, path = ''): Leaf[] {
  if (node && typeof node === 'object') return Object.entries(node).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
  return [{ path, value: node }];
}

const POLISH = /[ąćęłńśźżĄĆĘŁŃŚŹŻ]/;
const pl = new Map(leaves(dictionaries.pl).map((l) => [l.path, l.value]));

describe('locales', () => {
  for (const [lang, dict] of Object.entries(dictionaries)) {
    it(`${lang}: same texts as Polish, none empty, none left in Polish`, () => {
      const own = leaves(dict);
      expect(own.map((l) => l.path).sort()).toEqual([...pl.keys()].sort());
      for (const { path, value } of own) {
        const twin = pl.get(path);
        expect(typeof value, path).toBe(typeof twin);
        if (typeof value === 'string') {
          expect(value.trim().length > 0 || twin === '', path).toBe(true);
          if (lang !== 'pl') expect(POLISH.test(value), `${lang} ${path}: ${value}`).toBe(false);
        }
        if (typeof value === 'function') expect(value.length, path).toBe((twin as (...a: unknown[]) => unknown).length);
      }
    });
  }

  it('picks the phone language, English otherwise', () => {
    expect(pickLang(['de-AT', 'en'])).toBe('de');
    expect(pickLang(['pt-PT'])).toBe('pt');
    expect(pickLang(['ja-JP', 'fr-CA'])).toBe('fr');
    expect(pickLang(['ja-JP'])).toBe('en');
    expect(pickLang([])).toBe('en');
  });
});
