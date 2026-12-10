import template from 'lodash/template.js';

// Seed data and helpers for Acme Desk. Kept tiny on purpose: this is a Port software factory demo app.
export const tickets = [
  { id: 'T-101', title: 'Cannot reset password', status: 'open', priority: 'high', customer: 'Globex', createdAt: '2026-11-03T09:12:00Z' },
  { id: 'T-102', title: 'Invoice PDF is blank', status: 'open', priority: 'medium', customer: 'Initech', createdAt: '2026-11-14T16:40:00Z' },
  { id: 'T-103', title: 'Add SSO for Okta', status: 'closed', priority: 'low', customer: 'Umbrella', createdAt: '2026-10-28T11:05:00Z' },
  { id: 'T-104', title: 'Dashboard loads slowly', status: 'open', priority: 'high', customer: 'Hooli', createdAt: '2026-12-01T08:30:00Z' },
  { id: 'T-105', title: 'Typo on pricing page', status: 'closed', priority: 'low', customer: 'Stark', createdAt: '2026-12-05T13:22:00Z' },
];

const RANK = { urgent: 4, high: 3, medium: 2, low: 1 };

// BUG (planted, issue #1): counts every ticket, not only open ones.
export const openCount = (list) => list.filter((t) => t.status !== undefined).length;

// BUG (planted, issue #2): search is case-sensitive, so "invoice" finds nothing.
export const search = (list, q) => list.filter((t) => t.title.includes(q));

// Highest priority first (urgent, high, medium, low); unknown priorities sink to the bottom.
export const byPriority = (list) => [...list].sort((a, b) => (RANK[b.priority] ?? 0) - (RANK[a.priority] ?? 0));

// BUG (planted, issue #4): month is zero-based, so dates show one month early.
export const formatDate = (iso) => {
  const d = new Date(iso);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth()).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};

export const findTicket = (id) => tickets.find((t) => t.id === id);

// Planted CVE (CVE-2021-23337): lodash 4.17.20 `template` is vulnerable to command injection. Fix = bump lodash to >= 4.17.21.
export const greeting = (name) => template('Hello <%= name %>, welcome to Acme Desk')({ name });
