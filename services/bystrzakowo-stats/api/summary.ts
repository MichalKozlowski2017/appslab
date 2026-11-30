import { CORS, json, sql } from '../lib/db.js';
import { LABELS } from '../lib/labels.js';

/**
 * GET /api/summary[?days=90]: aggregate numbers for the public page mkdev.com.pl/apps/bystrzakowo/stats.
 * There are no identifiers (we don't collect them), so there are no "players": new installs are first launches.
 * Left out: the browser version, the owner's test builds (dev = true) and events before SINCE (YYYY-MM-DD,
 * e.g. launch day: tests before it don't count). Days in Polish time.
 * A "quick exit" is a round left within 5 s without solving anything (e.g. "next" on the reward screen):
 * it is counted separately and does not lower the completion rate.
 */
const TZ = 'Europe/Warsaw';
const QUICK = `(name = 'round' AND coalesce((data->>'tasks')::int, 0) = 0 AND coalesce((data->>'sec')::int, 0) < 5)`;
const REAL = `(name = 'round' AND NOT ${QUICK})`;

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(request: Request): Promise<Response> {
  const days = Math.min(365, Math.max(1, Number(new URL(request.url).searchParams.get('days')) || 90));
  const since = /^\d{4}-\d{2}-\d{2}$/.test(process.env.SINCE ?? '') ? process.env.SINCE! : '2000-01-01';
  const db = sql();
  const ev = `ev AS (
    SELECT *, (ts AT TIME ZONE '${TZ}')::date AS day FROM events
    WHERE ts > now() - make_interval(days => $1::int) AND ts >= $2::date AND NOT dev AND coalesce(platform, '') <> 'web'
  )`;
  const q = (body: string) => db.query(`WITH ${ev} ${body}`, [days, since]);

  const [totals, activities, funnel, daily, visits, access, builds, platforms, langs] = await Promise.all([
    q(`SELECT count(*) FILTER (WHERE name = 'launch') AS launches,
         count(*) FILTER (WHERE name = 'launch' AND (data->>'first')::boolean) AS installs,
         count(*) FILTER (WHERE ${REAL}) AS rounds,
         count(*) FILTER (WHERE ${REAL} AND (data->>'done')::boolean) AS done,
         count(*) FILTER (WHERE ${QUICK}) AS quick,
         count(*) FILTER (WHERE name = 'visit') AS visits,
         round(sum((data->>'sec')::numeric) FILTER (WHERE name = 'visit') / 3600, 1) AS hours,
         round(avg((data->>'sec')::numeric) FILTER (WHERE name = 'visit') / 60, 1) AS visit_min,
         round(avg((data->>'rounds')::numeric) FILTER (WHERE name = 'visit'), 1) AS visit_rounds,
         count(*) FILTER (WHERE name = 'error') AS errors
       FROM ev`),
    q(`SELECT data->>'a' AS a,
         count(*) FILTER (WHERE name = 'open') AS opens,
         count(*) FILTER (WHERE ${REAL}) AS rounds,
         count(*) FILTER (WHERE ${REAL} AND (data->>'done')::boolean) AS done,
         count(*) FILTER (WHERE ${QUICK}) AS quick,
         round(avg((data->>'sec')::numeric) FILTER (WHERE ${REAL}), 0) AS avg_sec,
         round(sum((data->>'miss')::numeric) FILTER (WHERE ${REAL}) / nullif(sum((data->>'tasks')::numeric) FILTER (WHERE ${REAL}), 0), 2) AS miss_per_task,
         round(avg((data->>'lvl')::numeric) FILTER (WHERE ${REAL}), 1) AS avg_level,
         max((data->>'lvl')::int) FILTER (WHERE ${REAL}) AS max_level,
         count(*) FILTER (WHERE name = 'asleep') AS asleep
       FROM ev WHERE name IN ('open', 'round', 'asleep') AND data ? 'a' GROUP BY 1`),
    q(`SELECT CASE WHEN data ? 'result' THEN (data->>'step') || ':' || (data->>'result') ELSE data->>'step' END AS step, count(*) AS n
       FROM ev WHERE name = 'funnel' GROUP BY 1`),
    q(`SELECT day::text, count(*) FILTER (WHERE name = 'launch' AND (data->>'first')::boolean) AS new,
         count(*) FILTER (WHERE name = 'launch') AS launches, count(*) FILTER (WHERE ${REAL}) AS rounds
       FROM ev WHERE day > (now() AT TIME ZONE '${TZ}')::date - 30 GROUP BY day ORDER BY day`),
    // Visits (app on screen until it goes to the background) by day since the first launch.
    q(`SELECT least((data->>'day')::int, 30) AS day, count(*) AS visits,
         round(avg((data->>'sec')::numeric) / 60, 1) AS avg_min, round(avg((data->>'rounds')::numeric), 1) AS avg_rounds
       FROM ev WHERE name = 'visit' GROUP BY 1 ORDER BY 1`),
    // Rounds by access: free games only, trial, full version.
    q(`SELECT CASE WHEN (data->>'full')::boolean THEN 'full' WHEN data->>'trial' = 'active' THEN 'trial' ELSE 'free' END AS access, count(*) AS rounds
       FROM ev WHERE ${REAL} GROUP BY 1`),
    q(`SELECT build, count(*) FILTER (WHERE name = 'launch') AS launches, count(*) FILTER (WHERE ${REAL}) AS rounds,
         count(*) FILTER (WHERE name = 'error') AS errors
       FROM ev GROUP BY 1 ORDER BY 1 DESC NULLS LAST LIMIT 12`),
    q(`SELECT platform, device, count(*) AS launches FROM ev WHERE name = 'launch' GROUP BY 1, 2 ORDER BY 3 DESC`),
    q(`SELECT lang, count(*) AS launches FROM ev WHERE name = 'launch' GROUP BY 1 ORDER BY 2 DESC`),
  ]);
  return json(
    {
      kind: 'bystrzakowo',
      generatedAt: new Date().toISOString(),
      windowDays: days,
      since: since === '2000-01-01' ? null : since,
      labels: LABELS,
      totals: totals[0],
      activities,
      funnel: Object.fromEntries(funnel.map((r) => [r.step, Number(r.n)])),
      daily,
      visits,
      access,
      builds,
      platforms,
      langs,
    },
    200,
    { 'cache-control': 's-maxage=900' },
  );
}
