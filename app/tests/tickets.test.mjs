// Passing tests for behavior that works today. The bug line's reproduce stage adds a failing test per bug.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tickets, findTicket, byPriority } from '../src/lib/tickets.mjs';

test('seed has five tickets', () => assert.equal(tickets.length, 5));
test('findTicket returns a ticket by id', () => assert.equal(findTicket('T-102').customer, 'Initech'));
test('findTicket returns undefined for an unknown id', () => assert.equal(findTicket('T-999'), undefined));

test('byPriority lists highest priority first', () =>
  assert.deepEqual(byPriority(tickets).map((t) => t.priority), ['high', 'high', 'medium', 'low', 'low']));
test('byPriority puts urgent before high and keeps ties in input order', () => {
  const list = [...tickets, { id: 'T-106', title: 'Outage', status: 'open', priority: 'urgent', customer: 'Acme', createdAt: '2026-12-06T10:00:00Z' }];
  assert.deepEqual(byPriority(list).map((t) => t.id), ['T-106', 'T-101', 'T-104', 'T-102', 'T-103', 'T-105']);
});
test('byPriority does not mutate its input', () => {
  const ids = tickets.map((t) => t.id);
  byPriority(tickets);
  assert.deepEqual(tickets.map((t) => t.id), ids);
});
