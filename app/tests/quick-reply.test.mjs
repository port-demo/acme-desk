import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import flags from '../src/config/flags.json' with { type: 'json' };
import { findTicket } from '../src/lib/tickets.mjs';
import {
  FLAG_NAME, QUICK_REPLIES, resolveVariant, flagOn, showQuickReply, sendQuickReply, trackExposure, resetExposure, replyStore, repliesFor,
} from '../src/lib/quick-reply.mjs';

const ticket = findTicket('T-101'); // open
const closed = findTicket('T-103'); // closed
const collect = () => { const ev = []; return { ev, track: (event, props) => ev.push({ event, ...props }) }; };

beforeEach(() => { replyStore.clear(); resetExposure(); });

test('flag exists in flags.json and defaults to off', () => assert.equal(flags[FLAG_NAME], false));

test('flag off: control for every agent, no quick-reply row', () => {
  for (const agentId of ['a1', 'a2', 'a3', 'a4', 'a5', 'a6']) {
    assert.equal(resolveVariant({ flags, flagsParam: undefined, agentId }), 'control');
    assert.equal(showQuickReply({ variant: 'control', ticket }), false);
  }
  assert.equal(flagOn({ flags }), false);
});

test('?flags=<flag_name> forces the variant even when the flag is off', () => {
  assert.equal(resolveVariant({ flags, flagsParam: FLAG_NAME, agentId: 'a1' }), 'quick_reply');
  assert.equal(resolveVariant({ flags, flagsParam: `other,${FLAG_NAME}`, agentId: 'a1' }), 'quick_reply');
  assert.equal(resolveVariant({ flags, flagsParam: 'other', agentId: 'a1' }), 'control');
});

test('flag on: stable per-agent split that uses both arms', () => {
  const on = { [FLAG_NAME]: true };
  const arms = new Set();
  for (let i = 0; i < 50; i++) {
    const a = resolveVariant({ flags: on, agentId: `agent-${i}` });
    assert.equal(a, resolveVariant({ flags: on, agentId: `agent-${i}` }));
    arms.add(a);
  }
  assert.deepEqual([...arms].sort(), ['control', 'quick_reply']);
});

test('row shows only for the variant on an open ticket without a reply', () => {
  assert.equal(showQuickReply({ variant: 'quick_reply', ticket }), true);
  assert.equal(showQuickReply({ variant: 'quick_reply', ticket: closed }), false);
  sendQuickReply({ ticket, replyId: 'acknowledge', agentId: 'a1', track: () => {} });
  assert.equal(showQuickReply({ variant: 'quick_reply', ticket }), false);
});

for (const { id } of QUICK_REPLIES) {
  test(`quick reply "${id}" stores the reply and fires events`, () => {
    const { ev, track } = collect();
    const now = new Date('2026-11-03T09:30:00Z'); // 18 min after T-101 was created
    const res = sendQuickReply({ ticket, replyId: id, agentId: 'a1', msSincePageLoad: 1200, now, track });
    assert.equal(res.ok, true);
    const [reply] = repliesFor(ticket.id);
    assert.equal(reply.author, 'a1');
    assert.equal(reply.repliedAt, now.toISOString());
    assert.match(reply.text, /Globex/);
    assert.deepEqual(ev.map((e) => e.event), ['ticket_quick_reply_clicked', 'ticket_quick_reply_sent', 'ticket_first_reply_sent']);
    assert.equal(ev[0].reply_id, id);
    assert.equal(ev[0].ms_since_page_load, 1200);
    for (const e of ev) assert.deepEqual([e.agent_id, e.ticket_id, e.flag_name, e.variant], ['a1', 'T-101', FLAG_NAME, 'quick_reply']);
    assert.deepEqual([ev[2].via, ev[2].minutes_since_ticket_created, ev[2].within_1h], ['quick_reply', 18, true]);
  });
}

test('first reply after 1 hour is flagged within_1h=false; later replies do not re-fire first_reply', () => {
  const { ev, track } = collect();
  sendQuickReply({ ticket, replyId: 'acknowledge', agentId: 'a1', now: new Date('2026-11-03T11:00:00Z'), track });
  assert.equal(ev.find((e) => e.event === 'ticket_first_reply_sent').within_1h, false);
  sendQuickReply({ ticket, replyId: 'need_info', agentId: 'a1', track });
  assert.equal(ev.filter((e) => e.event === 'ticket_first_reply_sent').length, 1);
});

test('failed send shows an error, stores nothing and does not mark the ticket as replied', () => {
  const { ev, track } = collect();
  const res = sendQuickReply({ ticket, replyId: 'acknowledge', agentId: 'a1', track, failWith: new Error('boom') });
  assert.deepEqual(res, { ok: false, error: 'boom' });
  assert.equal(repliesFor(ticket.id).length, 0);
  assert.deepEqual(ev.map((e) => e.event), ['ticket_quick_reply_clicked', 'ticket_quick_reply_failed']);
  assert.equal(ev[1].error, 'boom');
  assert.equal(showQuickReply({ variant: 'quick_reply', ticket }), true);
});

test('unknown reply id fails without storing', () => {
  const { track } = collect();
  assert.equal(sendQuickReply({ ticket, replyId: 'nope', agentId: 'a1', track }).ok, false);
  assert.equal(repliesFor(ticket.id).length, 0);
});

test('exposure fires once per agent per ticket', () => {
  const { ev, track } = collect();
  assert.equal(trackExposure({ ticket, agentId: 'a1', variant: 'control', track }), true);
  assert.equal(trackExposure({ ticket, agentId: 'a1', variant: 'control', track }), false);
  assert.equal(trackExposure({ ticket, agentId: 'a2', variant: 'quick_reply', track }), true);
  assert.deepEqual(ev.map((e) => e.event), [`${FLAG_NAME}_exposure`, `${FLAG_NAME}_exposure`]);
});
