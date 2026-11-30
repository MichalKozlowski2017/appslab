import { CORS, json, sql } from '../lib/db.js';

/**
 * POST /api/events: anonymous events from Bystrzakowo (an app for children).
 * { build, platform, os, lang, device, dev, events: [{ n: name, t: time ms, d: { ... } }] }
 * Deliberately WITHOUT any install, session or device id: events can't be joined into one child's history.
 * IP addresses are not stored. The parent can switch sending off in the parent zone.
 */
const NAMES = new Set(['launch', 'open', 'asleep', 'round', 'funnel', 'visit', 'error']);
const PLATFORMS = new Set(['ios', 'android', 'web']);
const DEVICES = new Set(['phone', 'tablet']);
const MAX_BODY = 64 * 1024;
const MAX_EVENTS = 200;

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
    const ev = e as { n?: unknown; t?: unknown; d?: unknown };
    const name = String(ev.n);
    if (!NAMES.has(name)) return [];
    // Phone clocks can be wrong: times outside [now - 30 days, now + 1 h] become the receive time.
    const t = typeof ev.t === 'number' && ev.t > now - 30 * 86400_000 && ev.t < now + 3600_000 ? ev.t : now;
    const raw = ev.d && typeof ev.d === 'object' && !Array.isArray(ev.d) ? JSON.stringify(ev.d) : '{}';
    const data = raw.length <= 1000 ? raw : '{}';
    return [{ ts: new Date(t).toISOString(), name, data }];
  });
  if (rows.length === 0) return json({ ok: true, stored: 0 });

  await sql().query(
    `INSERT INTO events (ts, name, build, platform, os, lang, device, dev, data)
     SELECT ts, name, $3, $4, $5, $6, $7, $8, data::jsonb
     FROM unnest($1::timestamptz[], $2::text[], $9::text[]) AS r(ts, name, data)`,
    [rows.map((r) => r.ts), rows.map((r) => r.name), build, platform, os, lang, device, dev, rows.map((r) => r.data)],
  );
  return json({ ok: true, stored: rows.length });
}
