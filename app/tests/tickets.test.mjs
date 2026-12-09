// Passing tests for behavior that works today. The bug line's reproduce stage adds a failing test per bug.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tickets, findTicket, openCount, search, greeting, byPriority } from '../src/lib/tickets.mjs';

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
test('byPriority lists the seed tickets highest priority first', () => {
  assert.deepEqual(byPriority(tickets).map((t) => t.id), ['T-101', 'T-104', 'T-102', 'T-103', 'T-105']);
});
test('byPriority orders urgent > high > medium > low', () => {
  const list = ['low', 'medium', 'urgent', 'high'].map((priority) => ({ id: priority, priority }));
  assert.deepEqual(byPriority(list).map((t) => t.priority), ['urgent', 'high', 'medium', 'low']);
});
test('byPriority does not mutate its input', () => {
  const before = tickets.map((t) => t.id);
  byPriority(tickets);
  assert.deepEqual(tickets.map((t) => t.id), before);
});
test('byPriority keeps priority order for search results', () => {
  const ids = byPriority(search(tickets, 'a')).map((t) => t.id);
  assert.deepEqual(ids, ['T-101', 'T-104', 'T-102', 'T-103', 'T-105']);
});
