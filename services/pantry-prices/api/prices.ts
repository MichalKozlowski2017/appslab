import { buildPack } from '../lib/build.js';

/**
 * GET /api/prices: the current price pack for Pantry. Built on request from GUS and Eurostat and kept in the
 * CDN for a day (sources change once a month), so the upstream APIs see about one call a day.
 * On an upstream failure the CDN keeps serving the last good pack for up to a week.
 */
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS' };

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(): Promise<Response> {
  try {
    const pack = await buildPack();
    return new Response(JSON.stringify(pack), {
      headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'public, max-age=3600', 'cdn-cache-control': 'public, s-maxage=86400, stale-while-revalidate=604800, stale-if-error=604800' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 502, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
}
