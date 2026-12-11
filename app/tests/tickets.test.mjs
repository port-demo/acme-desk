// Passing tests for behavior that works today. The bug line's reproduce stage adds a failing test per bug.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tickets, findTicket, byPriority, search } from '../src/lib/tickets.mjs';

test('seed has five tickets', () => assert.equal(tickets.length, 5));
test('findTicket returns a ticket by id', () => assert.equal(findTicket('T-102').customer, 'Initech'));
test('findTicket returns undefined for an unknown id', () => assert.equal(findTicket('T-999'), undefined));

const ids = (list) => list.map((t) => t.id);

test('byPriority lists high before medium before low', () =>
  assert.deepEqual(ids(byPriority(tickets)), ['T-101', 'T-104', 'T-102', 'T-103', 'T-105']));

test('byPriority lists urgent before high', () => {
  const urgent = { id: 'T-900', title: 'Outage', status: 'open', priority: 'urgent', customer: 'Acme', createdAt: '2026-12-06T00:00:00Z' };
  assert.deepEqual(ids(byPriority([...tickets, urgent])).slice(0, 3), ['T-900', 'T-101', 'T-104']);
});

test('byPriority orders search results too', () =>
  assert.deepEqual(ids(byPriority(search(tickets, 'o'))), ['T-101', 'T-104', 'T-102', 'T-103', 'T-105']));

test('byPriority does not mutate its input', () => {
  const before = ids(tickets);
  byPriority(tickets);
  assert.deepEqual(ids(tickets), before);
});
