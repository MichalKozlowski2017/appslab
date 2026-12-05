import { CORS, json, sql } from '../lib/db.js';

/**
 * GET /api/summary[?days=90]: aggregate numbers for the public page mkdev.com.pl/apps/kitten/stats.
 * There are no identifiers (we don't collect them): new installs are first launches, players come from `active` below.
 * Left out: the browser, test builds (dev = true) and events before SINCE (YYYY-MM-DD, e.g. launch day).
 * Days in Polish time, from 4 in the morning like the game's days (`dayKey`), so returns and week marks line up.
 * Players: each phone sends `active` once a day (flags w / mo: also the first of its week / month), so these count
 * active players exactly without an id; `day` in it (days since install) against installs gives the returns.
 * Rows that start before the window would be cut, so they go.
 */
const TZ = 'Europe/Warsaw';

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(request: Request): Promise<Response> {
  const days = Math.min(365, Math.max(1, Number(new URL(request.url).searchParams.get('days')) || 90));
  const since = /^\d{4}-\d{2}-\d{2}$/.test(process.env.SINCE ?? '') ? process.env.SINCE! : '2000-01-01';
  const db = sql();
  const ev = `ev AS (
    SELECT *, ((ts AT TIME ZONE '${TZ}') - interval '4 hours')::date AS day FROM events
    WHERE ts > now() - make_interval(days => $1::int) AND ts >= $2::date AND NOT dev AND coalesce(platform, '') <> 'web'
  )`;
  const q = (body: string) => db.query(`WITH ${ev} ${body}`, [days, since]);
  // The first full day of the window (the window starts mid-day).
  const from = `(((now() - make_interval(days => $1::int)) AT TIME ZONE '${TZ}') - interval '4 hours')::date + 1`;

  const [totals, returns, moods, uses, games, feeds, buys, cures, wishes, funnel, settings, daily, visits, builds, platforms, active, weeks, months, retention] =
    await Promise.all([
      q(`SELECT count(*) FILTER (WHERE name = 'launch') AS launches,
           count(*) FILTER (WHERE name = 'launch' AND (data->>'first')::boolean) AS installs,
           count(*) FILTER (WHERE name = 'funnel' AND data->>'s' = 'named') AS named,
           count(*) FILTER (WHERE name = 'visit') AS visits,
           round(sum((data->>'sec')::numeric) FILTER (WHERE name = 'visit') / 3600, 1) AS hours,
           round(avg((data->>'sec')::numeric) FILTER (WHERE name = 'visit') / 60, 1) AS visit_min,
           count(*) FILTER (WHERE name = 'return') AS returns,
           count(*) FILTER (WHERE name = 'use' AND NOT data ? 'no') AS uses,
           count(*) FILTER (WHERE name = 'round') AS rounds,
           count(*) FILTER (WHERE name = 'feed') AS feeds,
           coalesce(sum((data->>'cost')::numeric) FILTER (WHERE name = 'buy'), 0) AS buttons_spent,
           count(*) FILTER (WHERE name = 'wish') AS wishes,
           count(*) FILTER (WHERE name = 'cure' AND data->>'r' = 'cured') AS cured,
           count(*) FILTER (WHERE name = 'error') AS errors
         FROM ev`),
      // How the kitten is found after time away: the core of a pet game (is it neglected? does it wait too long?).
      q(`SELECT data->>'gone' AS gone, count(*) AS n,
           count(*) FILTER (WHERE data->>'mood' IN ('happy', 'content')) AS fine,
           count(*) FILTER (WHERE (data->>'away')::boolean) AS at_vet,
           count(*) FILTER (WHERE (data->>'ill')::boolean) AS ill,
           round(avg((data->>'news')::numeric), 2) AS messes
         FROM ev WHERE name = 'return' AND data ? 'gone'
         GROUP BY 1 ORDER BY substring(data->>'gone' from '^[0-9]+')::int NULLS LAST`),
      q(`SELECT data->>'mood' AS mood, count(*) AS n FROM ev WHERE name = 'return' GROUP BY 1 ORDER BY 2 DESC`),
      // Tools from the bar, and how often the kitten would not (away at the vet, not in the mood, busy).
      q(`SELECT data->>'id' AS id, count(*) FILTER (WHERE NOT data ? 'no') AS n,
           count(*) FILTER (WHERE data->>'no' = 'away') AS away,
           count(*) FILTER (WHERE data->>'no' = 'mood') AS mood,
           count(*) FILTER (WHERE data->>'no' = 'busy') AS busy
         FROM ev WHERE name = 'use' GROUP BY 1 ORDER BY 2 DESC`),
      q(`SELECT data->>'g' AS game, count(*) AS rounds, round(avg((data->>'score')::numeric), 1) AS avg_score,
           max((data->>'score')::numeric) AS best,
           count(*) FILTER (WHERE (data->>'done')::boolean) AS finished,
           count(*) FILTER (WHERE (data->>'record')::boolean) AS records
         FROM ev WHERE name = 'round' GROUP BY 1 ORDER BY 2 DESC`),
      q(`SELECT data->>'food' AS food, count(*) AS n, count(*) FILTER (WHERE NOT coalesce((data->>'eats')::boolean, true)) AS full
         FROM ev WHERE name = 'feed' GROUP BY 1 ORDER BY 2 DESC`),
      q(`SELECT data->>'id' AS id, data->>'slot' AS slot, count(*) AS n, sum((data->>'cost')::numeric) AS buttons
         FROM ev WHERE name = 'buy' GROUP BY 1, 2 ORDER BY 3 DESC, 1 LIMIT 40`),
      q(`SELECT data->>'id' AS id, data->>'r' AS result, count(*) AS n FROM ev WHERE name = 'cure' GROUP BY 1, 2 ORDER BY 3 DESC`),
      q(`SELECT data->>'id' AS id, count(*) AS n FROM ev WHERE name = 'wish' GROUP BY 1 ORDER BY 2 DESC`),
      q(`SELECT data->>'s' ||
             CASE WHEN data ? 'id' THEN ':' || (data->>'id') ELSE '' END ||
             CASE WHEN data ? 'r' THEN ':' || (data->>'r') WHEN data ? 'ok' THEN ':' || (data->>'ok') ELSE '' END AS step,
           count(*) AS n
         FROM ev WHERE name = 'funnel' GROUP BY 1`),
      q(`SELECT data->>'k' AS setting, count(*) FILTER (WHERE (data->>'on')::boolean) AS turned_on,
           count(*) FILTER (WHERE NOT (data->>'on')::boolean) AS turned_off
         FROM ev WHERE name = 'setting' GROUP BY 1`),
      q(`SELECT day::text, count(*) FILTER (WHERE name = 'launch' AND (data->>'first')::boolean) AS new,
           count(*) FILTER (WHERE name = 'launch') AS launches, count(*) FILTER (WHERE name = 'return') AS returns,
           count(*) FILTER (WHERE name = 'active') AS active
         FROM ev WHERE day > ((now() AT TIME ZONE '${TZ}') - interval '4 hours')::date - 30 GROUP BY day ORDER BY day`),
      // Visits (app on screen until it goes to the background) by days since the first launch, as ranges ("2-3").
      q(`SELECT data->>'days' AS days, count(*) AS visits,
           round(avg((data->>'sec')::numeric) / 60, 1) AS avg_min, round(avg((data->>'rounds')::numeric), 2) AS avg_rounds
         FROM ev WHERE name = 'visit' AND data ? 'days' GROUP BY 1 ORDER BY substring(data->>'days' from '^[0-9]+')::int NULLS LAST`),
      q(`SELECT build, count(*) FILTER (WHERE name = 'launch') AS launches, count(*) FILTER (WHERE name = 'return') AS returns,
           count(*) FILTER (WHERE name = 'error') AS errors
         FROM ev GROUP BY 1 ORDER BY 1 DESC NULLS LAST LIMIT 12`),
      q(`SELECT platform, device, count(*) AS launches FROM ev WHERE name = 'launch' GROUP BY 1, 2 ORDER BY 3 DESC`),
      // Active players today, this week and this month (weeks from Monday).
      q(`SELECT count(*) FILTER (WHERE day = ((now() AT TIME ZONE '${TZ}') - interval '4 hours')::date) AS today,
           count(*) FILTER (WHERE (data->>'w')::boolean AND date_trunc('week', day) = date_trunc('week', ((now() AT TIME ZONE '${TZ}') - interval '4 hours')::date)) AS week,
           count(*) FILTER (WHERE (data->>'mo')::boolean AND date_trunc('month', day) = date_trunc('month', ((now() AT TIME ZONE '${TZ}') - interval '4 hours')::date)) AS month
         FROM ev WHERE name = 'active'`),
      q(`SELECT date_trunc('week', day)::date::text AS week, count(*) FILTER (WHERE name = 'active' AND (data->>'w')::boolean) AS active,
           count(*) FILTER (WHERE name = 'launch' AND (data->>'first')::boolean) AS new
         FROM ev WHERE name IN ('active', 'launch') GROUP BY 1 HAVING date_trunc('week', min(day)) >= ${from} ORDER BY 1 DESC LIMIT 12`),
      q(`SELECT to_char(day, 'YYYY-MM') AS month, count(*) FILTER (WHERE name = 'active' AND (data->>'mo')::boolean) AS active,
           count(*) FILTER (WHERE name = 'launch' AND (data->>'first')::boolean) AS new
         FROM ev WHERE name IN ('active', 'launch') GROUP BY 1 HAVING date_trunc('month', min(day)) >= ${from} ORDER BY 1 DESC LIMIT 6`),
      // Returns on day k: players active k days after their install, of those whose day k is over (full days only).
      q(`, inst AS (SELECT day AS d, count(*) AS n FROM ev WHERE name = 'launch' AND (data->>'first')::boolean AND day >= ${from} GROUP BY 1),
         act AS (SELECT day - (data->>'day')::int AS cohort, (data->>'day')::int AS k, count(*) AS n
                 FROM ev WHERE name = 'active' AND (data->>'day')::int IN (1, 3, 7, 14, 30) GROUP BY 1, 2),
         t AS (SELECT ((now() AT TIME ZONE '${TZ}') - interval '4 hours')::date AS today)
         SELECT ks.k,
           (SELECT coalesce(sum(n), 0) FROM inst, t WHERE d < today - ks.k) AS cohort,
           (SELECT coalesce(sum(a.n), 0) FROM act a JOIN inst i ON i.d = a.cohort, t WHERE a.k = ks.k AND i.d < today - ks.k) AS returned
         FROM (VALUES (1), (3), (7), (14), (30)) AS ks(k)`),
    ]);
  const counts = (rows: Record<string, unknown>[], key: string) => Object.fromEntries(rows.map((r) => [String(r[key]), Number(r.n)]));
  return json(
    {
      kind: 'kitten',
      generatedAt: new Date().toISOString(),
      windowDays: days,
      since: since === '2000-01-01' ? null : since,
      totals: totals[0],
      returns,
      moods: counts(moods, 'mood'),
      uses,
      games,
      feeds,
      buys,
      cures,
      wishes: counts(wishes, 'id'),
      funnel: counts(funnel, 'step'),
      settings,
      daily,
      visits,
      builds,
      platforms,
      active: active[0],
      weeks,
      months,
      retention,
    },
    200,
    { 'cache-control': 's-maxage=900' },
  );
}
