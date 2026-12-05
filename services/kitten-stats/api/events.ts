import { CORS, json, sql } from '../lib/db.js';

/**
 * POST /api/events: anonymous gameplay events from the kitten (games/kitten/src/stats.ts).
 * { build, platform, os, lang, device, dev, events: [{ n: name, t: time ms, u: event id, d: { ... } }] }
 * Deliberately WITHOUT any install, session or device id: events can't be joined into one player's history.
 * IP addresses are not stored. The player can switch sending off in the settings.
 */
/**
 * Fields the summary casts to a number or a boolean: an event with one of them of another type is dropped,
 * so one crafted event cannot break /api/summary (a failed cast fails the whole query).
 */
const INTS = ['day', 'news', 'wv'];
const NUMBERS = ['score', 'cost', 'sec'];
const BOOLS = ['first', 'paid', 'away', 'ill', 'cold', 'boot', 'done', 'record', 'eats', 'ok', 'on', 'w', 'mo'];

export function typed(name: string, d: Record<string, unknown>): boolean {
  const has = (k: string) => k in d && d[k] !== null && d[k] !== undefined;
  if (INTS.some((k) => has(k) && !Number.isInteger(d[k]))) return false;
  if (NUMBERS.some((k) => has(k) && !Number.isFinite(d[k]))) return false;
  if (BOOLS.some((k) => has(k) && typeof d[k] !== 'boolean')) return false;
  if (name === 'visit' && !Number.isFinite(d.rounds)) return false;
  return true;
}

const NAMES = new Set(['launch', 'active', 'visit', 'error', 'return', 'use', 'round', 'feed', 'buy', 'cure', 'wish', 'funnel', 'setting']);
const PLATFORMS = new Set(['ios', 'android', 'web']);
const DEVICES = new Set(['phone', 'tablet']);
const MAX_BODY = 256 * 1024;
const MAX_EVENTS = 200;
const MAX_DATA = 2000;

const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.length > 0 ? v.slice(0, max) : null);

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

export async function POST(request: Request): Promise<Response> {
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ error: 'too large' }, 413);
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return json({ error: 'bad json' }, 400);
  }
  const build = str(body.build, 32);
  const platform = PLATFORMS.has(String(body.platform)) ? String(body.platform) : null;
  const os = str(body.os, 40);
  const lang = str(body.lang, 10);
  const device = DEVICES.has(String(body.device)) ? String(body.device) : null;
  const dev = body.dev === true;
  if (!Array.isArray(body.events)) return json({ error: 'no events' }, 400);

  const now = Date.now();
  const rows = (body.events as unknown[]).slice(0, MAX_EVENTS).flatMap((e) => {
    if (!e || typeof e !== 'object') return [];
    const ev = e as { n?: unknown; t?: unknown; u?: unknown; d?: unknown };
    const name = String(ev.n);
    if (!NAMES.has(name)) return [];
    // Phone clocks can be wrong: times outside [now - 30 days, now + 1 h] become the receive time.
    const t = typeof ev.t === 'number' && ev.t > now - 30 * 86400_000 && ev.t < now + 3600_000 ? ev.t : now;
    const d = ev.d && typeof ev.d === 'object' && !Array.isArray(ev.d) ? (ev.d as Record<string, unknown>) : {};
    if (!typed(name, d)) return [];
    const raw = JSON.stringify(d);
    const data = raw.length <= MAX_DATA ? raw : '{}';
    const uid = typeof ev.u === 'string' && /^[0-9a-f]{16}$/.test(ev.u) ? ev.u : null;
    return [{ ts: new Date(t).toISOString(), name, data, uid }];
  });
  if (rows.length === 0) return json({ ok: true, stored: 0 });

  // A batch sent again (the answer to the first try was lost when the app went to the background) is stored once.
  const stored = await sql().query(
    `INSERT INTO events (ts, name, build, platform, os, lang, device, dev, data, uid)
     SELECT ts, name, $3, $4, $5, $6, $7, $8, data::jsonb, uid
     FROM unnest($1::timestamptz[], $2::text[], $9::text[], $10::text[]) AS r(ts, name, data, uid)
     ON CONFLICT (uid) DO NOTHING
     RETURNING id`,
    [rows.map((r) => r.ts), rows.map((r) => r.name), build, platform, os, lang, device, dev, rows.map((r) => r.data), rows.map((r) => r.uid)],
  );
  return json({ ok: true, stored: stored.length });
}
