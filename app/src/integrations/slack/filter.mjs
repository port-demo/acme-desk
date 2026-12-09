// The only place that decides whether an event should produce a Slack notification.

const TYPES = new Set(['ticket.created', 'ticket.reassigned']);

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

export const isUrgent = (priority) => String(priority ?? '').trim().toLowerCase() === 'urgent';

export const normalizeAssignee = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);

// Returns null when the event is well formed, otherwise a short reason.
export const validateEvent = (event) => {
  if (!event || typeof event !== 'object') return 'not_an_object';
  if (!TYPES.has(event.type)) return 'unknown_type';
  const t = event.ticket;
  if (!t || typeof t !== 'object') return 'missing_ticket';
  if (!isNonEmptyString(t.id) || !isNonEmptyString(t.title) || !isNonEmptyString(t.customer)) return 'bad_ticket_fields';
  if (typeof t.priority !== 'string') return 'bad_priority';
  if (!Number.isInteger(t.version) || t.version < 1) return 'bad_version';
  if (event.type === 'ticket.reassigned' && event.previousAssignee === undefined) return 'missing_previous_assignee';
  return null;
};

export const toNotification = (event) => {
  if (validateEvent(event) !== null) return null;
  const t = event.ticket;
  if (!isUrgent(t.priority)) return null;
  const base = { ticketId: t.id, title: t.title, customer: t.customer };
  if (event.type === 'ticket.created') {
    return { kind: 'created', key: `created:${t.id}`, ...base, assignee: normalizeAssignee(t.assignee) };
  }
  const assignee = normalizeAssignee(t.assignee);
  if (!assignee || assignee === normalizeAssignee(event.previousAssignee)) return null;
  return { kind: 'reassigned', key: `reassigned:${t.id}:v${t.version}`, ...base, assignee };
};
