// Unit tests for byPriority (issue #3): highest priority first, urgent -> high -> medium -> low.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tickets, search, byPriority } from '../src/lib/tickets.mjs';

const make = (id, priority) => ({ id, priority });
const ids = (list) => list.map((t) => t.id);

test('byPriority returns an empty list for an empty input', () => assert.deepEqual(byPriority([]), []));

test('byPriority returns a new array, not the input', () => {
  const list = [make('a', 'low')];
  assert.notEqual(byPriority(list), list);
});

test('byPriority puts every urgent ticket before high, medium and low', () => {
  const list = [make('l', 'low'), make('h', 'high'), make('u', 'urgent'), make('m', 'medium')];
  assert.equal(byPriority(list)[0].id, 'u');
});

test('byPriority puts low priority last', () => {
  const list = [make('l', 'low'), make('u', 'urgent'), make('h', 'high')];
  assert.equal(byPriority(list).at(-1).id, 'l');
});

test('byPriority orders each adjacent pair of priorities correctly', () => {
  const pairs = [['urgent', 'high'], ['high', 'medium'], ['medium', 'low'], ['urgent', 'low']];
  for (const [first, second] of pairs) {
    // Feed the pair in the wrong order so the sort has to swap them.
    assert.deepEqual(byPriority([make('b', second), make('a', first)]).map((t) => t.priority), [first, second]);
  }
});

test('byPriority keeps the original order of tickets with the same priority', () => {
  const list = [make('l1', 'low'), make('h1', 'high'), make('l2', 'low'), make('h2', 'high'), make('h3', 'high')];
  assert.deepEqual(ids(byPriority(list)), ['h1', 'h2', 'h3', 'l1', 'l2']);
});

test('byPriority is unchanged for a list that is already sorted', () => {
  const list = [make('u', 'urgent'), make('h', 'high'), make('m', 'medium'), make('l', 'low')];
  assert.deepEqual(ids(byPriority(list)), ['u', 'h', 'm', 'l']);
});

test('byPriority sorts a reverse-sorted list into priority order', () => {
  const list = [make('l', 'low'), make('m', 'medium'), make('h', 'high'), make('u', 'urgent')];
  assert.deepEqual(ids(byPriority(list)), ['u', 'h', 'm', 'l']);
});

test('byPriority shows the high tickets above the low tickets in the seed inbox (T-101/T-104 above T-103/T-105)', () => {
  const order = ids(byPriority(tickets));
  for (const high of ['T-101', 'T-104']) {
    for (const low of ['T-103', 'T-105']) {
      assert.ok(order.indexOf(high) < order.indexOf(low), `${high} should be above ${low}`);
    }
  }
});

test('byPriority keeps a single search result as is', () => {
  assert.deepEqual(ids(byPriority(search(tickets, 'invoice'))), ['T-102']);
});

test('byPriority orders multi-match search results by priority', () => {
  // "o" matches several tickets with mixed priorities.
  const results = search(tickets, 'o');
  assert.ok(results.length > 1);
  const sorted = byPriority(results);
  const ranks = { urgent: 4, high: 3, medium: 2, low: 1 };
  for (let i = 1; i < sorted.length; i++) {
    assert.ok(ranks[sorted[i - 1].priority] >= ranks[sorted[i].priority]);
  }
});

test('byPriority does not change the order of the shared ticket list', () => {
  const before = ids(tickets);
  byPriority(tickets);
  assert.deepEqual(ids(tickets), before);
});
