import { randomUUID } from 'node:crypto';
import template from 'lodash/template.js';

// Seed data and helpers for Acme Desk. Kept tiny on purpose: this is a Port software factory demo app.
const seedTickets = [
  { id: 'T-101', title: 'Cannot reset password', status: 'open', priority: 'high', customer: 'Globex', assignee: null, createdAt: '2026-11-03T09:12:00Z' },
  { id: 'T-102', title: 'Invoice PDF is blank', status: 'open', priority: 'medium', customer: 'Initech', assignee: null, createdAt: '2026-11-14T16:40:00Z' },
  { id: 'T-103', title: 'Add SSO for Okta', status: 'closed', priority: 'low', customer: 'Umbrella', assignee: null, createdAt: '2026-10-28T11:05:00Z' },
  { id: 'T-104', title: 'Dashboard loads slowly', status: 'open', priority: 'high', customer: 'Hooli', assignee: null, createdAt: '2026-12-01T08:30:00Z' },
  { id: 'T-105', title: 'Typo on pricing page', status: 'closed', priority: 'low', customer: 'Stark', assignee: null, createdAt: '2026-12-05T13:22:00Z' },
];

// Shared on globalThis so API routes and pages see the same list even when bundled separately.
export const tickets = (globalThis.__acmeDeskTickets ??= seedTickets);

const RANK = { urgent: 4, high: 3, medium: 2, low: 1 };

export const openCount = (list) => list.filter((t) => t.status === 'open').length;

export const inboxHeading = (list) => `Inbox (${openCount(list)} open)`;

// Case-insensitive title search.
export const search = (list, q) => {
  const needle = q.toLowerCase();
  return list.filter((t) => t.title.toLowerCase().includes(needle));
};

// BUG (planted, issue #3): sorts low priority first; the inbox should show high first.
export const byPriority = (list) => [...list].sort((a, b) => RANK[a.priority] - RANK[b.priority]);

// BUG (planted, issue #4): month is zero-based, so dates show one month early.
export const formatDate = (iso) => {
  const d = new Date(iso);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth()).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};

export const findTicket = (id) => tickets.find((t) => t.id === id);

export class ValidationError extends Error {
  constructor(errors) {
    super(errors.join('; '));
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

const PRIORITIES = ['urgent', 'high', 'medium', 'low'];
const cleanAssignee = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

const makeEvent = (type, ticket, extra = {}) => ({
  id: randomUUID(),
  type,
  occurredAt: new Date().toISOString(),
  ticket: {
    id: ticket.id,
    title: ticket.title,
    customer: ticket.customer,
    priority: ticket.priority,
    assignee: ticket.assignee,
    version: ticket.version,
  },
  ...extra,
});

// Pure data: creates the ticket and returns the event for the caller to emit. No I/O.
export const createTicket = (input, list = tickets) => {
  const errors = [];
  const title = typeof input?.title === 'string' ? input.title.trim() : '';
  const customer = typeof input?.customer === 'string' ? input.customer.trim() : '';
  const priority = typeof input?.priority === 'string' ? input.priority.trim().toLowerCase() : '';
  if (title.length < 1 || title.length > 200) errors.push('title must be 1-200 characters');
  if (customer.length < 1 || customer.length > 100) errors.push('customer must be 1-100 characters');
  if (!PRIORITIES.includes(priority)) errors.push('priority must be one of ' + PRIORITIES.join(', '));
  const assignee = cleanAssignee(input?.assignee);
  if (assignee && assignee.length > 100) errors.push('assignee must be at most 100 characters');
  if (errors.length) throw new ValidationError(errors);

  const next = list.reduce((max, t) => Math.max(max, Number(String(t.id).replace(/^T-/, '')) || 0), 0) + 1;
  const ticket = {
    id: `T-${next}`,
    title,
    status: 'open',
    priority,
    customer,
    assignee,
    createdAt: new Date().toISOString(),
    version: 1,
  };
  list.push(ticket);
  return { ticket, event: makeEvent('ticket.created', ticket) };
};

// Unknown id -> undefined. Same assignee -> no change and event: null.
export const reassignTicket = (id, assignee, list = tickets) => {
  const ticket = list.find((t) => t.id === id);
  if (!ticket) return undefined;
  const next = cleanAssignee(assignee);
  const previous = cleanAssignee(ticket.assignee);
  if (next === previous) return { ticket, event: null };
  ticket.assignee = next;
  ticket.version = (ticket.version ?? 1) + 1;
  return { ticket, event: makeEvent('ticket.reassigned', ticket, { previousAssignee: previous }) };
};

// Planted CVE (CVE-2021-23337): lodash 4.17.20 `template` is vulnerable to command injection. Fix = bump lodash to >= 4.17.21.
export const greeting = (name) => template('Hello <%= name %>, welcome to Acme Desk')({ name });
