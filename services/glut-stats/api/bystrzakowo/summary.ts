import { CORS, json, sql } from '../../lib/db.js';

/**
 * GET /api/bystrzakowo/summary[?days=90]: zbiorcze liczby z Bystrzakowa (bez identyfikatorów, bo ich nie zbieramy).
 * Bez wersji przeglądarkowej, bez buildów deweloperskich (dev = true: telefony właściciela) i bez zdarzeń sprzed
 * BYSTRZAKOWO_SINCE (YYYY-MM-DD, np. dzień premiery: testy przed nią się nie liczą). Dni w czasie polskim.
 */
const TZ = 'Europe/Warsaw';

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(request: Request): Promise<Response> {
  const days = Math.min(365, Math.max(1, Number(new URL(request.url).searchParams.get('days')) || 90));
  const since = /^\d{4}-\d{2}-\d{2}$/.test(process.env.BYSTRZAKOWO_SINCE ?? '') ? process.env.BYSTRZAKOWO_SINCE! : '2000-01-01';
  const db = sql();
  const ev = `ev AS (
    SELECT *, (ts AT TIME ZONE '${TZ}')::date AS day FROM bystrzakowo_events
    WHERE ts > now() - make_interval(days => $1::int) AND ts >= $2::date AND NOT dev AND coalesce(platform, '') <> 'web'
  )`;
  const q = (body: string) => db.query(`WITH ${ev} ${body}`, [days, since]);

  const [activities, funnel, daily, devices, visits] = await Promise.all([
    // Zabawy: wejścia z mapy, rundy (wejścia + „jeszcze raz”), ukończone rundy, czas, pomyłki na zadanie, stuknięcia w uśpione.
    q(`SELECT a,
         count(*) FILTER (WHERE name = 'open') AS opens,
         count(*) FILTER (WHERE name = 'round') AS rounds,
         count(*) FILTER (WHERE name = 'round' AND (data->>'done')::boolean) AS done,
         round(avg((data->>'sec')::numeric) FILTER (WHERE name = 'round'), 0) AS avg_sec,
         round(sum((data->>'miss')::numeric) FILTER (WHERE name = 'round') / nullif(sum((data->>'tasks')::numeric) FILTER (WHERE name = 'round'), 0), 2) AS miss_per_task,
         round(avg((data->>'lvl')::numeric) FILTER (WHERE name = 'round'), 1) AS avg_level,
         count(*) FILTER (WHERE name = 'asleep') AS asleep_taps
       FROM (SELECT *, data->>'a' AS a FROM ev WHERE name IN ('open', 'round', 'asleep')) x
       GROUP BY a ORDER BY rounds DESC`),
    q(`SELECT data->>'step' AS step, count(*) AS n FROM ev WHERE name = 'funnel' GROUP BY 1 ORDER BY n DESC`),
    q(`SELECT day, count(*) FILTER (WHERE name = 'launch') AS launches,
         count(*) FILTER (WHERE name = 'launch' AND (data->>'day')::int = 0) AS first_day_launches,
         count(*) FILTER (WHERE name = 'round') AS rounds
       FROM ev GROUP BY day ORDER BY day DESC LIMIT 60`),
    q(`SELECT platform, device, lang, count(*) AS launches FROM ev WHERE name = 'launch' GROUP BY 1, 2, 3 ORDER BY launches DESC`),
    // Wizyty (aplikacja na ekranie do zejścia w tło): długość i liczba rund, według dnia od pierwszego uruchomienia.
    q(`SELECT least((data->>'day')::int, 30) AS day_since_first, count(*) AS visits,
         round(avg((data->>'sec')::numeric) / 60, 1) AS avg_min, round(avg((data->>'rounds')::numeric), 1) AS avg_rounds
       FROM ev WHERE name = 'visit' GROUP BY 1 ORDER BY 1`),
  ]);
  return json({ days, since, activities, funnel, daily, devices, visits }, 200, { 'cache-control': 's-maxage=900' });
}
