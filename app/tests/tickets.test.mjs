// Passing tests for behavior that works today. The bug line's reproduce stage adds a failing test per bug.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tickets, findTicket, openCount, search, byPriority, greeting } from '../src/lib/tickets.mjs';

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
test('byPriority lists highest priority first, keeping seed order for ties', () => {
  assert.deepEqual(byPriority(tickets).map((t) => t.id), ['T-101', 'T-104', 'T-102', 'T-103', 'T-105']);
});
test('byPriority orders urgent -> high -> medium -> low, also for search results', () => {
  const list = [
    { id: 'a', title: 'a low', priority: 'low' },
    { id: 'b', title: 'a medium', priority: 'medium' },
    { id: 'c', title: 'a urgent', priority: 'urgent' },
    { id: 'd', title: 'a high', priority: 'high' },
  ];
  assert.deepEqual(byPriority(list).map((t) => t.priority), ['urgent', 'high', 'medium', 'low']);
  assert.deepEqual(byPriority(search(list, 'A')).map((t) => t.priority), ['urgent', 'high', 'medium', 'low']);
});
