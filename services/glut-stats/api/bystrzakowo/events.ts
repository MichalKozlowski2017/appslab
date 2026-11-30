import { CORS } from '../../lib/db.js';

/**
 * Temporary forwarder: Bystrzakowo statistics moved to their own service (services/bystrzakowo-stats,
 * https://bystrzakowo-stats.vercel.app). Test builds already installed (Android 7, iOS 5) still send here.
 * Remove this file once no installed build uses this address.
 */
const TARGET = 'https://bystrzakowo-stats.vercel.app/api/events';

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

export async function POST(request: Request): Promise<Response> {
  const res = await fetch(TARGET, { method: 'POST', headers: { 'content-type': 'application/json' }, body: await request.text() });
  return new Response(await res.text(), { status: res.status, headers: { 'content-type': 'application/json', ...CORS } });
}
