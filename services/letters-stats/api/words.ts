import { timingSafeEqual } from 'node:crypto';
import { CORS, json, sql } from '../lib/db.js';

/**
 * POST /api/words: words a player typed that Na Literę did not know, so the owner can review them and add the
 * good ones to the dictionaries. { build, platform, dev, words: [{ c: category, l: letter, w: word }] }.
 * Anonymous: no install, session or device id, no IP stored. Only the word, its column and the letter.
 *
 * GET /api/words (header x-review-token = REVIEW_TOKEN): words not reviewed yet, grouped with counts.
 * POST /api/words?review (same header): { verdicts: [{ c, w, v: 'accept' | 'reject' }] }.
 */
const CATEGORIES = new Set(['country', 'city', 'name', 'animal', 'plant', 'fruitveg', 'carbrand', 'job', 'sport', 'dish']);
const PLATFORMS = new Set(['ios', 'android', 'web']);
const MAX_BODY = 32 * 1024;
const MAX_WORDS = 50;
/** Reports from all players together in 10 minutes before new ones are refused (far above real traffic). */
const MAX_PER_10_MIN = 3000;

const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.length > 0 ? v.slice(0, max) : null);
const reviewer = (request: Request): boolean => {
  const token = process.env.REVIEW_TOKEN;
  const given = request.headers.get('x-review-token') ?? '';
  return !!token && given.length === token.length && timingSafeEqual(Buffer.from(given), Buffer.from(token));
};

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(request: Request): Promise<Response> {
  if (!reviewer(request)) return json({ error: 'forbidden' }, 403);
  const rows = await sql().query(
    `SELECT u.category, lower(u.word) AS word, min(u.word) AS spelling, u.letter, count(*)::int AS n,
            count(*) FILTER (WHERE NOT u.dev)::int AS players, max(u.ts) AS last
     FROM unknown_words u
     LEFT JOIN word_reviews r ON r.category = u.category AND r.word = lower(u.word)
     WHERE r.word IS NULL
     GROUP BY u.category, lower(u.word), u.letter
     ORDER BY n DESC, u.category, word
     LIMIT 2000`,
  );
  return json({ words: rows });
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
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'bad body' }, 400);
  if (new URL(request.url).searchParams.has('review')) return review(request, body);

  const build = str(body.build, 32);
  const platform = PLATFORMS.has(String(body.platform)) ? String(body.platform) : null;
  const dev = body.dev === true;
  if (!Array.isArray(body.words)) return json({ error: 'no words' }, 400);
  const rows = (body.words as unknown[]).slice(0, MAX_WORDS).flatMap((x) => {
    if (!x || typeof x !== 'object') return [];
    const e = x as { c?: unknown; l?: unknown; w?: unknown };
    const category = String(e.c);
    // The round letter: one or two upper-case letters, and the word must start with it.
    const letter = typeof e.l === 'string' && /^\p{Lu}{1,2}$/u.test(e.l) ? e.l : null;
    // Letters, spaces, hyphens and apostrophes only, 2-40 characters: anything else is not a word worth reviewing.
    const word = typeof e.w === 'string' ? e.w.trim().slice(0, 40) : '';
    if (!CATEGORIES.has(category) || !letter || !word.startsWith(letter) || !/^[\p{L}][\p{L} '\u2019-]{1,39}$/u.test(word)) return [];
    return [{ category, letter, word }];
  });
  if (rows.length === 0) return json({ ok: true, stored: 0 });
  // Flood guard: a burst of reports (a script, not players) is refused, so it cannot fill the database or push
  // real words off the review list. Players resend later, the game keeps its queue.
  const [recent] = await sql().query(`SELECT count(*)::int AS n FROM unknown_words WHERE ts > now() - interval '10 minutes'`);
  if ((recent?.n ?? 0) > MAX_PER_10_MIN) return json({ error: 'busy' }, 429);
  await sql().query(
    `INSERT INTO unknown_words (category, letter, word, build, platform, dev)
     SELECT c, l, w, $4, $5, $6 FROM unnest($1::text[], $2::text[], $3::text[]) AS r(c, l, w)`,
    [rows.map((r) => r.category), rows.map((r) => r.letter), rows.map((r) => r.word), build, platform, dev],
  );
  return json({ ok: true, stored: rows.length });
}

async function review(request: Request, body: Record<string, unknown>): Promise<Response> {
  if (!reviewer(request)) return json({ error: 'forbidden' }, 403);
  if (!Array.isArray(body.verdicts)) return json({ error: 'no verdicts' }, 400);
  const rows = (body.verdicts as ({ c?: unknown; w?: unknown; v?: unknown } | null)[]).flatMap((v) =>
    v && typeof v === 'object' && CATEGORIES.has(String(v.c)) && typeof v.w === 'string' && (v.v === 'accept' || v.v === 'reject')
      ? [{ c: String(v.c), w: v.w.toLowerCase(), v: v.v }]
      : [],
  );
  if (rows.length === 0) return json({ ok: true, stored: 0 });
  await sql().query(
    `INSERT INTO word_reviews (category, word, verdict)
     SELECT c, w, v FROM unnest($1::text[], $2::text[], $3::text[]) AS r(c, w, v)
     ON CONFLICT (category, word) DO UPDATE SET verdict = EXCLUDED.verdict, ts = now()`,
    [rows.map((r) => r.c), rows.map((r) => r.w), rows.map((r) => r.v)],
  );
  return json({ ok: true, stored: rows.length });
}
