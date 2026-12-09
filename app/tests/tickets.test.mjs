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
test('byPriority lists the seed tickets high first, keeping seed order for ties', () => {
  assert.deepEqual(byPriority(tickets).map((t) => t.id), ['T-101', 'T-104', 'T-102', 'T-103', 'T-105']);
});
test('byPriority orders urgent -> high -> medium -> low and keeps ties stable', () => {
  const list = [
    { id: 'a', priority: 'low' },
    { id: 'b', priority: 'medium' },
    { id: 'c', priority: 'urgent' },
    { id: 'd', priority: 'high' },
    { id: 'e', priority: 'urgent' },
    { id: 'f', priority: 'low' },
  ];
  assert.deepEqual(byPriority(list).map((t) => t.id), ['c', 'e', 'd', 'b', 'a', 'f']);
});
test('byPriority orders search results by priority', () => {
  const found = search(tickets, 'o'); // matches all five seed titles
  assert.deepEqual(byPriority(found).map((t) => t.id), ['T-101', 'T-104', 'T-102', 'T-103', 'T-105']);
});
test('byPriority does not mutate its input', () => {
  const list = [{ id: 'a', priority: 'low' }, { id: 'b', priority: 'high' }];
  byPriority(list);
  assert.deepEqual(list.map((t) => t.id), ['a', 'b']);
});
test('greeting renders the name as data, not as template code', () => {
  assert.equal(greeting('Ada'), 'Hello Ada, welcome to Acme Desk');
  assert.equal(greeting('<%= 1 + 1 %>'), 'Hello <%= 1 + 1 %>, welcome to Acme Desk');
});
test('installed lodash is the patched 4.17.21', async () => {
  const { createRequire } = await import('node:module');
  assert.equal(createRequire(import.meta.url)('lodash/package.json').version, '4.17.21');
});
