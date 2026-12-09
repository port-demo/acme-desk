import { after } from 'next/server';
import { createTicket, ValidationError } from '../../../lib/tickets.mjs';
import { emit } from '../../../lib/events.mjs';
import { ensureIntegrationsRegistered } from '../../../lib/integrations.mjs';

export async function POST(request) {
  let input;
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: 'invalid_json' }, { status: 400 });
  }
  try {
    const { ticket, event } = createTicket(input);
    ensureIntegrationsRegistered();
    // Integrations run after the response is sent, so they can never delay or fail ticket creation.
    after(() => emit(event));
    return Response.json(ticket, { status: 201 });
  } catch (err) {
    if (err instanceof ValidationError) return Response.json({ error: 'validation_failed', details: err.errors }, { status: 400 });
    throw err;
  }
}
