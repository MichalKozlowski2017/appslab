import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type DictEntry, LetterIndex } from './dictionary.ts';
import { ListRound } from './list.ts';

const CITIES: DictEntry[] = [
  { n: 'Kraków', p: 370, a: ['Krakau'] },
  { n: 'Koło', p: 80 },
  { n: 'Kołobrzeg', p: 120 },
  { n: 'Kalisz', p: 150 },
  { n: 'Kutno', p: 150 },
  { n: 'Kędzierzyn-Koźle', p: 60 },
];

const make = () => {
  const r = new ListRound('K', new LetterIndex('city', 'K', CITIES));
  r.start();
  return r;
};
const typeAll = (r: ListRound, text: string) => text.split('').flatMap((ch) => r.type(ch));

describe('list sheet', () => {
  it('a known word goes to the list at once and the field clears for the next one', () => {
    const r = make();
    const events = typeAll(r, 'alisz');
    expect(events).toMatchObject([{ type: 'stamp', index: 0 }]);
    expect(r.words.map((w) => w.answer.name)).toEqual(['Kalisz']);
    expect(r.typed).toBe('K');
    r.tick(0.5);
    typeAll(r, 'utno');
    expect(r.words).toHaveLength(2);
    expect(r.score).toBe(r.words[0]!.points + r.words[1]!.points);
    expect(r.words[0]!.points).toBe(50 + 10 * r.words[0]!.answer.rarity);
  });

  it('a word that starts a longer one waits for the pause, and going on takes the stamp back', () => {
    const r = make();
    typeAll(r, 'olo');
    expect(r.words).toHaveLength(0);
    expect(r.status).toBe('waiting');
    expect(r.tick(0.7)).toMatchObject([{ type: 'stamp' }]);
    expect(r.words[0]!.answer.name).toBe('Koło');
    const events = typeAll(r, 'brzeg');
    expect(events[0]).toEqual({ type: 'unstamp', index: 0 });
    expect(r.words.map((w) => w.answer.name)).toEqual(['Kołobrzeg']);
    expect(r.stats.carried).toBe(1);
  });

  it('after the continue window a new word starts fresh', () => {
    const r = make();
    typeAll(r, 'olo');
    r.tick(0.7);
    r.tick(2);
    typeAll(r, 'alisz');
    expect(r.words.map((w) => w.answer.name)).toEqual(['Koło', 'Kalisz']);
  });

  it('the same place twice (also by another spelling) does not count again', () => {
    const r = make();
    typeAll(r, 'rakow');
    r.tick(0.5);
    // An alias stamps after the pause.
    const events = [...typeAll(r, 'rakau'), ...r.tick(0.7)];
    expect(events).toEqual([{ type: 'duplicate', index: 0 }]);
    expect(r.words).toHaveLength(1);
    expect(r.typed).toBe('K');
    expect(r.stats.duplicates).toBe(1);
  });

  it('an unknown word says so after a pause; Done clears it for the next one', () => {
    const r = make();
    typeAll(r, 'xyzw');
    expect(r.tick(1)).toEqual([{ type: 'unknown' }]);
    expect(r.status).toBe('unknown');
    r.done();
    expect(r.typed).toBe('K');
    expect(r.words).toHaveLength(0);
  });

  it('an alias shorter than the name stamps at once, and the rest of the name does not start the next word', () => {
    const entries: DictEntry[] = [{ n: 'Kalisz', p: 150, a: ['Kalis'] }, { n: 'Kutno', p: 150 }];
    const r = new ListRound('K', new LetterIndex('city', 'K', entries));
    r.start();
    typeAll(r, 'alisz');
    expect(r.words.map((w) => w.answer.name)).toEqual(['Kalisz']);
    expect(r.typed).toBe('K');
    r.tick(0.5);
    typeAll(r, 'utno');
    expect(r.words.map((w) => w.answer.name)).toEqual(['Kalisz', 'Kutno']);
    // A next word that starts with the last letter of the previous one is not swallowed ("Kutno", then "Koło").
    r.tick(0.5);
    typeAll(r, 'o');
    expect(r.typed).toBe('Ko');
  });

  it('a full word that starts a longer name does not eat the next one (Stany, then Szwecja)', () => {
    const entries: DictEntry[] = [{ n: 'Stany Zjednoczone', p: 300, a: ['Stany'] }, { n: 'Szwecja', p: 200 }];
    const r = new ListRound('S', new LetterIndex('country', 'S', entries));
    r.start();
    typeAll(r, 'tany');
    r.tick(0.8);
    typeAll(r, 'zwecja');
    expect(r.words.map((w) => w.answer.name)).toEqual(['Stany Zjednoczone', 'Szwecja']);
  });

  it('a word one typo away when the time runs out still counts', () => {
    const r = make();
    r.tick(59.5);
    typeAll(r, 'utnoo');
    r.tick(1);
    expect(r.words.map((w) => w.answer.name)).toEqual(['Kutno']);
  });

  it('after "unknown" the next letter starts a new word', () => {
    const r = make();
    typeAll(r, 'xyzw');
    r.tick(1);
    typeAll(r, 'utno');
    expect(r.words.map((w) => w.answer.name)).toEqual(['Kutno']);
  });

  it('words from card 1 do not count again, and an interrupted sheet resumes with its words', () => {
    const r = make();
    r.exclude(['Kalisz']);
    expect(typeAll(r, 'alisz')).toEqual([{ type: 'duplicate', index: -1 }]);
    const again = new ListRound('K', new LetterIndex('city', 'K', CITIES));
    again.restore(['Kutno', 'Kraków', 'Nowhere'], 34.2);
    expect(again.words.map((w) => w.answer.name)).toEqual(['Kutno', 'Kraków']);
    expect(again.timeLeft).toBeCloseTo(34.2);
    expect(again.score).toBe(again.words[0]!.points + again.words[1]!.points);
  });

  it('one typo is forgiven', () => {
    const r = make();
    typeAll(r, 'utnoo');
    r.tick(1);
    expect(r.words.map((w) => w.answer.name)).toEqual(['Kutno']);
  });

  it('a typo stamp is marked on every path (pause, Done, the buzzer), a correct word is not', () => {
    const paused = make();
    typeAll(paused, 'alosz');
    paused.tick(1);
    const done = make();
    typeAll(done, 'alosz');
    done.done();
    const buzzer = make();
    buzzer.tick(59.5);
    typeAll(buzzer, 'alosz');
    buzzer.tick(1);
    const clean = make();
    typeAll(clean, 'utno');
    clean.done();
    expect([paused, done, buzzer, clean].map((r) => r.words[0]?.typo ?? false)).toEqual([true, true, true, false]);
    expect(clean.resumed).toBe(false);
  });

  it('the buzzer ends the sheet and counts a word still waiting on the pause', () => {
    const r = make();
    r.tick(59.8);
    typeAll(r, 'olo');
    const events = r.tick(0.5);
    expect(events.map((e) => e.type)).toEqual(['stamp', 'end']);
    expect(r.ended).toBe(true);
    expect(r.type('a')).toEqual([]);
  });

  it('Finish ends at once', () => {
    const r = make();
    typeAll(r, 'alisz');
    expect(r.quit()).toEqual([{ type: 'end' }]);
    expect(r.ended).toBe(true);
  });
});

describe('list sheet: the seam between two words on the real dictionaries (retro follow-up 2026-12-01)', () => {
  const real = (category: string, letter: string) => {
    const path = join(import.meta.dirname, '../../public/dict', `${category}.json`);
    const r = new ListRound(letter, new LetterIndex(category as never, letter, JSON.parse(readFileSync(path, 'utf8')) as DictEntry[]));
    r.start();
    return r;
  };
  const typeFast = (r: ListRound, text: string) => {
    for (const ch of text) {
      r.type(ch);
      r.tick(0.12);
    }
  };

  it('a doubled letter after a pause starts the next word (Maria, pause, Malwina)', () => {
    const r = real('name', 'M');
    typeFast(r, 'aria');
    r.tick(0.7);
    typeFast(r, 'alwina');
    r.tick(1);
    expect(r.words.map((w) => w.answer.name)).toEqual(['Maria', 'Malwina']);
  });

  it('a plural alias stays with its word after a pause or Done (Tulipany, then Tatarak)', () => {
    for (const end of ['pause', 'done'] as const) {
      const r = real('plant', 'T');
      typeFast(r, 'ulipany');
      if (end === 'done') r.done();
      else r.tick(0.7);
      typeFast(r, 'atarak');
      r.tick(1);
      expect(r.words.map((w) => w.answer.name)).toEqual(['Tulipan', 'Tatarak']);
    }
  });

  it('a diminutive is the same name as the full one (Darek is Dariusz: the second one is a repeat, in either order)', () => {
    for (const [first, second] of [['arek', 'ariusz'], ['ariusz', 'arek']]) {
      const r = real('name', 'D');
      typeFast(r, first!);
      r.tick(0.7);
      typeFast(r, second!);
      r.tick(1);
      expect(r.words.map((w) => w.answer.name)).toEqual(['Dariusz']);
      expect(r.stats.duplicates).toBe(1);
    }
  });

  it('a diminutive on another letter than its full name is a name there (Kuba on K), Kasia and Kaśka are Katarzyna', () => {
    const r = real('name', 'K');
    for (const word of ['uba', 'asia', 'aśka']) {
      typeFast(r, word);
      r.tick(1);
    }
    expect(r.words.map((w) => w.answer.name)).toEqual(['Kuba', 'Katarzyna']);
    expect(r.stats.duplicates).toBe(1);
  });
});
