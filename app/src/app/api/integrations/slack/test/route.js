import { isAdmin } from '../../../../../lib/auth.mjs';
import { getSlackDispatcher } from '../../../../../integrations/slack/index.mjs';

export async function POST(request) {
  const headers = { 'Cache-Control': 'no-store' };
  if (!isAdmin(request)) return Response.json({ error: 'forbidden' }, { status: 403, headers });
  const result = await getSlackDispatcher().sendTest();
  return Response.json(result, { status: result.ok ? 200 : 502, headers });
}
