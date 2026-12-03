import { CORS, json, sql } from '../lib/db.js';

/**
 * GET /api/summary[?days=90]: aggregate numbers for the public page mkdev.com.pl/apps/letters/stats.
 * There are no identifiers (we don't collect them): new installs are first launches, players come from `active` below.
 * Left out: the browser, test builds (dev = true) and events before SINCE (YYYY-MM-DD, e.g. launch day).
 * Days in Polish time. Words are only the ones the game accepted (stamped); nothing typed is ever sent.
 * Round modes: daily (card 1 of the letter of the day), ladder (cards 2 and 3 of the day), school, training,
 * list (the free list), tutorial. "killed": a round settled in the menu after the app was closed mid-round.
 * Players: each phone sends `active` once a day (flags w / mo: also the first of its week / month), so these count
 * active players exactly without an id; `day` in it (days since install) against installs gives the returns.
 * Days are Polish days from the event time; the phone counts its days from local midnight, so a player abroad
 * can land a day off (a cohort that joins no install). Rows that start before the window would be cut, so they go.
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
    SELECT *, (ts AT TIME ZONE '${TZ}')::date AS day FROM events
    WHERE ts > now() - make_interval(days => $1::int) AND ts >= $2::date AND NOT dev AND coalesce(platform, '') <> 'web'
  )`;
  const q = (body: string) => db.query(`WITH ${ev} ${body}`, [days, since]);
  // The first full day of the window (the window starts mid-day).
  const from = `((now() - make_interval(days => $1::int)) AT TIME ZONE '${TZ}')::date + 1`;
  // One row per stamped word: [column, name, rarity, typo?]; the category comes from the round's columns.
  const words = `w AS (
    SELECT ev.data->>'m' AS m, ev.data->>'L' AS letter, (x.w->>2)::int AS rarity, x.w->>1 AS word,
      coalesce((x.w->>3)::int, 0) = 1 AS typo, ev.data->'cats'->>((x.w->>0)::int) AS cat
    FROM ev, jsonb_array_elements(CASE WHEN jsonb_typeof(ev.data->'words') = 'array' THEN ev.data->'words' ELSE '[]'::jsonb END) AS x(w)
    WHERE ev.name = 'round'
  )`;
  const qw = (body: string) => db.query(`WITH ${ev}, ${words} ${body}`, [days, since]);

  const [totals, modes, grades, school, letters, topWords, rareWords, typos, tasks, funnel, ads, shares, settings, daily, visits, builds, platforms, active, weeks, months, retention] =
    await Promise.all([
      q(`SELECT count(*) FILTER (WHERE name = 'launch') AS launches,
           count(*) FILTER (WHERE name = 'launch' AND (data->>'first')::boolean) AS installs,
           count(*) FILTER (WHERE name = 'round') AS rounds,
           count(*) FILTER (WHERE name = 'visit') AS visits,
           round(sum((data->>'sec')::numeric) FILTER (WHERE name = 'visit') / 3600, 1) AS hours,
           round(avg((data->>'sec')::numeric) FILTER (WHERE name = 'visit') / 60, 1) AS visit_min,
           round(avg((data->>'rounds')::numeric) FILTER (WHERE name = 'visit'), 1) AS visit_rounds,
           count(*) FILTER (WHERE name = 'share') AS shares,
           count(*) FILTER (WHERE name = 'error') AS errors
         FROM ev`),
      // Per mode. card 2 and 3 of the ladder apart; "quit": ended with the Finish button.
      q(`SELECT CASE WHEN data->>'m' = 'ladder' THEN 'ladder' || coalesce(data->>'card', '') ELSE data->>'m' END AS mode,
           count(*) AS rounds,
           round(avg((data->>'score')::numeric), 0) AS avg_score,
           round(avg(jsonb_array_length(CASE WHEN jsonb_typeof(data->'words') = 'array' THEN data->'words' ELSE '[]'::jsonb END)), 1) AS avg_words,
           round(avg((data->>'sec')::numeric), 0) AS avg_sec,
           count(*) FILTER (WHERE (data->>'quit')::boolean) AS quit,
           count(*) FILTER (WHERE (data->>'killed')::boolean) AS killed,
           count(*) FILTER (WHERE (data->>'resumed')::boolean) AS resumed,
           round(avg((data->>'unk')::numeric), 1) AS unknown_per_round,
           round(avg((data->>'back')::numeric), 1) AS backspaces_per_round
         FROM ev WHERE name = 'round' GROUP BY 1 ORDER BY 2 DESC`),
      // The grade of the day comes with card 3 of the ladder.
      q(`SELECT (data->>'grade')::int AS grade, count(*) AS days FROM ev
         WHERE name = 'round' AND data ? 'grade' AND data->>'m' = 'ladder' GROUP BY 1 ORDER BY 1`),
      // School duels by class (lvl is the class the duel was played in).
      q(`SELECT (data->>'lvl')::int AS level, count(*) AS duels,
           count(*) FILTER (WHERE data->>'out' = 'win') AS wins,
           count(*) FILTER (WHERE data->>'out' = 'tie') AS ties,
           count(*) FILTER (WHERE data->>'out' = 'loss') AS losses,
           count(*) FILTER (WHERE (data->>'promoted')::boolean) AS promoted,
           count(*) FILTER (WHERE (data->>'killed')::boolean) AS killed,
           round(avg((data->>'score')::numeric) FILTER (WHERE NOT coalesce((data->>'killed')::boolean, false)), 0) AS avg_score,
           count(*) FILTER (WHERE (data->>'full')::boolean) AS full
         FROM ev WHERE name = 'round' AND data->>'m' = 'school' GROUP BY 1 ORDER BY 1`),
      // Letters: how many rounds and how well (points per round in the classic four-column modes).
      q(`SELECT data->>'L' AS letter, count(*) AS rounds,
           round(avg((data->>'score')::numeric) FILTER (WHERE data->>'m' IN ('daily', 'training')), 0) AS classic_score,
           round(avg((data->>'empty')::numeric) FILTER (WHERE data->>'m' IN ('daily', 'training')), 2) AS classic_empty
         FROM ev WHERE name = 'round' AND data ? 'L' GROUP BY 1 ORDER BY 2 DESC`),
      qw(`SELECT cat, word, count(*) AS n FROM w WHERE cat IS NOT NULL GROUP BY 1, 2 ORDER BY 3 DESC, 2 LIMIT 60`),
      qw(`SELECT cat, word, count(*) AS n FROM w WHERE cat IS NOT NULL AND rarity >= 4 GROUP BY 1, 2 ORDER BY 3 DESC, 2 LIMIT 20`),
      qw(`SELECT cat, count(*) AS words, count(*) FILTER (WHERE typo) AS typos,
            round(avg(rarity) FILTER (WHERE rarity >= 0), 2) AS avg_rarity
          FROM w WHERE cat IS NOT NULL GROUP BY 1 ORDER BY 2 DESC`),
      q(`SELECT t AS task, count(*) AS met FROM ev, jsonb_array_elements_text(ev.data->'tasks') AS t
         WHERE name = 'round' AND jsonb_typeof(data->'tasks') = 'array' GROUP BY 1 ORDER BY 2 DESC`),
      q(`SELECT data->>'s' ||
             CASE WHEN data ? 'to' THEN ':' || (data->>'to') WHEN data ? 'id' THEN ':' || (data->>'id')
                  WHEN data ? 'r' THEN ':' || (data->>'r') WHEN data ? 'ok' THEN ':' || (data->>'ok') ELSE '' END AS step,
           count(*) AS n
         FROM ev WHERE name = 'funnel' GROUP BY 1`),
      q(`SELECT data->>'k' || CASE WHEN data ? 'ok' THEN ':' || (data->>'ok') ELSE '' END AS kind, count(*) AS n
         FROM ev WHERE name = 'ad' GROUP BY 1`),
      q(`SELECT coalesce(data->>'w', '?') || CASE WHEN data ? 'from' THEN ':' || (data->>'from') ELSE '' END AS what, count(*) AS n
         FROM ev WHERE name IN ('share', 'social') GROUP BY 1`),
      q(`SELECT data->>'k' AS setting, count(*) FILTER (WHERE (data->>'on')::boolean) AS turned_on,
           count(*) FILTER (WHERE NOT (data->>'on')::boolean) AS turned_off
         FROM ev WHERE name = 'setting' GROUP BY 1`),
      q(`SELECT day::text, count(*) FILTER (WHERE name = 'launch' AND (data->>'first')::boolean) AS new,
           count(*) FILTER (WHERE name = 'launch') AS launches, count(*) FILTER (WHERE name = 'round') AS rounds,
           count(*) FILTER (WHERE name = 'active') AS active
         FROM ev WHERE day > (now() AT TIME ZONE '${TZ}')::date - 30 GROUP BY day ORDER BY day`),
      // Visits (app on screen until it goes to the background) by days since the first launch, as ranges ("2-3");
      // build 3 and older sent an exact day, left out (test phones only).
      q(`SELECT data->>'days' AS days, count(*) AS visits,
           round(avg((data->>'sec')::numeric) / 60, 1) AS avg_min, round(avg((data->>'rounds')::numeric), 1) AS avg_rounds
         FROM ev WHERE name = 'visit' AND data ? 'days' GROUP BY 1 ORDER BY substring(data->>'days' from '^[0-9]+')::int NULLS LAST`),
      q(`SELECT build, count(*) FILTER (WHERE name = 'launch') AS launches, count(*) FILTER (WHERE name = 'round') AS rounds,
           count(*) FILTER (WHERE name = 'error') AS errors
         FROM ev GROUP BY 1 ORDER BY 1 DESC NULLS LAST LIMIT 12`),
      q(`SELECT platform, device, count(*) AS launches FROM ev WHERE name = 'launch' GROUP BY 1, 2 ORDER BY 3 DESC`),
      // Active players today, this week and this month (weeks from Monday).
      q(`SELECT count(*) FILTER (WHERE day = (now() AT TIME ZONE '${TZ}')::date) AS today,
           count(*) FILTER (WHERE (data->>'w')::boolean AND date_trunc('week', day) = date_trunc('week', (now() AT TIME ZONE '${TZ}')::date)) AS week,
           count(*) FILTER (WHERE (data->>'mo')::boolean AND date_trunc('month', day) = date_trunc('month', (now() AT TIME ZONE '${TZ}')::date)) AS month
         FROM ev WHERE name = 'active'`),
      q(`SELECT date_trunc('week', day)::date::text AS week, count(*) FILTER (WHERE name = 'active' AND (data->>'w')::boolean) AS active,
           count(*) FILTER (WHERE name = 'launch' AND (data->>'first')::boolean) AS new
         FROM ev WHERE name IN ('active', 'launch') GROUP BY 1 HAVING date_trunc('week', min(day)) >= ${from} ORDER BY 1 DESC LIMIT 12`),
      q(`SELECT to_char(day, 'YYYY-MM') AS month, count(*) FILTER (WHERE name = 'active' AND (data->>'mo')::boolean) AS active,
           count(*) FILTER (WHERE name = 'launch' AND (data->>'first')::boolean) AS new
         FROM ev WHERE name IN ('active', 'launch') GROUP BY 1 HAVING date_trunc('month', min(day)) >= ${from} ORDER BY 1 DESC LIMIT 6`),
      // Returns on day k: players active k days after their install, of those whose day k is over (full days only).
      // Only installs inside the window count (players from before the statistics have no install to join).
      // The body goes on the WITH of `q`, hence the leading comma.
      q(`, inst AS (SELECT day AS d, count(*) AS n FROM ev WHERE name = 'launch' AND (data->>'first')::boolean AND day >= ${from} GROUP BY 1),
         act AS (SELECT day - (data->>'day')::int AS cohort, (data->>'day')::int AS k, count(*) AS n
                 FROM ev WHERE name = 'active' AND (data->>'day')::int IN (1, 3, 7, 14, 30) GROUP BY 1, 2),
         t AS (SELECT (now() AT TIME ZONE '${TZ}')::date AS today)
         SELECT ks.k,
           (SELECT coalesce(sum(n), 0) FROM inst, t WHERE d < today - ks.k) AS cohort,
           (SELECT coalesce(sum(a.n), 0) FROM act a JOIN inst i ON i.d = a.cohort, t WHERE a.k = ks.k AND i.d < today - ks.k) AS returned
         FROM (VALUES (1), (3), (7), (14), (30)) AS ks(k)`),
    ]);
  const counts = (rows: Record<string, unknown>[], key: string) => Object.fromEntries(rows.map((r) => [String(r[key]), Number(r.n)]));
  return json(
    {
      kind: 'letters',
      generatedAt: new Date().toISOString(),
      windowDays: days,
      since: since === '2000-01-01' ? null : since,
      totals: totals[0],
      modes,
      grades,
      school,
      letters,
      topWords,
      rareWords,
      categories: typos,
      tasks,
      funnel: counts(funnel, 'step'),
      ads: counts(ads, 'kind'),
      shares: counts(shares, 'what'),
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
