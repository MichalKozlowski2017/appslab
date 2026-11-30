/**
 * Builds the prototype dictionaries in public/dict/<category>.json.
 *
 *   node games/letters/scripts/build-dict.ts [--refresh]
 *
 * Sources (raw downloads cached in assets-raw/letters/, licences in CREDITS.md):
 * - country: Wikidata sovereign states (CC0), Polish labels and aliases, popularity = sitelinks.
 * - city: Wikidata Polish towns (CC0) + GeoNames world cities >= 30k (CC BY 4.0) named in Polish by Wikidata,
 *   popularity = sitelinks (Polish towns x3, capped by population).
 * - name: PESEL first names 2019 from dane.gov.pl (CC0), count >= 50, popularity = count.
 * - fruitveg: hand-made list in data/fruit-veg.json, popularity = tier.
 *
 * Output entry: { n: display name, a?: aliases, p: popularity (higher = more common) }.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const GAME = resolve(import.meta.dirname, '..');
const CACHE = resolve(GAME, '../../assets-raw/letters');
const OUT = resolve(GAME, 'public/dict');
const refresh = process.argv.includes('--refresh');
const UA = 'appslab-dict-builder/0.1';

interface Entry {
  n: string;
  a?: string[];
  p: number;
}

async function cached(name: string, fetcher: () => Promise<string>): Promise<string> {
  const file = resolve(CACHE, name);
  if (!refresh && existsSync(file)) return readFile(file, 'utf8');
  const text = await fetcher();
  await writeFile(file, text);
  return text;
}

async function sparql(query: string): Promise<string> {
  const url = `https://query.wikidata.org/sparql?query=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: 'text/csv', 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Wikidata ${res.status}`);
  return res.text();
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
    if (res.ok && text.startsWith('gid,')) return text;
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
    rename: Record<string, string>;
    alias: Record<string, string[]>;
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
  return finish(new Map([...byItem.values()].map((e) => [e.n, e])));
}

/**
 * World cities: GeoNames cities with at least 30k people (CC BY 4.0), Polish names from Wikidata by GeoNames id.
 * One big Wikidata query times out, so ids go in batches.
 */
async function worldCities(): Promise<[string, number][]> {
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
  const rows: [string, number][] = [];
  for (let i = 0; i < ids.length; i += 500) {
    const batch = ids.slice(i, i + 500);
    const text = await cached(`world-${i / 500}.csv`, () =>
      sparqlPost(
        `SELECT ?gid ?label ?links WHERE { VALUES ?gid { ${batch.map((id) => `"${id}"`).join(' ')} } ?item wdt:P1566 ?gid ; rdfs:label ?label ; wikibase:sitelinks ?links . FILTER(lang(?label)="pl") }`,
      ),
    );
    for (const [, label, links] of csv(text)) rows.push([label!, Number(links)]);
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
    await cached('world-cities.csv', () =>
      sparql(
        'SELECT ?item ?label (MAX(?p) AS ?pop) ?links WHERE { ?item wdt:P31/wdt:P279* wd:Q515 ; wdt:P1082 ?p . FILTER(?p >= 500000) ?item rdfs:label ?label . FILTER(lang(?label)="pl") ?item wikibase:sitelinks ?links . } GROUP BY ?item ?label ?links',
      ),
    ),
  );
  const big = csv(
    await cached('big-cities.csv', () =>
      sparql(
        'SELECT ?item ?label (MAX(?p) AS ?pop) ?links WHERE { { ?item wdt:P31 wd:Q1549591 } UNION { ?item wdt:P31 wd:Q1637706 } UNION { ?item wdt:P31 wd:Q200250 } UNION { ?c wdt:P31 wd:Q3624078 ; wdt:P36 ?item } UNION { ?item wdt:P31 wd:Q515 ; wdt:P1082 ?pp . FILTER(?pp >= 50000) } ?item rdfs:label ?label . FILTER(lang(?label)="pl") ?item wikibase:sitelinks ?links . OPTIONAL { ?item wdt:P1082 ?p } } GROUP BY ?item ?label ?links',
      ),
    ),
  );
  const municipal = csv(
    await cached('municipal-cities.csv', () =>
      sparql(
        // Cities that Wikidata describes as municipalities (Italy, Spain, Switzerland, Norway...), over 50k people.
        'SELECT ?item ?label (MAX(?p) AS ?pop) ?links WHERE { VALUES ?cls { wd:Q747074 wd:Q2074737 wd:Q70208 wd:Q262166 wd:Q42744322 wd:Q484170 wd:Q493522 wd:Q2039348 wd:Q667509 wd:Q262882 wd:Q755707 wd:Q127448 wd:Q13217644 wd:Q51929311 wd:Q2264924 wd:Q1093829 wd:Q7930989 wd:Q3184121 wd:Q1115575 } ?item wdt:P31 ?cls ; wdt:P1082 ?p . FILTER(?p >= 50000) ?item rdfs:label ?label . FILTER(lang(?label)="pl") ?item wikibase:sitelinks ?links . } GROUP BY ?item ?label ?links',
      ),
    ),
  );
  for (const [, label, , links] of [...large, ...big, ...municipal]) world.push([label!, Number(links)]);
  const map = new Map<string, Entry>();
  const add = (label: string, p: number) => {
    if (!usable(label)) return;
    const prev = map.get(label);
    if (!prev || prev.p < p) map.set(label, { n: label, p });
  };
  // Sitelinks of small Polish towns are inflated by bot-made articles: cap them by population.
  for (const [, label, pop, links] of pl) {
    const byPop = 40 * Math.log2(Math.max(Number(pop) || 2000, 2000) / 1000);
    add(label, Math.min(Number(links) * 3, byPop));
  }
  for (const [label, links] of world) add(label, links);
  const fixes = JSON.parse(await readFile(resolve(GAME, 'data/fixes.json'), 'utf8')).city as {
    add: Record<string, number>;
    alias: Record<string, string[]>;
  };
  for (const [label, p] of Object.entries(fixes.add)) add(label, p);
  for (const [label, aliases] of Object.entries(fixes.alias)) {
    const e = map.get(label);
    if (e) e.a = [...new Set([...(e.a ?? []), ...aliases])];
  }
  return finish(map);
}

async function names(): Promise<Entry[]> {
  const base = 'https://api.dane.gov.pl/media/resources/20190719/';
  const male = csv(await cached('names-m.csv', () => download(`${base}IMIONA_M%C4%98SKIE.csv`)));
  const female = csv(await cached('names-f.csv', () => download(`${base}IMIONA_KOBIET.csv`)));
  const map = new Map<string, Entry>();
  for (const [raw, count] of [...male, ...female]) {
    const p = Number(count);
    if (!raw || p < 50 || /[^\p{L}-]/u.test(raw)) continue;
    const n = raw.charAt(0) + raw.slice(1).toLocaleLowerCase('pl');
    const prev = map.get(n);
    map.set(n, { n, p: (prev?.p ?? 0) + p });
  }
  return finish(map);
}

async function fruitVeg(): Promise<Entry[]> {
  const data = JSON.parse(await readFile(resolve(GAME, 'data/fruit-veg.json'), 'utf8')) as Record<string, string[]>;
  const map = new Map<string, Entry>();
  for (const tier of ['3', '2', '1']) {
    for (const line of data[tier] ?? []) {
      const [n, ...a] = line.split('|');
      const e: Entry = { n: n.charAt(0).toLocaleUpperCase('pl') + n.slice(1), p: Number(tier) };
      if (a.length) e.a = a.map((x) => x.charAt(0).toLocaleUpperCase('pl') + x.slice(1));
      map.set(e.n, e);
    }
  }
  return finish(map);
}

await mkdir(CACHE, { recursive: true });
await mkdir(OUT, { recursive: true });
const all: Record<string, Entry[]> = {
  country: await countries(),
  city: await cities(),
  name: await names(),
  fruitveg: await fruitVeg(),
};
for (const [id, entries] of Object.entries(all)) {
  await writeFile(resolve(OUT, `${id}.json`), JSON.stringify(entries));
  console.log(`${id}: ${entries.length} entries`);
}
