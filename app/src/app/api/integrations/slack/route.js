import { isAdmin } from '../../../../lib/auth.mjs';
import { ensureIntegrationsRegistered } from '../../../../lib/integrations.mjs';
import { getSlackSettings } from '../../../../integrations/slack/index.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const forbidden = () => reply({ error: 'forbidden' }, 403);

export async function GET(request) {
  if (!isAdmin(request)) return forbidden();
  return reply(await getSlackSettings().getStatus());
}

export async function PUT(request) {
  if (!isAdmin(request)) return forbidden();
  let body;
  try {
    body = await request.json();
  } catch {
    return reply({ error: 'invalid_json' }, 400);
  }
  ensureIntegrationsRegistered();
  const settings = getSlackSettings();
  const result = await settings.connect(body?.channelId);
  if (!result.ok) return reply({ error: result.error }, 400);
  return reply(await settings.getStatus());
}

export async function DELETE(request) {
  if (!isAdmin(request)) return forbidden();
  const settings = getSlackSettings();
  await settings.disconnect();
  return reply(await settings.getStatus());
}
