/**
 * Builds the prototype dictionaries in public/dict/<category>.json.
 *
 *   node games/letters/scripts/build-dict.ts [--refresh] [--only name,animal]
 *
 * --only rebuilds the listed categories and keeps the others as they are in public/dict (Wikidata changes over time,
 * so a full rebuild also moves countries and cities).
 *
 * Sources (raw downloads cached in assets-raw/letters/, licences in CREDITS.md):
 * - country: Wikidata sovereign states (CC0), Polish labels and aliases, popularity = sitelinks.
 * - city: Wikidata Polish towns (CC0) + GeoNames world cities >= 30k (CC BY 4.0) named in Polish by Wikidata,
 *   popularity = sitelinks (Polish towns x3, capped by population).
 * - name: PESEL first names 2019 from dane.gov.pl (CC0), count >= 5, popularity = count. Diminutives from the hand-made
 *   data/name-diminutives.json: aliases of the full name on its letter (one answer), own entries on another letter.
 * - animal, plant, fruitveg: hand-made lists in data/ (animals, plants, fruit-veg), popularity = tier, plurals accepted
 *   (data/plurals.json, from Morfeusz).
 * - carbrand, job, sport, dish (special columns): hand-made lists in data/ (car-brands, jobs, sports, dishes),
 *   popularity = tier, no automatic plurals (the lists carry the forms players type).
 *
 * Output entry: { n: display name, a?: aliases, p: popularity (higher = more common) }.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { answerKey, letterKey, normalizeRest } from '../src/sim/dictionary.ts';

const GAME = resolve(import.meta.dirname, '..');
const CACHE = resolve(GAME, '../../assets-raw/letters');
const OUT = resolve(GAME, 'public/dict');
const refresh = process.argv.includes('--refresh');
const onlyAt = process.argv.indexOf('--only');
const only = onlyAt >= 0 ? (process.argv[onlyAt + 1] ?? '').split(',') : null;
const UA = 'appslab-dict-builder/0.1';

interface Entry {
  n: string;
  a?: string[];
  p: number;
  z?: number;
  t?: number;
  ta?: Record<string, number>;
}

async function cached(name: string, fetcher: () => Promise<string>): Promise<string> {
  const file = resolve(CACHE, name);
  if (!refresh && existsSync(file)) return readFile(file, 'utf8');
  const text = await fetcher();
  await writeFile(file, text);
  return text;
}

async function sparql(query: string): Promise<string> {
  return sparqlPost(query);
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** POST query with polite pacing: Wikidata answers 429 to bursts, so wait and retry. */
async function sparqlPost(query: string): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(attempt === 0 ? 1500 : 15000 * attempt);
    const res = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: { Accept: 'text/csv', 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
      body: new URLSearchParams({ query }),
    });
    const text = await res.text();
    if (res.ok && !text.trimStart().startsWith('<')) return text;
    console.log(`Wikidata ${res.status}, retrying`);
  }
  throw new Error('Wikidata: too many failed attempts');
}

async function download(url: string): Promise<string> {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.text();
}

/** Minimal CSV parser (quoted fields allowed). */
function csv(text: string): string[][] {
  const rows: string[][] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const cells: string[] = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted) {
        if (c === '"' && line[i + 1] === '"') (cur += '"'), i++;
        else if (c === '"') quoted = false;
        else cur += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') cells.push(cur), (cur = '');
      else cur += c;
    }
    cells.push(cur);
    rows.push(cells);
  }
  return rows.slice(1);
}

/** Labels that are not usable answers: brackets, commas, digits, Latin-only codes. */
const usable = (s: string) => s.length >= 2 && !/[()\[\],0-9/]/.test(s) && /^\p{Lu}/u.test(s);

function finish(map: Map<string, Entry>): Entry[] {
  return [...map.values()].sort((a, b) => b.p - a.p || a.n.localeCompare(b.n, 'pl'));
}

async function countries(): Promise<Entry[]> {
  const fixes = JSON.parse(await readFile(resolve(GAME, 'data/fixes.json'), 'utf8')).country as {
    pop?: Record<string, number>;
    rename: Record<string, string>;
    alias: Record<string, string[]>;
    add: Record<string, number>;
  };
  const main = csv(
    await cached('countries.csv', () =>
      sparql(
        'SELECT ?item ?label ?links WHERE { ?item wdt:P31 wd:Q3624078 . FILTER NOT EXISTS { ?item wdt:P576 ?end } ?item rdfs:label ?label . FILTER(lang(?label)="pl") ?item wikibase:sitelinks ?links . }',
      ),
    ),
  );
  const alts = csv(
    await cached('country-alts.csv', () =>
      sparql(
        'SELECT ?item ?alt WHERE { ?item wdt:P31 wd:Q3624078 . FILTER NOT EXISTS { ?item wdt:P576 ?end } ?item skos:altLabel ?alt . FILTER(lang(?alt)="pl") }',
      ),
    ),
  );
  const byItem = new Map<string, Entry>();
  for (const [item, label, links] of main) {
    const n = fixes.rename[label] ?? label;
    const e: Entry = { n, p: Number(links) };
    // Aliases starting with another letter ("USA" for Stany Zjednoczone) come only from data/fixes.json.
    if (fixes.alias[n]) e.a = [...fixes.alias[n]];
    byItem.set(item, e);
  }
  for (const [item, alt] of alts) {
    const e = byItem.get(item);
    // Wikidata aliases are noisy ("Kraj Kwitnacej Wisni", "Pleasant Island"): keep only same-letter spellings.
    if (!e || !usable(alt) || alt === e.n || alt.charAt(0) !== e.n.charAt(0)) continue;
    e.a = [...new Set([...(e.a ?? []), alt])];
  }
  // Territories, parts of the UK, unrecognised and former states: the classic game accepts them.
  const out = new Map([...byItem.values()].map((e) => [e.n, e]));
  for (const [n, p] of Object.entries(fixes.add)) {
    if (out.has(n)) continue;
    out.set(n, fixes.alias[n] ? { n, a: [...fixes.alias[n]], p } : { n, p });
  }
  // Popularity of an item that is not the famous one ("Kingdom of Denmark" has a fraction of Denmark's links).
  for (const [n, p] of Object.entries(fixes.pop ?? {})) {
    const e = out.get(n);
    if (e) e.p = p;
  }
  // Hand tiers (data/country-tiers.json): sitelinks are nearly flat for states, the tier sets the share (dictionary.ts).
  const tiers = JSON.parse(await readFile(resolve(GAME, 'data/country-tiers.json'), 'utf8')) as {
    '3': string[];
    '2': string[];
    aliases: Record<string, number>;
  };
  const unknown = [...tiers['3'], ...tiers['2']].filter((n) => !out.has(n));
  if (unknown.length) throw new Error(`country-tiers.json: not in the dictionary: ${unknown.join(', ')}`);
  const both = tiers['3'].filter((n) => tiers['2'].includes(n));
  if (both.length) throw new Error(`country-tiers.json: on two tiers: ${both.join(', ')}`);
  // An alias that is another entry's name made two answers of one name ("Anglia" for Wielka Brytania and Anglia
  // itself): the ghost could stamp both, one of them gold, and the player could only ever reach the first.
  for (const e of out.values()) {
    if (!e.a) continue;
    e.a = e.a.filter((alias) => !out.has(alias));
    if (!e.a.length) delete e.a;
  }
  for (const e of out.values()) {
    e.t = tiers['3'].includes(e.n) ? 3 : tiers['2'].includes(e.n) ? 2 : 1;
    const own = Object.entries(tiers.aliases).filter(([alias]) => e.a?.includes(alias));
    if (own.length) e.ta = Object.fromEntries(own);
  }
  // A listed alias counts only on another letter, as the first spelling there (dictionary.ts, shareWeight).
  const first = (x: string) => x.charAt(0).toLocaleLowerCase('pl');
  for (const e of out.values()) {
    for (const alias of Object.keys(e.ta ?? {})) {
      const before = (e.a ?? []).filter((x) => first(x) === first(alias));
      if (first(alias) === first(e.n) || before[0] !== alias) throw new Error(`country-tiers.json: alias ${alias} is not the first spelling of ${e.n} on its own letter`);
    }
  }
  const aliases = new Set([...out.values()].flatMap((e) => Object.keys(e.ta ?? {})));
  const stray = Object.keys(tiers.aliases).filter((a) => !aliases.has(a));
  if (stray.length) throw new Error(`country-tiers.json: aliases not in the dictionary: ${stray.join(', ')}`);
  return finish(out);
}

/**
 * World cities: GeoNames cities with at least 30k people (CC BY 4.0), Polish names from Wikidata by GeoNames id.
 * One big Wikidata query times out, so ids go in batches.
 */
async function worldCities(): Promise<[string, number, string][]> {
  const dir = resolve(CACHE, 'geonames');
  await mkdir(dir, { recursive: true });
  const txt = resolve(dir, 'cities15000.txt');
  if (refresh || !existsSync(txt)) {
    const zip = resolve(dir, 'cities15000.zip');
    const res = await fetch('https://download.geonames.org/export/dump/cities15000.zip', { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`GeoNames ${res.status}`);
    await writeFile(zip, Buffer.from(await res.arrayBuffer()));
    execFileSync('unzip', ['-o', '-q', zip, '-d', dir]);
  }
  const ids = (await readFile(txt, 'utf8'))
    .split('\n')
    .map((line) => line.split('\t'))
    .filter((f) => Number(f[14]) >= 30000 || f[7] === 'PPLC')
    .map((f) => f[0]!);
  const rows: [string, number, string][] = [];
  for (let i = 0; i < ids.length; i += 500) {
    const batch = ids.slice(i, i + 500);
    const text = await cached(`world-${i / 500}.csv`, () =>
      sparqlPost(
        `SELECT ?gid ?label ?links WHERE { VALUES ?gid { ${batch.map((id) => `"${id}"`).join(' ')} } ?item wdt:P1566 ?gid ; rdfs:label ?label ; wikibase:sitelinks ?links . FILTER(lang(?label)="pl") }`,
      ),
    );
    for (const [gid, label, links] of csv(text)) rows.push([label!, Number(links), gid!]);
  }
  return rows;
}

async function cities(): Promise<Entry[]> {
  const pl = csv(
    await cached('pl-towns.csv', () =>
      sparql(
        'SELECT ?item ?label (MAX(?p) AS ?pop) ?links WHERE { VALUES ?cls { wd:Q515 wd:Q2616791 wd:Q925381 wd:Q1549591 wd:Q7930989 } ?item wdt:P31 ?cls ; wdt:P17 wd:Q36 . ?item rdfs:label ?label . FILTER(lang(?label)="pl") OPTIONAL { ?item wdt:P1082 ?p } ?item wikibase:sitelinks ?links . } GROUP BY ?item ?label ?links',
      ),
    ),
  );
  // Three overlapping sources, because each misses some famous cities:
  // GeoNames ids (Wikidata sometimes links the municipality instead), cities over 500k, and big cities / capitals.
  const world = await worldCities();
  const large = csv(
    await cached('world-cities-v2.csv', () =>
      sparql(
        'SELECT ?item ?label (MAX(?p) AS ?pop) ?links (SAMPLE(?g) AS ?gid) WHERE { ?item wdt:P31/wdt:P279* wd:Q515 ; wdt:P1082 ?p . FILTER(?p >= 500000) ?item rdfs:label ?label . FILTER(lang(?label)="pl") ?item wikibase:sitelinks ?links . OPTIONAL { ?item wdt:P1566 ?g } } GROUP BY ?item ?label ?links',
      ),
    ),
  );
  const big = csv(
    await cached('big-cities-v2.csv', () =>
      sparql(
        'SELECT ?item ?label (MAX(?p) AS ?pop) ?links (SAMPLE(?g) AS ?gid) WHERE { { ?item wdt:P31 wd:Q1549591 } UNION { ?item wdt:P31 wd:Q1637706 } UNION { ?item wdt:P31 wd:Q200250 } UNION { ?c wdt:P31 wd:Q3624078 ; wdt:P36 ?item } UNION { ?item wdt:P31 wd:Q515 ; wdt:P1082 ?pp . FILTER(?pp >= 50000) } ?item rdfs:label ?label . FILTER(lang(?label)="pl") ?item wikibase:sitelinks ?links . OPTIONAL { ?item wdt:P1082 ?p } OPTIONAL { ?item wdt:P1566 ?g } } GROUP BY ?item ?label ?links',
      ),
    ),
  );
  const municipal = csv(
    await cached('municipal-cities-v2.csv', () =>
      sparql(
        // Cities that Wikidata describes as municipalities (Italy, Spain, Switzerland, Norway...), over 50k people.
        'SELECT ?item ?label (MAX(?p) AS ?pop) ?links (SAMPLE(?g) AS ?gid) WHERE { VALUES ?cls { wd:Q747074 wd:Q2074737 wd:Q70208 wd:Q262166 wd:Q42744322 wd:Q484170 wd:Q493522 wd:Q2039348 wd:Q667509 wd:Q262882 wd:Q755707 wd:Q127448 wd:Q13217644 wd:Q51929311 wd:Q2264924 wd:Q1093829 wd:Q7930989 wd:Q3184121 wd:Q1115575 } ?item wdt:P31 ?cls ; wdt:P1082 ?p . FILTER(?p >= 50000) ?item rdfs:label ?label . FILTER(lang(?label)="pl") ?item wikibase:sitelinks ?links . OPTIONAL { ?item wdt:P1566 ?g } } GROUP BY ?item ?label ?links',
      ),
    ),
  );
  for (const [, label, , links, gid] of [...large, ...big, ...municipal]) world.push([label!, Number(links), gid ?? '']);
  const map = new Map<string, Entry>();
  // GeoNames ids from Wikidata, to attach the right city's spellings later ("Berno" is Bern, not Brno).
  const gidOf = new Map<string, Set<string>>();
  const add = (label: string, p: number, gid = '') => {
    if (!usable(label)) return;
    if (gid) gidOf.set(label, new Set([...(gidOf.get(label) ?? []), gid]));
    const prev = map.get(label);
    if (!prev || prev.p < p) map.set(label, { n: label, p });
  };
  // Sitelinks of small Polish towns are inflated by bot-made articles: cap them by population.
  for (const [, label, pop, links] of pl) {
    const byPop = 40 * Math.log2(Math.max(Number(pop) || 2000, 2000) / 1000);
    add(label, Math.min(Number(links) * 3, byPop));
  }
  for (const [label, links, gid] of world) add(label, links, gid);
  const fixes = JSON.parse(await readFile(resolve(GAME, 'data/fixes.json'), 'utf8')).city as {
    pop?: Record<string, number>;
    add: Record<string, number>;
    alias: Record<string, string[]>;
  };
  for (const [label, p] of Object.entries(fixes.add)) add(label, p);
  for (const [label, aliases] of Object.entries(fixes.alias)) {
    const e = map.get(label);
    if (e) e.a = [...new Set([...(e.a ?? []), ...aliases])];
  }
  // Popularity of capitals matched to their municipality item (Oslo, Bern) instead of the city.
  for (const [label, p] of Object.entries(fixes.pop ?? {})) {
    const e = map.get(label);
    if (e) e.p = p;
  }
  await addGeoNamesSpellings(map, gidOf);
  return finish(map);
}

/** A GeoNames alternate name a player might type: Latin script, capitalised, not a code ("RAK") or transliteration. */
const typeable = (s: string) =>
  s.length >= 3 && s.length <= 30 && /^[\p{Lu}][\p{L}' .-]*$/u.test(s) && !/^[\p{Lu}]+$/u.test(s) && /^[\p{Script=Latin}' .-]+$/u.test(s);

/**
 * Every spelling GeoNames knows for a city ("Marakesz", "Marrakech", "Marrakesh") becomes an accepted alias, and
 * cities over 15k people without a Polish name join under their GeoNames name.
 */
async function addGeoNamesSpellings(map: Map<string, Entry>, gidOf: Map<string, Set<string>>): Promise<void> {
  const rows = (await readFile(resolve(CACHE, 'geonames/cities15000.txt'), 'utf8')).split('\n').map((l) => l.split('\t'));
  interface Place {
    id: string;
    name: string;
    ascii: string;
    pop: number;
    spellings: string[];
    used: boolean;
  }
  const byName = new Map<string, Place[]>();
  const byId = new Map<string, Place>();
  const places: Place[] = [];
  // Plain key for matching names (no doubled-letter folding: "Ba-an" must not meet "Bann").
  const plain = (s: string) => normalizeRest(s.slice(0, 1)) + s.slice(1).toLocaleLowerCase('pl').normalize('NFD').replace(/\p{M}/gu, '').replace(/[\s\-.']/g, '');
  for (const f of rows) {
    if (f.length < 15) continue;
    const name = f[1]!;
    const spellings = [name, f[2]!, ...(f[3] ?? '').split(',')].filter(typeable);
    const place: Place = { id: f[0]!, name, ascii: f[2]!, pop: Number(f[14]) || 0, spellings: [...new Set(spellings)], used: false };
    places.push(place);
    byId.set(place.id, place);
    for (const n of new Set([plain(name), plain(place.ascii)])) byName.set(n, [...(byName.get(n) ?? []), place]);
  }
  const aliasesFor = (place: Place, own: string): string[] => {
    const seen = new Set([answerKey(own)]);
    const first = answerKey(own).charAt(0);
    const out: string[] = [];
    for (const sp of place.spellings) {
      const key = answerKey(sp);
      // Foreign spellings on another letter ("Kikako" for Chicago) would become odd answers there.
      if (key.charAt(0) !== first) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(sp);
    }
    return out;
  };
  // Polish names first: attach the spellings of the same city, by GeoNames id or else by its main name.
  for (const e of map.values()) {
    const linked = [...(gidOf.get(e.n) ?? [])].map((id) => byId.get(id)).filter((x): x is Place => !!x);
    const candidates = linked.length ? linked : (byName.get(plain(e.n)) ?? []);
    const match = candidates.sort((a, b) => b.pop - a.pop)[0];
    if (!match) continue;
    match.used = true;
    const extra = aliasesFor(match, e.n);
    if (extra.length) e.a = [...new Set([...(e.a ?? []), ...extra])];
  }
  // Cities with no Polish name: their own entry, rare by nature (popularity from population).
  for (const place of places) {
    if (place.used || place.pop < 15000 || map.has(place.name)) continue;
    const p = Math.round(8 * Math.log2(place.pop / 10000));
    const extra = aliasesFor(place, place.name);
    map.set(place.name, extra.length ? { n: place.name, a: extra, p } : { n: place.name, p });
  }
}

async function names(): Promise<Entry[]> {
  const base = 'https://api.dane.gov.pl/media/resources/20190719/';
  const male = csv(await cached('names-m.csv', () => download(`${base}IMIONA_M%C4%98SKIE.csv`)));
  const female = csv(await cached('names-f.csv', () => download(`${base}IMIONA_KOBIET.csv`)));
  const map = new Map<string, Entry>();
  for (const [raw, count] of [...male, ...female]) {
    const p = Number(count);
    if (!raw || p < 5 || /[^\p{L}-]/u.test(raw)) continue;
    const n = raw.charAt(0) + raw.slice(1).toLocaleLowerCase('pl');
    const prev = map.get(n);
    map.set(n, { n, p: (prev?.p ?? 0) + p });
  }
  await addDiminutives(map);
  return finish(map);
}

/**
 * "Darek" is "Dariusz": a diminutive on the full name's letter becomes its alias, so typing both counts as a repeat; a
 * diminutive registered as a name of its own ("Darek", 134 people) merges into the full name with its count.
 * Diminutives on another letter ("Kuba" for Jakub, "Gosia" for Małgorzata) never meet their full name in a round:
 * they form an entry of their own (same-letter forms as aliases: "Kubuś"), a tenth as popular as the full name, so
 * "Gosia" does not become the most common name on G and push the real ones there into rarer, richer points.
 */
async function addDiminutives(map: Map<string, Entry>): Promise<void> {
  const forms = JSON.parse(await readFile(resolve(GAME, 'data/name-diminutives.json'), 'utf8')) as Record<string, string[]>;
  const first = (s: string) => letterKey(s.charAt(0));
  const take = (d: string): number => {
    const own = map.get(d);
    if (!own) return 0;
    map.delete(d);
    return own.p;
  };
  for (const [full, list] of Object.entries(forms)) {
    const e = map.get(full);
    if (!e) throw new Error(`name-diminutives.json: "${full}" is not a registered name`);
    const fullP = e.p;
    const byLetter = new Map<string, string[]>();
    for (const d of list) byLetter.set(first(d), [...(byLetter.get(first(d)) ?? []), d]);
    for (const [letter, group] of byLetter) {
      const own = group.reduce((sum, d) => sum + take(d), 0);
      if (own > fullP / 4) console.warn(`name-diminutives.json: ${group.join('/')} (${own}) is a common name of its own next to ${full} (${fullP})`);
      if (letter === first(full)) {
        e.p += own;
        e.a = [...new Set([...(e.a ?? []), ...group])];
      } else {
        const [n, ...a] = group as [string, ...string[]];
        map.set(n, { n, ...(a.length ? { a } : {}), p: Math.max(own, Math.round(fullP / 10)) });
      }
    }
  }
}

/**
 * A hand-made list in data/ (tiers 3/2/1, aliases after '|'), with plurals accepted unless `plurals` is false.
 * With `freq`, each entry gets `z`: the Zipf frequency of its most written spelling (data/word-freq.json).
 */
async function handList(file: string, plurals = true, freq = true): Promise<Entry[]> {
  const data = JSON.parse(await readFile(resolve(GAME, 'data', file), 'utf8')) as Record<string, string[]>;
  // Real plurals from Morfeusz (scripts/dict-check/layer1.py --plurals): a guessed ending made "Końy" and missed "Słonie".
  const forms = JSON.parse(await readFile(resolve(GAME, 'data/plurals.json'), 'utf8')) as Record<string, string>;
  const plural = (s: string) => forms[s.toLocaleLowerCase('pl')] ?? '';
  // Frequencies from wordfreq (scripts/dict-check/layer1.py --freq), for the share of common nouns (dictionary.ts).
  const zipf = JSON.parse(await readFile(resolve(GAME, 'data/word-freq.json'), 'utf8')) as Record<string, number | string>; // plus a "note" string
  const map = new Map<string, Entry>();
  const unscored: string[] = [];
  for (const tier of ['3', '2', '1']) {
    for (const line of data[tier] ?? []) {
      const [n, ...a] = line.split('|') as [string, ...string[]];
      const cap = (x: string) => x.charAt(0).toLocaleUpperCase('pl') + x.slice(1);
      if (map.has(cap(n))) continue;
      // Players often type the plural ("truskawki", "pomidory"): accept it as a spelling of the same answer.
      const spellings = [...a, ...(plurals ? [n, ...a].map(plural) : [])].filter((x) => x && x !== n);
      const e: Entry = { n: cap(n), p: Number(tier) };
      if (spellings.length) e.a = [...new Set(spellings.map(cap))];
      // A word missing from word-freq.json (added after the last `layer1.py --freq`) gets no z and counts as its tier.
      const looked = [n, ...spellings].map((x) => zipf[x.toLocaleLowerCase('pl')]).filter((z) => typeof z === 'number');
      if (freq && looked.length) e.z = Math.round(Math.max(...looked) * 10) / 10;
      else if (freq) unscored.push(n);
      map.set(e.n, e);
    }
  }
  if (unscored.length) console.warn(`${file}: ${unscored.length} words without a frequency (run layer1.py --freq): ${unscored.slice(0, 8).join(', ')}`);
  return finish(map);
}

/**
 * Words accepted in the review of players' reports (scripts/review-words.ts): data/extra-words.json,
 * { category: ["Word", ...] }. They join with a low popularity (rare answers) unless already known.
 */
async function addExtraWords(all: Record<string, Entry[]>): Promise<void> {
  const file = resolve(GAME, 'data/extra-words.json');
  if (!existsSync(file)) return;
  const extra = JSON.parse(await readFile(file, 'utf8')) as Record<string, string[]>;
  for (const [category, words] of Object.entries(extra)) {
    const list = all[category];
    if (!list) {
      console.warn(`extra-words.json: unknown category "${category}" skipped`);
      continue;
    }
    const known = new Set(list.flatMap((e) => [e.n, ...(e.a ?? [])].map(answerKey)));
    for (const w of words) if (!known.has(answerKey(w))) list.push({ n: w, p: 1 });
  }
}

await mkdir(CACHE, { recursive: true });
await mkdir(OUT, { recursive: true });
const builders: Record<string, () => Promise<Entry[]>> = {
  country: countries,
  city: cities,
  name: names,
  animal: () => handList('animals.json'),
  plant: () => handList('plants.json'),
  fruitveg: () => handList('fruit-veg.json'),
  carbrand: () => handList('car-brands.json', false, false),
  job: () => handList('jobs.json', false),
  sport: () => handList('sports.json', false),
  dish: () => handList('dishes.json', false),
};
const unknown = only?.filter((id) => !builders[id]) ?? [];
if (unknown.length) throw new Error(`--only: unknown categories ${unknown.join(', ')}`);
const all: Record<string, Entry[]> = {};
for (const [id, build] of Object.entries(builders)) {
  all[id] = !only || only.includes(id) ? await build() : (JSON.parse(await readFile(resolve(OUT, `${id}.json`), 'utf8')) as Entry[]);
}
await addExtraWords(all);
for (const [id, entries] of Object.entries(all)) {
  await writeFile(resolve(OUT, `${id}.json`), JSON.stringify(entries));
  console.log(`${id}: ${entries.length} entries`);
}
