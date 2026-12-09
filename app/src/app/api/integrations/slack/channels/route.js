import { isAdmin } from '../../../../../lib/auth.mjs';
import { getSlackSettings } from '../../../../../integrations/slack/index.mjs';

export async function GET(request) {
  const headers = { 'Cache-Control': 'no-store' };
  if (!isAdmin(request)) return Response.json({ error: 'forbidden' }, { status: 403, headers });
  const result = await getSlackSettings().listChannels();
  if (!result.ok) return Response.json({ error: result.error }, { status: 502, headers });
  return Response.json({ channels: result.channels }, { headers });
}
