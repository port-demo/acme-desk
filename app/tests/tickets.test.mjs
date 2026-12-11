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

const mk = (id, priority) => ({ id, title: id, status: 'open', priority, customer: 'Acme', createdAt: '2026-12-01T00:00:00Z' });

test('byPriority orders all four levels urgent > high > medium > low', () => {
  const list = [mk('a', 'low'), mk('b', 'medium'), mk('c', 'urgent'), mk('d', 'high')];
  assert.deepEqual(ids(byPriority(list)), ['c', 'd', 'b', 'a']);
});

test('byPriority result does not depend on input order', () => {
  const list = [mk('a', 'urgent'), mk('b', 'high'), mk('c', 'medium'), mk('d', 'low')];
  const expected = ['a', 'b', 'c', 'd'];
  assert.deepEqual(ids(byPriority(list)), expected);
  assert.deepEqual(ids(byPriority([...list].reverse())), expected);
  assert.deepEqual(ids(byPriority([list[2], list[0], list[3], list[1]])), expected);
});

test('byPriority keeps original order for tickets with the same priority', () => {
  const list = [mk('a', 'high'), mk('b', 'low'), mk('c', 'high'), mk('d', 'low')];
  assert.deepEqual(ids(byPriority(list)), ['a', 'c', 'b', 'd']);
});

test('byPriority sorts unknown or missing priorities last, never producing NaN ordering', () => {
  const list = [mk('a', 'weird'), mk('b', 'low'), mk('c', undefined), mk('d', 'urgent')];
  assert.deepEqual(ids(byPriority(list)), ['d', 'b', 'a', 'c']);
});

test('byPriority handles empty and single-item lists', () => {
  assert.deepEqual(byPriority([]), []);
  assert.deepEqual(ids(byPriority([mk('a', 'low')])), ['a']);
});

test('byPriority returns a new array', () => assert.notEqual(byPriority(tickets), tickets));

test('byPriority puts the first row of the inbox at the highest priority', () => {
  const sorted = byPriority(tickets);
  assert.equal(sorted[0].priority, 'high');
  assert.equal(sorted.at(-1).priority, 'low');
});

test('byPriority never lists a lower priority above a higher one', () => {
  const rank = { urgent: 4, high: 3, medium: 2, low: 1 };
  const sorted = byPriority([...tickets, mk('u', 'urgent'), mk('m', 'medium')]);
  for (let i = 1; i < sorted.length; i++) {
    assert.ok(rank[sorted[i - 1].priority] >= rank[sorted[i].priority], `${sorted[i - 1].id} before ${sorted[i].id}`);
  }
});

test('byPriority on a search subset keeps highest priority first', () => {
  assert.deepEqual(ids(byPriority(search(tickets, 'Dashboard'))), ['T-104']);
  const extra = [...tickets, mk('T-900', 'urgent')].map((t) => (t.id === 'T-900' ? { ...t, title: 'Typo urgent outage' } : t));
  assert.deepEqual(ids(byPriority(search(extra, 'Typo'))), ['T-900', 'T-105']);
});

test('byPriority on an empty search result returns an empty list', () =>
  assert.deepEqual(byPriority(search(tickets, 'zzz-no-match')), []));
