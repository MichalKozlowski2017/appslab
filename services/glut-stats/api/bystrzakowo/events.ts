import { CORS, json, sql } from '../../lib/db.js';

/**
 * POST /api/bystrzakowo/events: anonimowe zdarzenia z Bystrzakowa (aplikacja dla dzieci).
 * { build, platform, os, lang, device, dev, events: [{ n: nazwa, t: czas ms, d: { ... } }] }
 * Celowo BEZ identyfikatora instalacji, sesji czy urządzenia: zdarzeń nie da się połączyć w historię jednego dziecka.
 * Adresu IP nie zapisujemy. Rodzic może wyłączyć wysyłanie w strefie rodzica.
 */
const NAMES = new Set(['launch', 'open', 'asleep', 'round', 'funnel', 'visit', 'error']);
const PLATFORMS = new Set(['ios', 'android', 'web']);
const DEVICES = new Set(['phone', 'tablet']);
const MAX_BODY = 64 * 1024;
const MAX_EVENTS = 200;

const SCHEMA = `CREATE TABLE IF NOT EXISTS bystrzakowo_events (
  id          bigserial PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now(),
  ts          timestamptz NOT NULL,
  name        text        NOT NULL,
  build       text,
  platform    text,
  os          text,
  lang        text,
  device      text,
  dev         boolean     NOT NULL DEFAULT false,
  data        jsonb       NOT NULL DEFAULT '{}'::jsonb
)`;
let ready: Promise<unknown> | null = null;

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
    // Zegar telefonu bywa zły: czasy spoza [teraz - 30 dni, teraz + 1 h] zastępujemy chwilą odbioru.
    const t = typeof ev.t === 'number' && ev.t > now - 30 * 86400_000 && ev.t < now + 3600_000 ? ev.t : now;
    const raw = ev.d && typeof ev.d === 'object' && !Array.isArray(ev.d) ? JSON.stringify(ev.d) : '{}';
    const data = raw.length <= 1000 ? raw : '{}';
    return [{ ts: new Date(t).toISOString(), name, data }];
  });
  if (rows.length === 0) return json({ ok: true, stored: 0 });

  const db = sql();
  await (ready ??= db.query(SCHEMA).catch((err) => {
    ready = null;
    throw err;
  }));
  await db.query(
    `INSERT INTO bystrzakowo_events (ts, name, build, platform, os, lang, device, dev, data)
     SELECT ts, name, $3, $4, $5, $6, $7, $8, data::jsonb
     FROM unnest($1::timestamptz[], $2::text[], $9::text[]) AS r(ts, name, data)`,
    [rows.map((r) => r.ts), rows.map((r) => r.name), build, platform, os, lang, device, dev, rows.map((r) => r.data)],
  );
  return json({ ok: true, stored: rows.length });
}
