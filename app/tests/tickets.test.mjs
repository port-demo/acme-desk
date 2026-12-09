// Passing tests for behavior that works today. The bug line's reproduce stage adds a failing test per bug.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tickets, findTicket, openCount, search, inboxHeading, createTicket } from '../src/lib/tickets.mjs';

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

test('inboxHeading shows the open count for the seed data', () => assert.equal(inboxHeading(tickets), 'Inbox (3 open)'));
test('inboxHeading matches the open tickets in the displayed list', () => {
  const cases = [['invoice', 'Inbox (1 open)'], ['sso', 'Inbox (0 open)']];
  for (const [q, expected] of cases) {
    const list = search(tickets, q);
    assert.equal(inboxHeading(list), expected);
    assert.equal(openCount(list), list.filter((t) => t.status === 'open').length);
  }
});
test('inboxHeading follows the data', () => {
  const copy = structuredClone(tickets);
  assert.equal(inboxHeading(copy), 'Inbox (3 open)');
  createTicket({ title: 'New issue', customer: 'Acme', priority: 'low' }, copy);
  assert.equal(inboxHeading(copy), 'Inbox (4 open)');
  copy[0].status = 'closed';
  assert.equal(inboxHeading(copy), 'Inbox (3 open)');
});
test('inboxHeading handles an empty list', () => assert.equal(inboxHeading([]), 'Inbox (0 open)'));
