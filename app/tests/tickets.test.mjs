// Passing tests for behavior that works today. The bug line's reproduce stage adds a failing test per bug.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tickets, findTicket, openCount, search, greeting } from '../src/lib/tickets.mjs';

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

// lodash CVE-2021-23337 / CVE-2020-28500 remediation (lodash >= 4.17.21)
test('greeting renders the template with the given name', () =>
  assert.equal(greeting('Ada'), 'Hello Ada, welcome to Acme Desk'));
test('greeting treats template-like input as plain data, not code', () =>
  assert.equal(greeting('<%= 1 + 1 %>'), 'Hello <%= 1 + 1 %>, welcome to Acme Desk'));
test('installed lodash includes the security fix (>= 4.17.21)', async () => {
  const { createRequire } = await import('node:module');
  const { version } = createRequire(import.meta.url)('lodash/package.json');
  const [maj, min, pat] = version.split('.').map(Number);
  assert.ok(maj > 4 || (maj === 4 && (min > 17 || (min === 17 && pat >= 21))), 'lodash ' + version);
});
