import { after } from 'next/server';
import { reassignTicket } from '../../../../lib/tickets.mjs';
import { emit } from '../../../../lib/events.mjs';
import { ensureIntegrationsRegistered } from '../../../../lib/integrations.mjs';

export async function PATCH(request, { params }) {
  const { id } = await params;
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'invalid_json' }, { status: 400 });
  }
  if (!body || !('assignee' in body) || (body.assignee !== null && typeof body.assignee !== 'string')) {
    return Response.json({ error: 'assignee must be a string or null' }, { status: 400 });
  }
  const result = reassignTicket(id, body.assignee);
  if (!result) return Response.json({ error: 'not_found' }, { status: 404 });
  if (result.event) {
    ensureIntegrationsRegistered();
    after(() => emit(result.event));
  }
  return Response.json(result.ticket);
}
