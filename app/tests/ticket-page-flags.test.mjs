// Regression test for incident Q4CMEDESK500: enabling new_ticket_view made every /tickets/[id] return 500,
// because the new view maps over t.history, which no ticket has.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tickets } from '../src/lib/tickets.mjs';

const flags = JSON.parse(readFileSync(new URL('../src/config/flags.json', import.meta.url), 'utf8'));
const pageSource = readFileSync(new URL('../src/app/tickets/[id]/page.js', import.meta.url), 'utf8');

test('new_ticket_view stays off while its view depends on data tickets do not have', () => {
  const newViewReadsHistory = /flags\.new_ticket_view\)\s*return\s+t\.history\.map/.test(pageSource);
  const ticketsHaveHistory = tickets.every((t) => Array.isArray(t.history));
  if (newViewReadsHistory && !ticketsHaveHistory) {
    assert.equal(flags.new_ticket_view, false);
  }
});
