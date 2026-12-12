// Passing tests for behavior that works today. The bug line's reproduce stage adds a failing test per bug.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tickets, findTicket, byPriority, search } from '../src/lib/tickets.mjs';

test('seed has five tickets', () => assert.equal(tickets.length, 5));
test('findTicket returns a ticket by id', () => assert.equal(findTicket('T-102').customer, 'Initech'));
test('findTicket returns undefined for an unknown id', () => assert.equal(findTicket('T-999'), undefined));

const ids = (list) => list.map((t) => t.id);

test('byPriority lists highest priority first', () =>
  assert.deepEqual(ids(byPriority(tickets)), ['T-101', 'T-104', 'T-102', 'T-103', 'T-105']));

test('byPriority puts urgent tickets before high', () => {
  const list = [...tickets, { id: 'T-106', title: 'Outage', status: 'open', priority: 'urgent', customer: 'Acme', createdAt: '2026-12-06T10:00:00Z' }];
  assert.deepEqual(ids(byPriority(list)), ['T-106', 'T-101', 'T-104', 'T-102', 'T-103', 'T-105']);
});

test('byPriority sorts search results by priority too', () => {
  const list = [
    { id: 'A', title: 'Invoice low', priority: 'low' },
    { id: 'B', title: 'Invoice high', priority: 'high' },
    { id: 'C', title: 'Invoice medium', priority: 'medium' },
  ];
  assert.deepEqual(ids(byPriority(search(list, 'Invoice'))), ['B', 'C', 'A']);
});

test('byPriority does not mutate its input', () => {
  const before = ids(tickets);
  byPriority(tickets);
  assert.deepEqual(ids(tickets), before);
});
