import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toNotification } from '../src/integrations/slack/filter.mjs';

const created = (priority, extra = {}) => ({
  id: 'e1',
  type: 'ticket.created',
  occurredAt: '2026-12-09T10:00:00Z',
  ticket: { id: 'T-x', title: 'Server down', customer: 'Globex', priority, assignee: null, version: 1, ...extra },
});
const reassigned = (priority, assignee, previousAssignee, version = 2) => ({
  id: 'e2',
  type: 'ticket.reassigned',
  occurredAt: '2026-12-09T10:00:00Z',
  ticket: { id: 'T-x', title: 'Server down', customer: 'Globex', priority, assignee, version },
  previousAssignee,
});

test('created + urgent produces a notification with an idempotency key', () => {
  const n = toNotification(created('urgent'));
  assert.equal(n.kind, 'created');
  assert.equal(n.key, 'created:T-x');
  assert.equal(n.title, 'Server down');
  assert.equal(n.customer, 'Globex');
});

test('created with high, medium or low priority sends nothing', () => {
  for (const p of ['high', 'medium', 'low']) assert.equal(toNotification(created(p)), null);
});

test('priority casing and whitespace are normalised', () => {
  assert.ok(toNotification(created('URGENT')));
  assert.ok(toNotification(created(' urgent ')));
});

test('reassigned + urgent to a different assignee produces a notification', () => {
  const n = toNotification(reassigned('urgent', 'Dana', 'Sam', 3));
  assert.equal(n.kind, 'reassigned');
  assert.equal(n.assignee, 'Dana');
  assert.equal(n.key, 'reassigned:T-x:v3');
});

test('reassigned to the same, empty or null assignee sends nothing', () => {
  assert.equal(toNotification(reassigned('urgent', 'Dana', 'Dana')), null);
  assert.equal(toNotification(reassigned('urgent', ' Dana ', 'Dana')), null);
  assert.equal(toNotification(reassigned('urgent', '', 'Dana')), null);
  assert.equal(toNotification(reassigned('urgent', null, 'Dana')), null);
});

test('reassigned non-urgent sends nothing', () => {
  assert.equal(toNotification(reassigned('high', 'Dana', 'Sam')), null);
});

test('invalid events and unknown types return null without throwing', () => {
  for (const bad of [null, undefined, 'x', {}, { type: 'ticket.deleted', ticket: {} }, { type: 'ticket.created' }, created('urgent', { version: 0 }), created('urgent', { title: '' })]) {
    assert.equal(toNotification(bad), null);
  }
  const noPrevious = reassigned('urgent', 'Dana', undefined);
  assert.equal(toNotification(noPrevious), null);
});
