/**
 * Rarity probe report: the dictionary's estimate of each answer's share (and rarity 0-5) next to how often the
 * models gave it (rarity-probe.ts). Writes assets-raw/letters/dict-check/probe/report.json.
 *
 *   node games/letters/scripts/dict-check/rarity-report.ts
 *
 * Per category and letter: the answers either source ranks high, both shares, both rarities, the rank correlation
 * (Spearman) between the dictionary and each model over the dictionary's answers, and the answers it does not know.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { type CategoryId, type DictEntry, LetterIndex, rarityOf } from '../../src/sim/dictionary.ts';
import { PL } from '../../src/sim/locales/pl.ts';
import { PROBE_DIR, type ProbeFile } from './rarity-probe.ts';

const GAME = resolve(import.meta.dirname, '../..');
const TOP = 14;

/** Spearman's rank correlation with average ranks for ties. */
function spearman(a: number[], b: number[]): number {
  const ranks = (v: number[]) => {
    const order = v.map((x, i) => [x, i] as const).sort((p, q) => q[0] - p[0]);
    const r = new Array<number>(v.length);
    for (let i = 0; i < order.length; ) {
      let j = i;
      while (j + 1 < order.length && order[j + 1]![0] === order[i]![0]) j++;
      for (let k = i; k <= j; k++) r[order[k]![1]] = (i + j) / 2;
      i = j + 1;
    }
    return r;
  };
  const ra = ranks(a);
  const rb = ranks(b);
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const ma = mean(ra);
  const mb = mean(rb);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < ra.length; i++) {
    num += (ra[i]! - ma) * (rb[i]! - mb);
    da += (ra[i]! - ma) ** 2;
    db += (rb[i]! - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

const models = (await readdir(PROBE_DIR, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const combos = new Map<string, Record<string, ProbeFile>>();
for (const model of models) {
  for (const file of await readdir(resolve(PROBE_DIR, model))) {
    const probe = JSON.parse(await readFile(resolve(PROBE_DIR, model, file), 'utf8')) as ProbeFile;
    const key = `${probe.category}-${probe.letter}`;
    combos.set(key, { ...combos.get(key), [model]: probe });
  }
}

const report = [];
for (const [key, byModel] of [...combos].sort()) {
  const [category, letter] = key.split('-') as [CategoryId, string];
  const entries = JSON.parse(await readFile(resolve(GAME, 'public/dict', `${category}.json`), 'utf8')) as DictEntry[];
  const index = new LetterIndex(category, letter, entries);
  const share = (model: string, name: string) => {
    const p = byModel[model];
    if (!p) return null;
    const total = p.raw.length || 1;
    return (p.counts[name] ?? 0) / total;
  };
  // Answers worth a row: the dictionary's top and every model's top.
  const names = new Set(index.answers.slice(0, TOP).map((a) => a.name));
  for (const model of Object.keys(byModel)) {
    for (const [name] of Object.entries(byModel[model]!.counts).filter(([n]) => !n.startsWith('?')).sort((a, b) => b[1] - a[1]).slice(0, TOP)) names.add(name);
  }
  const byName = new Map(index.answers.map((a) => [a.name, a]));
  const rows = [...names]
    .map((name) => {
      const a = byName.get(name)!;
      const models: Record<string, { share: number; rarity: number }> = {};
      for (const model of Object.keys(byModel)) {
        const s = share(model, name)!;
        models[model] = { share: s, rarity: rarityOf(s) };
      }
      return { name, dictShare: a.share, dictRarity: a.rarity, models };
    })
    .sort((x, y) => y.dictShare - x.dictShare);
  const correlation: Record<string, number> = {};
  const known: Record<string, number> = {};
  const unknown: Record<string, [string, number][]> = {};
  for (const model of Object.keys(byModel)) {
    const p = byModel[model]!;
    // Over the answers the model gave at least once plus the dictionary's top: the ranking that matters for points.
    const pool = index.answers.filter((a) => names.has(a.name));
    correlation[model] = spearman(pool.map((a) => a.share), pool.map((a) => share(model, a.name)!));
    const unknownCount = Object.entries(p.counts).filter(([n]) => n.startsWith('?')).reduce((s, [, c]) => s + c, 0);
    known[model] = 1 - unknownCount / p.raw.length;
    unknown[model] = Object.entries(p.counts).filter(([n]) => n.startsWith('?')).map(([n, c]) => [n.slice(1), c] as [string, number]).sort((a, b) => b[1] - a[1]);
  }
  report.push({ category, categoryLabel: PL[`cat_${category}`], letter, samples: Object.fromEntries(Object.entries(byModel).map(([m, p]) => [m, p.raw.length])), rows, correlation, known, unknown });
}
await writeFile(resolve(PROBE_DIR, 'report.json'), JSON.stringify({ models, report }, null, 1));
for (const r of report) console.log(`${r.category} ${r.letter}: ${Object.entries(r.correlation).map(([m, c]) => `${m} rho ${c.toFixed(2)}, known ${(r.known[m]! * 100).toFixed(0)}%`).join('; ')}`);
