import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

// Incident Q4CMEDESK500: new_ticket_view=true made every /tickets/[id] return 500, because the
// new view maps over t.history and the seed tickets have no history. Keep the flag off until the
// new view is finished (renders ticket details and guards history).
test('new_ticket_view stays off while the new ticket view is unguarded', () => {
  const flags = JSON.parse(read('../src/config/flags.json'));
  const page = read('../src/app/tickets/[id]/page.js');
  const guarded = /\(\s*t\.history\s*(\?\?|\|\|)\s*\[\]\s*\)\.map/.test(page);
  if (!guarded) {
    assert.equal(flags.new_ticket_view, false, 'new_ticket_view must be false: the new view crashes on tickets without history');
  }
});
