import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_CATEGORIES, answerKey, CATEGORIES, type DictEntry, LetterIndex, normalizeRest, playableLetters, rarityOf, stampLevel } from './dictionary.ts';
import { Round, shownText, usedKey, unknownWords } from './round.ts';

const dict = (id: string): DictEntry[] =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../../public/dict', `${id}.json`), 'utf8')) as DictEntry[];

const CITIES: DictEntry[] = [
  { n: 'Kraków', p: 370 },
  { n: 'Koło', p: 80 },
  { n: 'Kołobrzeg', p: 120 },
  { n: 'Kalisz', p: 150 },
  { n: 'Kędzierzyn-Koźle', p: 60 },
  { n: 'Łódź', p: 300 },
  { n: 'Lublin', p: 250 },
];

function typeAll(round: Round, text: string) {
  return text.split('').flatMap((ch) => round.type(ch));
}

describe('normalisation', () => {
  it('drops diacritics, case, spaces and hyphens after the round letter', () => {
    expect(normalizeRest('ódź')).toBe('odz');
    expect(normalizeRest('ielsko-Biała')).toBe('ielskobiala');
    expect(normalizeRest('owy  Jork')).toBe('owyjork');
  });

  it('keeps the round letter exact', () => {
    expect(answerKey('Łódź')).not.toBe(answerKey('Lodz'));
    expect(answerKey('Łodz')).toBe(answerKey('Łódź'));
  });
});

describe('letter index', () => {
  const k = new LetterIndex('city', 'K', CITIES);
  const l = new LetterIndex('city', 'L', CITIES);

  it('matches without diacritics, spaces or hyphens', () => {
    expect(k.lookup('Krakow')?.name).toBe('Kraków');
    expect(k.lookup('Kedzierzyn kozle')?.name).toBe('Kędzierzyn-Koźle');
  });

  it('never crosses the round letter (L is not Ł)', () => {
    expect(l.lookup('Lodz')).toBeNull();
    expect(l.lookup('Lublin')?.name).toBe('Lublin');
  });

  it('knows prefix traps', () => {
    expect(k.hasLonger('Kolo')).toBe(true);
    expect(k.hasLonger('Kalisz')).toBe(false);
    expect(k.hasPrefix('Kolob')).toBe(true);
    expect(k.hasPrefix('Kxy')).toBe(false);
  });

  it('popular answers are less rare than obscure ones', () => {
    expect(k.lookup('Krakow')!.rarity).toBeLessThan(k.lookup('Kedzierzyn-Kozle')!.rarity);
    expect(k.suggestions(2, ['Kraków'])).toEqual(['Kalisz', 'Kołobrzeg']);
  });

  it('rarity and stamp levels have the agreed ranges', () => {
    expect(rarityOf(0.5)).toBe(0);
    expect(rarityOf(0.0001)).toBe(5);
    expect([stampLevel(0), stampLevel(3), stampLevel(5)]).toEqual([0, 1, 2]);
  });
});

describe('round', () => {
  const make = () => new Round('K', [new LetterIndex('city', 'K', CITIES), new LetterIndex('city', 'K', CITIES)]);

  it('stamps a known word at once and moves to the next column', () => {
    const r = make();
    r.start();
    const events = typeAll(r, 'alisz');
    expect(events.map((e) => e.type)).toEqual(['stamp', 'select']);
    expect(shownText(r.slots[0]!)).toBe('Kalisz');
    expect(r.active).toBe(1);
    expect(r.score).toBe(50 + 10 * r.slots[0]!.answer!.rarity);
  });

  it('waits on a prefix trap, then stamps after the pause', () => {
    const r = make();
    r.start();
    expect(typeAll(r, 'olo')).toEqual([]);
    expect(r.slots[0]!.status).toBe('waiting');
    expect(r.tick(0.3)).toEqual([]);
    expect(r.tick(0.4).some((e) => e.type === 'stamp')).toBe(true);
    expect(shownText(r.slots[0]!)).toBe('Koło');
  });

  it('lets the player finish the longer word before the pause', () => {
    const r = make();
    r.start();
    typeAll(r, 'olobrzeg');
    expect(shownText(r.slots[0]!)).toBe('Kołobrzeg');
  });

  it('a slow player keeps typing the longer word after the pause stamp', () => {
    const r = make();
    r.start();
    typeAll(r, 'olo');
    r.tick(0.7);
    expect(r.active).toBe(1);
    typeAll(r, 'brzeg');
    expect(r.slots[0]!.answer?.name).toBe('Kołobrzeg');
    expect(shownText(r.slots[1]!)).toBe('K');
    expect(r.stats.earlyStamps).toBe(1);
  });

  it('a new word in the next column is not pulled back', () => {
    const r = make();
    r.start();
    typeAll(r, 'olo');
    r.tick(0.7);
    typeAll(r, 'alisz');
    expect(r.slots[0]!.answer?.name).toBe('Koło');
    expect(r.slots[1]!.answer?.name).toBe('Kalisz');
  });

  it('carries on in the last column too (no column left to move to)', () => {
    const r = make();
    r.start();
    typeAll(r, 'alisz');
    r.tick(0.5);
    typeAll(r, 'olo');
    r.tick(0.7);
    typeAll(r, 'brzeg');
    expect(r.slots[1]!.answer?.name).toBe('Kołobrzeg');
    expect(r.ended).toBe(false);
  });

  it('carries on from what was typed, not from the proper spelling', () => {
    const fruit = new LetterIndex('fruitveg', 'W', [
      { n: 'Winogrono', a: ['Winogron', 'Winogrona'], p: 3 },
      { n: 'Wiśnia', p: 3 },
    ]);
    const r = new Round('W', [fruit, fruit]);
    r.start();
    typeAll(r, 'inogron');
    // An alias waits for the pause (only the shown name stamps at once).
    r.tick(0.7);
    expect(r.slots[0]!.answer?.name).toBe('Winogrono');
    typeAll(r, 'isnia');
    expect(r.slots[1]!.answer?.name).toBe('Wiśnia');
  });

  it('own longer aliases are not a prefix trap', () => {
    const fruit = new LetterIndex('fruitveg', 'M', [{ n: 'Marchew', a: ['Marchewka'], p: 3 }]);
    expect(fruit.hasLonger('Marchew')).toBe(false);
  });

  it('tapping a stamped column and leaving it keeps the points', () => {
    const r = make();
    r.start();
    typeAll(r, 'alisz');
    const score = r.score;
    r.select(0);
    expect(r.score).toBe(0);
    r.select(1);
    expect(r.score).toBe(score);
    expect(r.slots[0]!.status).toBe('stamped');
  });

  it('a word waiting on the prefix pause counts at the buzzer', () => {
    const r = new Round('K', [new LetterIndex('city', 'K', CITIES)], { seconds: 5 });
    r.start();
    r.tick(4.9);
    typeAll(r, 'olo');
    const events = r.tick(0.2);
    expect(events.map((e) => e.type)).toEqual(['stamp', 'end']);
    expect(r.score).toBeGreaterThan(0);
  });

  it('a stamped column can be reopened and changed', () => {
    const r = make();
    r.start();
    typeAll(r, 'olo');
    r.tick(0.7);
    expect(r.select(0).map((e) => e.type)).toEqual(['select', 'unstamp']);
    expect(r.stats.earlyStamps).toBe(1);
    typeAll(r, 'brzeg');
    expect(r.slots[0]!.answer?.name).toBe('Kołobrzeg');
  });

  it('shows "unknown" after a pause when no answer starts like that', () => {
    const r = make();
    r.start();
    typeAll(r, 'xyz');
    expect(r.tick(1).map((e) => e.type)).toContain('unknown');
  });

  it('typing the round letter again at the start is ignored', () => {
    const r = make();
    r.start();
    typeAll(r, 'kalisz');
    expect(r.slots[0]!.answer?.name).toBe('Kalisz');
  });

  it('the round letter cannot be deleted', () => {
    const r = make();
    r.start();
    r.backspace();
    expect(shownText(r.slots[0]!)).toBe('K');
  });

  it('ends after the time, and shortly after every column is stamped', () => {
    const timed = make();
    timed.start();
    expect(timed.tick(60).some((e) => e.type === 'end')).toBe(true);

    const filled = make();
    filled.start();
    typeAll(filled, 'alisz');
    filled.tick(0.4);
    typeAll(filled, 'rakow');
    expect(filled.tick(0.5).some((e) => e.type === 'end')).toBe(false);
    expect(filled.tick(0.5).some((e) => e.type === 'end')).toBe(true);
  });

  it('can be finished early, keeping words that wait on a pause', () => {
    const r = make();
    r.start();
    typeAll(r, 'olo');
    expect(r.quit().map((e) => e.type)).toEqual(['stamp', 'end']);
    expect(r.ended).toBe(true);
    expect(r.score).toBeGreaterThan(0);
  });

  it('collects unknown words for the review, not unfinished known ones', () => {
    const r = make();
    r.start();
    typeAll(r, 'xyzw');
    r.select(1);
    typeAll(r, 'rak');
    r.quit();
    expect(unknownWords(r)).toEqual([{ c: 'city', l: 'K', w: 'Kxyzw' }]);
  });

  it('restores an interrupted round with its stamps and time', () => {
    const r = make();
    r.restore(['Kalisz', 'Kra'], 25);
    expect(r.slots[0]!.answer?.name).toBe('Kalisz');
    expect(r.slots[1]!.status).toBe('typing');
    expect(r.active).toBe(1);
    expect(r.timeLeft).toBe(25);
  });

  it('an untimed round never runs out of time', () => {
    const r = new Round('K', [new LetterIndex('city', 'K', CITIES)], { untimed: true });
    r.start();
    expect(r.tick(600).some((e) => e.type === 'end')).toBe(false);
    expect(r.quit().map((e) => e.type)).toEqual(['end']);
  });

  it('ignores keys before the drum stops', () => {
    const r = make();
    expect(typeAll(r, 'alisz')).toEqual([]);
    expect(shownText(r.slots[0]!)).toBe('K');
  });
});

describe('aliases shorter than the name', () => {
  it('the keys that finish the shown name stay with the stamped column', () => {
    const entries: DictEntry[] = [{ n: 'Kalisz', p: 150, a: ['Kalis'] }, { n: 'Kamil', p: 150 }];
    const r = new Round('K', [new LetterIndex('city', 'K', entries), new LetterIndex('name', 'K', entries)]);
    r.start();
    typeAll(r, 'alisz');
    r.tick(0.5);
    expect(r.slots[0]!.answer?.name).toBe('Kalisz');
    expect(r.slots[1]!.typed).toBe('K');
    typeAll(r, 'amil');
    expect(r.slots[1]!.answer?.name).toBe('Kamil');
  });
});

describe('stamps that come too early', () => {
  const names = (entries: DictEntry[]) => new LetterIndex('name', 'S', entries);

  it('the tail of a source does not stamp mid-word (Stas, then ia stays one word)', () => {
    const idx = names([{ n: 'Staś', p: 5 }, { n: 'Sara', p: 50 }]);
    const r = new Round('S', [idx, idx]);
    r.start();
    typeAll(r, 'tas');
    // Staś has 5 people in PESEL: below the known-word floor, so it waits for the pause like a prefix.
    expect(r.slots[0]!.status).toBe('waiting');
    r.tick(0.3);
    typeAll(r, 'ia');
    expect(r.slots[0]!.typed).toBe('Stasia');
    expect(r.slots[0]!.answer).toBeNull();
    expect(r.slots[1]!.typed).toBe('S');
  });

  it('after a real pause the next key starts the next column', () => {
    const idx = names([{ n: 'Staś', p: 5 }, { n: 'Sara', p: 50 }]);
    const r = new Round('S', [idx, idx]);
    r.start();
    typeAll(r, 'tas');
    r.tick(0.7);
    typeAll(r, 'ara');
    expect(r.slots.map((s) => s.answer?.name)).toEqual(['Staś', 'Sara']);
  });

  it('an alias does not stamp at once (Lon is London only after the pause)', () => {
    const idx = new LetterIndex('city', 'L', [{ n: 'Londyn', a: ['Lon', 'London'], p: 300 }, { n: 'Lądek-Zdrój', p: 120 }]);
    const r = new Round('L', [idx, idx]);
    r.start();
    typeAll(r, 'on');
    expect(r.slots[0]!.status).toBe('waiting');
    typeAll(r, 'dek Zdroj');
    r.tick(1);
    // Spelled by ear: "on" for a nasal a.
    expect(r.slots[0]!.answer?.name).toBe('Lądek-Zdrój');
  });
});

describe('fast typing keeps working', () => {
  it('a town alias, a pause, then the rest of the name stays with the stamp (Lon, pause, dyn)', () => {
    const idx = new LetterIndex('city', 'L', [{ n: 'Londyn', a: ['Lon'], p: 300 }, { n: 'Lublin', p: 250 }]);
    const r = new Round('L', [idx, idx]);
    r.start();
    typeAll(r, 'on');
    r.tick(0.7);
    expect(r.slots[0]!.answer?.name).toBe('Londyn');
    typeAll(r, 'dyn');
    r.tick(1);
    expect(r.slots[1]!.typed).toBe('L');
  });

  it('short popular words and hand-made aliases stamp at once, so the next word goes next (no pause)', () => {
    const play = (letter: string, cats: string[], words: string[]) => {
      const r = new Round(letter, cats.map((c) => new LetterIndex(c as never, letter, dict(c))));
      r.start();
      for (const w of words) for (const ch of w) {
        r.type(ch);
        r.tick(0.12);
      }
      r.tick(1);
      return r.slots.map((s) => s.answer?.name ?? s.typed);
    };
    expect(play('K', ['animal', 'name'], ['ot', 'rzysztof'])).toEqual(['Kot', 'Krzysztof']);
    expect(play('U', ['country', 'name'], ['SA', 'rszula'])).toEqual(['USA', 'Urszula']);
    expect(play('S', ['country', 'name'], ['tany', 'zymon'])).toEqual(['Stany Zjednoczone', 'Szymon']);
  });
});

describe('pause carry-on and typo tolerance on the real dictionaries', () => {
  it('a known word, a pause, then more letters of a longer, rarer word carries on (Szczecin + ek)', () => {
    const idx = new LetterIndex('city', 'S', dict('city'));
    const r = new Round('S', [idx, new LetterIndex('name', 'S', dict('name'))]);
    r.start();
    typeAll(r, 'zczecin');
    r.tick(0.7);
    typeAll(r, 'ek');
    r.tick(1);
    expect(r.slots[0]!.answer?.name).toBe('Szczecinek');
  });

  it('a pause after a prefix word does not carry on into a tail entry (Kolo, pause, Kamil)', () => {
    const r = new Round('K', ['city', 'name'].map((c) => new LetterIndex(c as never, 'K', dict(c))));
    r.start();
    typeAll(r, 'olo');
    r.tick(0.7);
    typeAll(r, 'amil');
    r.tick(1);
    expect(r.slots.map((s) => s.answer?.name)).toEqual(['Koło', 'Kamil']);
  });

  it('spelling by ear only lands on answers with a nasal vowel', () => {
    expect(new LetterIndex('city', 'L', dict('city')).closest('Londek Zdroj')?.name).toBe('Lądek-Zdrój');
    expect(new LetterIndex('city', 'P', dict('city')).closest('Porton')?.name).not.toBe('Porta');
    expect(new LetterIndex('name', 'M', dict('name')).closest('Marcion')?.name).toBe('Marcin');
  });
});

describe('short aliases on the real dictionaries', () => {
  const real = (cats: string[], letter: string) =>
    new Round(letter, cats.map((c) => new LetterIndex(c as never, letter, dict(c))));
  const play = (r: Round, words: string[]) => {
    r.start();
    // A real player pauses between words; aliases stamp after the prefix pause.
    for (const w of words) {
      typeAll(r, w);
      r.tick(0.8);
    }
    return r.slots.map((s) => s.answer?.name ?? s.typed);
  };

  it('a full word that is also the start of a longer name does not eat the next word', () => {
    expect(play(real(['country', 'name'], 'S'), ['tany', 'zymon'])).toEqual(['Stany Zjednoczone', 'Szymon']);
    expect(play(real(['plant', 'fruitveg'], 'K'), ['asztan', 'okos'])[1]).toBe('Kokos');
    expect(play(real(['fruitveg', 'country'], 'S'), ['zczypior', 'erbia'])[1]).toBe('Serbia');
  });

  it('typing the whole name after its alias stamped it keeps the next column clean', () => {
    const r = real(['country', 'name'], 'S');
    expect(play(r, ['tany Zjednoczone', 'zymon'])).toEqual(['Stany Zjednoczone', 'Szymon']);
    expect(play(real(['city', 'name'], 'K'), ['alisz', 'amil'])).toEqual(['Kalisz', 'Kamil']);
  });
});

describe('the seam between two words on the real dictionaries (retro follow-up 2026-12-01)', () => {
  const real = (cats: string[], letter: string) => {
    const r = new Round(letter, cats.map((c) => new LetterIndex(c as never, letter, dict(c))));
    r.start();
    return r;
  };
  /** Letters 0.12 s apart, like a fast player. */
  const typeFast = (r: Round, text: string) => {
    for (const ch of text) {
      r.type(ch);
      r.tick(0.12);
    }
  };
  const names = (r: Round) => r.slots.map((s) => s.answer?.name ?? s.typed);

  it('a doubled letter after a pause starts the next word (Maria, pause, Malwina), unless a spelling goes on that way', () => {
    const r = real(['name', 'name'], 'M');
    typeFast(r, 'aria');
    r.tick(0.7);
    typeFast(r, 'alwina');
    r.tick(1);
    expect(names(r)).toEqual(['Maria', 'Malwina']);
    // A different letter still carries on to the longer name.
    const m = real(['name', 'name'], 'M');
    typeFast(m, 'aria');
    m.tick(0.7);
    typeFast(m, 'nna');
    m.tick(1);
    expect(m.slots[0]!.answer?.name).toBe('Marianna');
    // "Kamilla" is in the dictionary (it matches Kamila), so "Kamil", pause, "la" carries on.
    const k = real(['name', 'name'], 'K');
    typeFast(k, 'amil');
    k.tick(0.7);
    typeFast(k, 'la');
    k.tick(1);
    expect(k.slots[0]!.answer?.name).toBe('Kamila');
  });

  it('a plural alias stays with its word after a pause or Done (Tulipany), not in the next column', () => {
    for (const end of ['pause', 'done'] as const) {
      const r = real(['plant', 'name'], 'T');
      typeFast(r, 'ulipany');
      if (end === 'done') r.done();
      else r.tick(0.7);
      typeFast(r, 'omasz');
      r.tick(1);
      expect(names(r)).toEqual(['Tulipan', 'Tomasz']);
    }
  });

  it('held plural letters that start the next word go there (Pająk, i, pause, otr is Piotr; no pause as before)', () => {
    const r = real(['animal', 'name'], 'P');
    typeFast(r, 'ająk');
    typeFast(r, 'i');
    r.tick(0.7);
    typeFast(r, 'otr');
    r.tick(1);
    expect(names(r)).toEqual(['Pająk', 'Piotr']);
    const fast = real(['animal', 'name'], 'P');
    typeFast(fast, 'ająkiotr');
    fast.tick(1);
    expect(names(fast)).toEqual(['Pająk', 'Piotr']);
  });

  it('a tap on a column types keys held for an unfinished alias there (Pajak, i, tap: Pi)', () => {
    const r = real(['animal', 'name'], 'P');
    typeFast(r, 'ająki');
    r.select(1);
    expect(names(r)).toEqual(['Pająk', 'Pi']);
  });

  it('town aliases are never held (Dublin, then Danuta: the GeoNames alias Dublina does not eat the a)', () => {
    const r = real(['city', 'name'], 'D');
    typeFast(r, 'ublin');
    r.tick(0.7);
    typeFast(r, 'anuta');
    r.tick(1);
    expect(names(r)).toEqual(['Dublin', 'Danuta']);
  });
});

describe('ranked scoring', () => {
  const index = () => [new LetterIndex('city', 'K', CITIES)];
  const finishFilled = (r: Round) => {
    for (let t = 0; t < 2; t++) r.tick(0.5);
  };

  it('a complete ranked round adds one point per second left when the last column got its stamp', () => {
    const r = new Round('K', index(), { speedBonus: true });
    r.start();
    r.tick(10.4);
    typeAll(r, 'alisz');
    const stamps = r.score;
    finishFilled(r);
    expect(r.ended).toBe(true);
    expect(r.speedPoints).toBe(49);
    expect(r.score).toBe(stamps + 49);
    expect(r.maxScore).toBe(100 + 60);
  });

  it('a complete round ended with Finish keeps its speed bonus', () => {
    const r = new Round('K', index(), { speedBonus: true });
    r.start();
    r.tick(20.2);
    typeAll(r, 'alisz');
    r.tick(0.3);
    r.quit();
    expect(r.speedPoints).toBe(39);
  });

  it('no speed bonus without a full round, nor outside ranked play', () => {
    const quit = new Round('K', [...index(), new LetterIndex('city', 'K', CITIES)], { speedBonus: true });
    quit.start();
    typeAll(quit, 'alisz');
    quit.quit();
    expect(quit.speedPoints).toBe(0);
    const daily = new Round('K', index());
    daily.start();
    typeAll(daily, 'alisz');
    finishFilled(daily);
    expect(daily.speedPoints).toBe(0);
  });

  it('a word already stamped in the same column this week scores the base only', () => {
    const fresh = new Round('K', index());
    fresh.start();
    const first = typeAll(fresh, 'edzierzyn-Kozle').find((e) => e.type === 'stamp');
    expect(first).toMatchObject({ used: false });
    const r = new Round('K', index(), { used: new Set([usedKey('city', 'Kędzierzyn-Koźle')]) });
    r.start();
    const again = typeAll(r, 'edzierzyn-Kozle').find((e) => e.type === 'stamp');
    expect(again).toMatchObject({ used: true, points: 50 });
    expect(r.score).toBe(50);
    expect(first && 'points' in first && first.points).toBeGreaterThan(50);
  });
});

describe('prototype dictionaries', () => {
  const all = { country: dict('country'), city: dict('city'), name: dict('name'), fruitveg: dict('fruitveg') };

  it('accept everyday answers', () => {
    expect(new LetterIndex('country', 'C', all.country).lookup('Chiny')?.name).toBe('Chiny');
    expect(new LetterIndex('country', 'U', all.country).lookup('USA')?.name).toBe('USA');
    expect(new LetterIndex('city', 'Ł', all.city).lookup('Lodz')).toBeNull();
    expect(new LetterIndex('city', 'Ł', all.city).lookup('Łodz')?.name).toBe('Łódź');
    expect(new LetterIndex('city', 'B', all.city).lookup('Bielsko Biala')?.name).toBe('Bielsko-Biała');
    expect(new LetterIndex('name', 'M', all.name).lookup('Malgorzata')?.name).toBe('Małgorzata');
    expect(new LetterIndex('fruitveg', 'M', all.fruitveg).lookup('Marchewka')?.name).toBe('Marchew');
  });

  it('famous answers score low, obscure ones high', () => {
    const k = new LetterIndex('city', 'K', all.city);
    expect(k.lookup('Krakow')!.rarity).toBeLessThanOrEqual(1);
    expect(k.lookup('Kłodzko')!.rarity).toBeGreaterThanOrEqual(3);
    // Famous names matched to a less linked Wikidata item get their popularity from data/fixes.json.
    expect(new LetterIndex('country', 'D', all.country).lookup('Dania')!.rarity).toBeLessThanOrEqual(1);
    expect(new LetterIndex('city', 'O', all.city).lookup('Oslo')!.rarity).toBeLessThanOrEqual(2);
  });

  it('the far tail of the dictionaries is stamped but earns no rarity bonus (known-word floor)', () => {
    const names = new LetterIndex('name', 'K', all.name);
    const cities = new LetterIndex('city', 'K', all.city);
    for (const w of ['Ki', 'Ke']) expect(names.lookup(w)!.rarity).toBeLessThanOrEqual(1);
    for (const w of ['Kom', 'Kus', 'Kai']) expect(cities.lookup(w)!.rarity).toBeLessThanOrEqual(1);
    // Real rare answers keep full points.
    expect(cities.lookup('Kęty')!.rarity).toBe(5);
    // Small Polish towns sit exactly on the floor (popularity 40) and keep their rarity.
    expect(new LetterIndex('city', 'T', all.city).lookup('Tykocin')!.rarity).toBeGreaterThan(1);
    expect(new LetterIndex('name', 'S', all.name).lookup('Siemowit')!.rarity).toBeGreaterThan(1);
    expect(names.lookup('Kunegunda')!.rarity).toBeGreaterThanOrEqual(4);
  });

  it('every full-points answer has at least 4 letters', () => {
    const alphabet = 'A B C D F G J K L M N P R S T W'.split(' ');
    for (const [id, entries] of Object.entries(all))
      for (const letter of alphabet)
        for (const a of new LetterIndex(id as never, letter, entries).answers)
          if (a.rarity >= 2) expect(a.name.replace(/[\s\-.']/g, '').length, `${id} ${a.name}`).toBeGreaterThan(3);
  });

  it('most letters are playable with the four prototype columns', () => {
    const alphabet = 'A B C D E F G H I J K L Ł M N O P R S Ś T U W Z Ż'.split(' ');
    const letters = playableLetters(alphabet, all, ['country', 'city', 'name', 'fruitveg']);
    expect(letters.length).toBeGreaterThanOrEqual(12);
  });
});

describe('dictionary coverage', () => {
  // The owner's first round on the phone: "Bruksela" and "Brugia" were missing (escape, 2026-11-30).
  const must = JSON.parse(readFileSync(join(import.meta.dirname, '../../data/must-know.json'), 'utf8')) as Record<string, string[]>;
  for (const category of ALL_CATEGORIES) {
    it(`knows the answers every player types: ${category}`, () => {
      const entries = dict(category);
      const missing = (must[category] ?? []).filter((word) => !new LetterIndex(category, word.charAt(0), entries).lookup(word));
      expect(missing).toEqual([]);
    });
  }
});

describe('typo tolerance on the real dictionaries', () => {
  it('typos of popular names find the name, not a rare one', () => {
    const names = dict('name');
    const fix = (typo: string) => new LetterIndex('name', typo.charAt(0), names).closest(typo)?.name;
    expect(fix('Krzystof')).toBe('Krzysztof');
    expect(fix('Magdlena')).toBe('Magdalena');
    expect(fix('Katarzna')).toBe('Katarzyna');
    expect(fix('Małgorzta')).toBe('Małgorzata');
  });
});

describe('typo tolerance', () => {
  const cities: DictEntry[] = [
    { n: 'Marrakesz', p: 140 },
    { n: 'Berlin', p: 300 },
    { n: 'Berlingerode', p: 5 },
    { n: 'Kalisz', p: 150 },
    { n: 'Kalisz Pomorski', p: 20 },
  ];

  it('doubled letters do not matter', () => {
    expect(new LetterIndex('city', 'M', cities).lookup('Marakesz')?.name).toBe('Marrakesz');
  });

  it('one wrong, missing, extra or swapped letter is accepted after a pause', () => {
    const m = new LetterIndex('city', 'M', cities);
    expect(m.closest('Marakesc')?.name).toBe('Marrakesz');
    expect(m.closest('Mraakesz')?.name).toBe('Marrakesz');
    expect(m.closest('Marakeszz')?.name).toBe('Marrakesz');
    expect(m.closest('Mxyzkesz')).toBeNull();
    const r = new Round('M', [m]);
    r.start();
    'arakesc'.split('').forEach((ch) => r.type(ch));
    expect(r.slots[0]!.answer).toBeNull();
    r.tick(1);
    expect(r.slots[0]!.answer?.name).toBe('Marrakesz');
  });

  it('a famous answer does not wait for an obscure longer one', () => {
    const b = new LetterIndex('city', 'B', cities);
    expect(b.hasLonger('Berlin')).toBe(false);
  });
});
