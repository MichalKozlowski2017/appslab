/**
 * Golden checks on the real dictionaries with the answers every player types (data/must-know.json).
 * Retro 2026-12-01: two escapes and two review rounds came from matching rules tested only on words picked by hand
 * (Stasia -> Staś, Londek Zdrój -> Londyn, Porton -> Porta, Kot + Krzysztof -> "Kotrzysztof").
 * Every change of matching (closest, stamping at once, carry-on, held letters) runs through these automatically.
 * Each must-know answer is ended every way a player ends a word: a short pause, Done, a tap on the next column, no
 * pause at all, and a pause in its middle ("Daka|r", "Nan|tes"). This is a sample, not proof: a change of the typing
 * rules still needs the old/new comparison on the whole dictionary (code-35).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_CATEGORIES, answerKey, CATEGORIES, type CategoryId, type DictEntry, isSpecial, LetterIndex, plainKey, withinOneEdit } from './dictionary.ts';
import { specialFits } from './calendar.ts';
import { Round } from './round.ts';
import { SheetRound } from './sheet.ts';

const dict = (id: string): DictEntry[] =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../../public/dict', `${id}.json`), 'utf8')) as DictEntry[];
const must = JSON.parse(readFileSync(join(import.meta.dirname, '../../data/must-know.json'), 'utf8')) as Record<string, string[]>;
/** Must-know typos that find nothing; rewrite with PIN_LOST_TYPOS=1 only when a change makes the list shorter. */
const LOST_TYPOS_PATH = join(import.meta.dirname, 'golden-lost-typos.json');
const entries = Object.fromEntries(ALL_CATEGORIES.map((c) => [c, dict(c)])) as Record<CategoryId, DictEntry[]>;
const indexes = new Map<string, LetterIndex>();
const indexOf = (category: CategoryId, letter: string) => {
  const key = `${category}:${letter}`;
  let idx = indexes.get(key);
  if (!idx) indexes.set(key, (idx = new LetterIndex(category, letter, entries[category])));
  return idx;
};
/**
 * The next word typed after an answer: the most popular non-tail answer by source popularity alone (entries without
 * `z`, `t`, `ta`), so the pairs stay the same when text frequency or country tiers reorder a column (code review
 * 2026-12-02: with answers[0], a new order silently dropped still-broken pairs such as Porto + Pajak from the lists).
 */
const tierIndexes = new Map<string, LetterIndex>();
const nextWord = (category: CategoryId, letter: string): LetterIndex['answers'][number] | undefined => {
  const key = `${category}:${letter}`;
  let tiers = tierIndexes.get(key);
  if (!tiers) tierIndexes.set(key, (tiers = new LetterIndex(category, letter, entries[category].map(({ z: _z, t: _t, ta: _ta, ...e }) => e))));
  const first = tiers.answers.find((a) => !a.tail);
  return first ? (indexOf(category, letter).answers.find((a) => a.name === first.name) ?? undefined) : undefined;
};

/** One-letter typos after the round letter: a letter dropped, two neighbours swapped. */
function typos(word: string): string[] {
  const out = new Set<string>();
  for (let i = 1; i < word.length; i++) {
    out.add(word.slice(0, i) + word.slice(i + 1));
    if (i + 1 < word.length) out.add(word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2));
  }
  out.delete(word);
  return [...out];
}

/**
 * Must-know answers that wait for the pause when typed fast (a longer answer starts with them: Maria / Marianna), so
 * the test without a pause skips them. Pinned: a word that stops stamping at once must show up here, not vanish.
 */
const WAITS_FOR_PAUSE: string[] = [
  'Irlandia', 'Bonn', 'Berno', 'Porto', 'Mińsk', 'Kaliningrad', 'Lima', 'Tel Awiw', 'Szczecin', 'Koło', 'Marrakech',
  'Bern', 'Berno', 'Milano', 'Munchen', 'Lisbona', 'Maria', 'Jan', 'Kamil', 'Julia', 'Bruno', 'Koń', 'Niedźwiedź',
  'Lew', 'Wąż', 'Kangur', 'Jeż', 'Kret', 'Foka', 'Mysz', 'Sosna', 'Buk', 'Fiołek', 'Lilia', 'Goździk', 'Bluszcz',
  'Gruszka', 'Malina', 'Śliwka', 'Mango', 'Cebula', 'Czosnek', 'Kapusta', 'Kalafior', 'Sałata', 'Dynia', 'Fasola',
  'Seler', 'Por', 'Orzech',
];

describe('must-know answers on the real dictionaries', () => {
  it('a one-letter typo of a must-know answer finds that answer or nothing, never another one', () => {
    const wrong: string[] = [];
    for (const category of ALL_CATEGORIES) {
      for (const word of must[category] ?? []) {
        const idx = indexOf(category, word.charAt(0));
        const meant = idx.lookup(word);
        if (!meant) continue;
        for (const typo of typos(word)) {
          // An exact hit of another answer is that answer, not a typo.
          if (idx.lookup(typo)) continue;
          const found = idx.closest(typo);
          // A typo exactly as close to another answer is a fair guess for the more popular one (Otrawa: Ottawa).
          if (found && withinOneEdit(plainKey(typo), plainKey(found.name))) continue;
          if (found && answerKey(found.name) !== answerKey(meant.name)) wrong.push(`${category}: ${typo} -> ${found.name} (meant ${meant.name})`);
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  // The test above allows "nothing", so losing typo tolerance was invisible to it: after the wordfreq rarity
  // (2026-12-02) ~70 typos of popular words (Kokosy, Marynarz, Barman) went to "unknown" with a green check (repeat of
  // lesson code-26). Pinned: the typos that find nothing today. The list may only shrink; a new entry is a regression.
  it('the must-know typos that find nothing are exactly the pinned ones', () => {
    const lost: string[] = [];
    for (const category of ALL_CATEGORIES) {
      for (const word of must[category] ?? []) {
        const idx = indexOf(category, word.charAt(0));
        if (!idx.lookup(word)) continue;
        for (const typo of typos(word)) {
          // closest() ignores words under 6 letters by design: only typos it is meant to fix count.
          if (answerKey(typo).length < 6 || idx.lookup(typo)) continue;
          if (!idx.closest(typo)) lost.push(`${category}: ${typo} (${word})`);
        }
      }
    }
    lost.sort();
    if (process.env.PIN_LOST_TYPOS) writeFileSync(LOST_TYPOS_PATH, JSON.stringify(lost, null, 1) + '\n');
    expect(lost).toEqual(JSON.parse(readFileSync(LOST_TYPOS_PATH, 'utf8')));
  });

  /**
   * Types a must-know answer fast (letters 0.12 s apart), then ends it one way, then types the most popular name on
   * the same letter into the next column (the hardest neighbour: same first letter). Returns what the columns hold
   * when the word or the next one went wrong, otherwise null.
   */
  type Between = 'pause' | 'done' | 'tap' | 'none' | 'mid-pause';
  const between: Between[] = ['pause', 'done', 'tap', 'none', 'mid-pause'];
  function typeTwo(category: CategoryId, word: string, how: Between): string | null {
    const letter = word.charAt(0);
    const idx = indexOf(category, letter);
    const meant = idx.lookup(word)!;
    const next = nextWord('name', letter)!;
    const r = new Round(letter, [idx, indexOf('name', letter)]);
    r.start();
    const typeFast = (text: string, pauseBefore = -1) => {
      [...text].forEach((ch, i) => {
        // A long thought in the middle of the word ("Daka|r", "Nan|tes"), longer than the prefix pause.
        if (i === pauseBefore) r.tick(r.rules.prefixPause + 0.1);
        r.type(ch);
        r.tick(0.12);
      });
    };
    const rest = word.slice(1);
    typeFast(rest, how === 'mid-pause' ? Math.ceil(rest.length / 2) : -1);
    // Without a pause or Done a prefix of a longer answer cannot be told from its start ("Kolo|brzeg"): by design.
    // Such words are listed (pinned below), so a word that stops stamping at once fails the test instead of leaving it.
    if (how === 'none' && r.slots[0]!.status !== 'stamped') {
      waitsForPause.push(word);
      return null;
    }
    if (how === 'pause' || how === 'mid-pause') r.tick(r.rules.prefixPause + 0.1);
    if (how === 'done') r.done();
    if (how === 'tap') r.select(1);
    typeFast(next.name.slice(1));
    r.tick(1);
    if (r.slots[0]!.answer?.name === meant.name && r.slots[1]!.answer?.name === next.name) return null;
    return `${category}: ${word} + ${next.name} -> ${r.slots.map((s) => s.answer?.name ?? s.typed).join(' | ')}`;
  }

  const waitsForPause: string[] = [];
  const glued = Object.fromEntries(between.map((how) => [how, [] as string[]])) as Record<Between, string[]>;
  for (const category of CATEGORIES) {
    for (const word of must[category] ?? []) {
      const meant = indexOf(category, word.charAt(0)).lookup(word);
      // The tail of the sources waits for the pause by design (rare names, small towns).
      if (!meant || meant.tail || !nextWord('name', word.charAt(0))) continue;
      for (const how of between) {
        const wrong = typeTwo(category, word, how);
        if (wrong) glued[how].push(wrong);
      }
    }
  }

  // Known and not fixed (the lists may only shrink: a new entry is a regression). A pause then letters of a longer
  // popular answer carry on by design ("Kangur" + "r": Kangur rudy; "Bonn" + "a": a longer town). Fixed in the
  // retro follow-up 2026-12-01: a doubled letter at the seam ("Maria" + "a...") and a plural alias ("Tulipany").
  it('typed fast with a short pause between words, a known must-know answer stays and the next word goes next', () => {
    expect(glued.pause).toEqual([
      'city: Bonn + Barbara -> Bonnarbara | B',
      'city: Mińsk + Maria -> Mińskaria | M',
      'animal: Kangur + Krzysztof -> Kangurrzysztof | K',
      'fruitveg: Śliwka + Światosław -> Śliwkawiatosław | Ś',
      'fruitveg: Kalafior + Krzysztof -> Kalafiorrzysztof | K',
    ]);
  });

  it('Done after a word: it stays and the next word goes next', () => {
    // Before the retro follow-up: Koty, Tulipany and Szparagi spilled their plural ending into the next column.
    expect(glued.done).toEqual([]);
  });

  it('a tap on the next column after a word: it stays and the next word goes there', () => {
    expect(glued.tap).toEqual([]);
  });

  it('no pause between words: a word stamped at once stays and the next word goes next', () => {
    expect(glued.none).toEqual([]);
    // Words that wait for the pause (a longer answer starts with them): they are not tested without a pause.
    expect(waitsForPause).toEqual(WAITS_FOR_PAUSE);
  });

  it('a pause in the middle of a word, then a short pause after it: the word and the next one are right', () => {
    // The half typed before the pause is an answer of its own ("Kai" for Kair, "Igo" for Igor) and the rest does not
    // spell a longer one; or the carry-on by design as above.
    expect(glued['mid-pause']).toEqual([
      'city: Bonn + Barbara -> Bonarbara | B',
      'city: Ateny + Anna -> Ath | Anny',
      'city: Mińsk + Maria -> Mińskaria | M',
      'city: Kair + Krzysztof -> Kai | Krzysztof',
      'city: Milano + Maria -> Mila | Mnoaria',
      'name: Anna + Anna -> Ann | Anna',
      'name: Lena + Lech -> Leen | Laech',
      'name: Igor + Irena -> Igo | Irena',
      'animal: Kangur + Krzysztof -> Kangurrzysztof | K',
      'fruitveg: Śliwka + Światosław -> Śliwkawiatosław | Ś',
      'fruitveg: Kalafior + Krzysztof -> Kalafiorrzysztof | K',
    ]);
  });
});

describe('open sheet (the School) on the real dictionaries', () => {
  /**
   * A must-know answer typed fast in its column, ended one way, then the most popular answer of another category on
   * the same letter typed fast into the column the cursor moved to. Different categories on purpose: a rule that
   * asks the wrong column's dictionary only shows there (review 2026-12-01).
   */
  type End = 'pause' | 'done' | 'tap' | 'none';
  function sheetTwo(category: CategoryId, other: CategoryId, word: string, end: End): string | null {
    const letter = word.charAt(0);
    const idx = indexOf(category, letter);
    const meant = idx.lookup(word);
    const next = nextWord(other, letter);
    if (!meant || meant.tail || !next) return null;
    const rest = CATEGORIES.filter((c) => c !== category && c !== other).slice(0, 2);
    const sheet = new SheetRound(letter, [idx, indexOf(other, letter), ...rest.map((c) => indexOf(c, letter))]);
    sheet.start();
    const typeFast = (text: string) => {
      for (const ch of text) {
        sheet.type(ch);
        sheet.tick(0.12);
      }
    };
    typeFast(word.slice(1));
    if (end === 'pause') sheet.tick(sheet.columns[0]!.rules.prefixPause + 0.1);
    else if (end === 'done') sheet.done();
    // The second word may only go on when the first is stamped (a word waiting for the pause needs one).
    if (!sheet.columns[0]!.words.length) sheet.tick(sheet.columns[0]!.rules.prefixPause + 0.1);
    // A tap on the column the cursor moved to: the stamped word is final, nothing carries it on.
    if (end === 'tap') sheet.select(sheet.active);
    typeFast(next.name.slice(1));
    sheet.tick(1);
    const got = sheet.columns.slice(0, 2).map((c) => c.words.map((w) => w.answer.name).join('+') || c.typed);
    return got[0] === meant.name && got[1] === next.name ? null : `${category}/${other} ${end}: ${word} + ${next.name} -> ${got.join(' | ')}`;
  }

  it('a longer hand-made alias stays with its stamp, with or without a pause (Mercedes Benz, Aktorka, Naleśniki)', () => {
    const wrong: string[] = [];
    for (const category of ALL_CATEGORIES.filter((c) => c !== 'city')) {
      for (const e of entries[category]) {
        for (const alias of e.a ?? []) {
          // Aliases that go on from the shown name: a second word, a plural, a feminine form.
          if (alias.length <= e.n.length || !plainKey(alias).startsWith(plainKey(e.n))) continue;
          const letter = alias.charAt(0);
          const idx = indexOf(category, letter);
          const other = ALL_CATEGORIES.find((c) => c !== category && c !== 'city' && !isSpecial(c) && indexOf(c, letter).answers.some((a) => !a.tail));
          if (!other || !idx.lookup(e.n)) continue;
          const next = nextWord(other, letter)!;
          for (const end of ['pause', 'done', 'none'] as const) {
            const rest = CATEGORIES.filter((c) => c !== category && c !== other).slice(0, 2);
            const sheet = new SheetRound(letter, [idx, indexOf(other, letter), ...rest.map((c) => indexOf(c, letter))]);
            sheet.start();
            const typeFast = (text: string) => {
              for (const ch of text) {
                sheet.type(ch);
                sheet.tick(0.12);
              }
            };
            typeFast(alias.slice(1));
            if (end === 'pause') sheet.tick(sheet.columns[0]!.rules.prefixPause + 0.1);
            else if (end === 'done') sheet.done();
            typeFast(next.name.slice(1));
            sheet.tick(1);
            const got = sheet.columns.slice(0, 2).map((c) => c.words.map((w) => w.answer.name).join('+') || c.typed);
            if (got[0] !== idx.lookup(e.n)!.name || got[1] !== next.name) wrong.push(`${category} ${end}: ${alias} + ${next.name} -> ${got.join(' | ')}`);
          }
        }
      }
    }
    // Known: with no pause at all a plural that starts a longer spelling cannot be told from it ("Kangury" + "a":
    // Kangury rude). Real plurals from Morfeusz (2026-12-02) brought these pairs; the guessed "Tulipanowiece" went.
    expect(wrong).toEqual([
      'animal none: Kangury + Kanada -> Kanguryanada | K',
      'animal none: Krety + Kanada -> Kretyanada | K',
      'animal none: Lewy + Litwa -> Lewyitwa | L',
      'animal none: Niedźwiedzie + Niemcy -> Niedźwiedzieiemcy | N',
      'plant none: Kąkole + Kanada -> Kąkoleanada | K',
      'fruitveg none: Chrzany + Chiny -> Chrzanyhiny | C',
      'fruitveg none: Orzechy + Oman -> Orzechyman | O',
      'fruitveg none: Selery + Stany Zjednoczone -> Selerytany Zjednoczone | S',
    ]);
  });

  it('a must-know answer and the next word in another column never lose or glue letters', () => {
    const wrong: string[] = [];
    for (const category of ALL_CATEGORIES) {
      for (const other of ALL_CATEGORIES) {
        if (other === category) continue;
        for (const word of must[category] ?? []) {
          // A special column comes only on letters where it fits (calendar.ts): other pairs never meet in a round.
          const special = [category, other].find(isSpecial);
          if (special && !specialFits(indexOf(special, word.charAt(0)))) continue;
          for (const end of ['pause', 'done', 'tap', 'none'] as const) {
            const bad = sheetTwo(category, other, word, end);
            if (bad) wrong.push(bad);
          }
        }
      }
    }
    // Known, the same on the classic sheet: after a pause the next letters may carry on to a longer answer
    // (Mysz + "o": Myszołów, Fiołek + "a": Fiołek alpejski), and a plural typed with no pause at all (Marchewka).
    // GOLDEN_DUMP=1 writes the list to .golden-sheet.json (to pin new pairs of a new category after checking them).
    if (process.env.GOLDEN_DUMP) writeFileSync(join(import.meta.dirname, '../../.golden-sheet.json'), JSON.stringify(wrong, null, 1));
    // The list may only shrink: a new entry is a regression. The pairs of the special columns (carbrand, job, sport,
    // dish, 2026-12-01) and of the real plurals (2026-12-02: Niedźwiedź + "i": Niedźwiedzie) are new pairs, not new
    // behaviour: a carry-on after the pause (Tort + "e": Tortellini), or the typo match turning the joined letters into
    // another answer.
    expect(wrong).toEqual([
      'city/name pause: Bonn + Barbara -> Bonnarbara | B',
      'city/name none: Bonn + Barbara -> Bonnarbara | B',
      'city/name pause: Mińsk + Maria -> Mińskaria | M',
      'city/name none: Mińsk + Maria -> Mińskaria | M',
      'city/animal pause: Porto + Pająk -> Portoająk | P',
      'city/animal none: Porto + Pająk -> Portoająk | P',
      'city/animal pause: Mińsk + Małpa -> Mińskałpa | M',
      'city/animal none: Mińsk + Małpa -> Mińskałpa | M',
      'city/plant pause: Bonn + Bambus -> Bonnambus | B',
      'city/plant none: Bonn + Bambus -> Bonnambus | B',
      'city/plant pause: Porto + Palma -> Portoalma | P',
      'city/plant none: Porto + Palma -> Portoalma | P',
      'city/plant pause: Mińsk + Magnolia -> Mińskagnolia | M',
      'city/plant none: Mińsk + Magnolia -> Mińskagnolia | M',
      'city/fruitveg pause: Bonn + Bakłażan -> Bonnakłażan | B',
      'city/fruitveg none: Bonn + Bakłażan -> Bonnakłażan | B',
      'city/fruitveg pause: Porto + Papryczka chili -> Portoapryczka chili | P',
      'city/fruitveg none: Porto + Papryczka chili -> Portoapryczka chili | P',
      'city/fruitveg pause: Mińsk + Malina -> Mińskalina | M',
      'city/fruitveg none: Mińsk + Malina -> Mińskalina | M',
      'city/carbrand pause: Mińsk + Mazda -> Mińskazda | M',
      'city/carbrand none: Mińsk + Mazda -> Mińskazda | M',
      'city/carbrand pause: Szczecin + Seat -> Szczecineat | S',
      'city/carbrand none: Szczecin + Seat -> Szczecineat | S',
      'city/job pause: Bonn + Barman -> Bonnarman | B',
      'city/job none: Bonn + Barman -> Bonnarman | B',
      'city/job pause: Szczecin + Sekretarka -> Szczecinek | Sretarka',
      'city/job none: Szczecin + Sekretarka -> Szczecinek | Sretarka',
      'city/sport pause: Bonn + Badminton -> Bonnadminton | B',
      'city/sport none: Bonn + Badminton -> Bonnadminton | B',
      'city/sport pause: Mińsk + Maraton -> Mińskaraton | M',
      'city/sport none: Mińsk + Maraton -> Mińskaraton | M',
      'city/dish pause: Bonn + Babka -> Bonnabka | B',
      'city/dish none: Bonn + Babka -> Bonnabka | B',
      'city/dish pause: Porto + Parówki -> Portoarówki | P',
      'city/dish none: Porto + Parówki -> Portoarówki | P',
      'name/city pause: Jan + Jerozolima -> Janerozolima | J',
      'name/city none: Jan + Jerozolima -> Janerozolima | J',
      'animal/country pause: Niedźwiedź + Niemcy -> Niedźwiedźiemcy | N',
      'animal/country none: Niedźwiedź + Niemcy -> Niedźwiedźiemcy | N',
      'animal/city pause: Kangur + Kraków -> Kangurraków | K',
      'animal/city none: Kangur + Kraków -> Kangurraków | K',
      'animal/city pause: Mysz + Moskwa -> Myszoskwa | M',
      'animal/city none: Mysz + Moskwa -> Myszoskwa | M',
      'animal/name pause: Kangur + Krzysztof -> Kangurrzysztof | K',
      'animal/name none: Kangur + Krzysztof -> Kangurrzysztof | K',
      'animal/fruitveg pause: Wąż + Węgierka -> Wążęgierka | W',
      'animal/fruitveg none: Wąż + Węgierka -> Wążęgierka | W',
      'animal/job pause: Wąż + Weterynarz -> Wążeterynarz | W',
      'animal/job none: Wąż + Weterynarz -> Wążeterynarz | W',
      'animal/sport pause: Wąż + Wędkarstwo -> Wążędkarstwo | W',
      'animal/sport none: Wąż + Wędkarstwo -> Wążędkarstwo | W',
      'plant/fruitveg pause: Fiołek + Fasola -> Fiołekasola | F',
      'plant/fruitveg none: Fiołek + Fasola -> Fiołekasola | F',
      'plant/job pause: Fiołek + Farmaceuta -> Fiołekarmaceuta | F',
      'plant/job none: Fiołek + Farmaceuta -> Fiołekarmaceuta | F',
      'fruitveg/city pause: Śliwka + Świętochłowice -> Śliwkawiętochłowice | Ś',
      'fruitveg/city none: Śliwka + Świętochłowice -> Śliwkawiętochłowice | Ś',
      'fruitveg/city pause: Kalafior + Kraków -> Kalafiorraków | K',
      'fruitveg/city none: Kalafior + Kraków -> Kalafiorraków | K',
      'fruitveg/name pause: Śliwka + Światosław -> Śliwkawiatosław | Ś',
      'fruitveg/name none: Śliwka + Światosław -> Śliwkawiatosław | Ś',
      'fruitveg/name pause: Kalafior + Krzysztof -> Kalafiorrzysztof | K',
      'fruitveg/name none: Kalafior + Krzysztof -> Kalafiorrzysztof | K',
      'fruitveg/plant pause: Sałata + Słonecznik -> Sałatałonecznik | S',
      'fruitveg/plant none: Sałata + Słonecznik -> Sałatałonecznik | S',
      'fruitveg/job pause: Fasola + Farmaceuta -> Fasolaarmaceuta | F',
      'fruitveg/job none: Fasola + Farmaceuta -> Fasolaarmaceuta | F',
      'fruitveg/sport pause: Kalafior + Kometka -> Kalafiorometka | K',
      'fruitveg/sport none: Kalafior + Kometka -> Kalafiorometka | K',
      'sport/dish pause: Siatkówka + Spaghetti bolognese -> Siatkówkapaghetti bolognese | S',
      'sport/dish none: Siatkówka + Spaghetti bolognese -> Siatkówkapaghetti bolognese | S',
      'dish/carbrand pause: Tort + Tesla -> Tortesla | T',
      'dish/carbrand none: Tort + Tesla -> Tortesla | T',
    ]);
  });
});
