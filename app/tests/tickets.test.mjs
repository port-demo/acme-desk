// Passing tests for behavior that works today. The bug line's reproduce stage adds a failing test per bug.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tickets, findTicket, openCount, search, greeting, formatDate } from '../src/lib/tickets.mjs';

test('seed has five tickets', () => assert.equal(tickets.length, 5));
test('findTicket returns a ticket by id', () => assert.equal(findTicket('T-102').customer, 'Initech'));
test('findTicket returns undefined for an unknown id', () => assert.equal(findTicket('T-999'), undefined));
test('openCount counts only open tickets', () => assert.equal(openCount(tickets), 3));
test('search is case-insensitive', () => {
  for (const q of ['invoice', 'Invoice', 'INVOICE']) {
    assert.deepEqual(search(tickets, q).map((t) => t.id), ['T-102']);
  }
});
test('search returns nothing when no title matches', () => assert.deepEqual(search(tickets, 'nonexistent'), []));
test('greeting renders the name as data, not as template code', () => {
  assert.equal(greeting('Ada'), 'Hello Ada, welcome to Acme Desk');
  assert.equal(greeting('<%= 1 + 1 %>'), 'Hello <%= 1 + 1 %>, welcome to Acme Desk');
});
test('installed lodash is the patched 4.17.21', async () => {
  const { createRequire } = await import('node:module');
  assert.equal(createRequire(import.meta.url)('lodash/package.json').version, '4.17.21');
});
test('formatDate renders the one-based month (T-104 is 2026-12-01)', () => {
  assert.equal(formatDate(findTicket('T-104').createdAt), '2026-12-01');
});
test('formatDate handles January and year-end boundaries', () => {
  assert.equal(formatDate('2026-01-15T00:00:00Z'), '2026-01-15');
  assert.equal(formatDate('2026-12-31T23:59:59Z'), '2026-12-31');
});
test('formatDate renders every seed ticket on its seed date', () => {
  for (const t of tickets) assert.equal(formatDate(t.createdAt), t.createdAt.slice(0, 10));
});
