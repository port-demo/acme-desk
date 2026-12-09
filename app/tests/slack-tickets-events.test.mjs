import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeSlack, memoryLogger, TEST_TOKEN } from './helpers/fake-slack.mjs';
import { createTicket, reassignTicket, tickets, ValidationError } from '../src/lib/tickets.mjs';
import { createBus } from '../src/lib/events.mjs';
import { createSlackClient } from '../src/integrations/slack/client.mjs';
import { createDispatcher } from '../src/integrations/slack/dispatcher.mjs';
import { createLogger } from '../src/integrations/slack/logger.mjs';
import { createMemoryStore } from '../src/integrations/slack/store.mjs';
import { registerSlackIntegration } from '../src/integrations/slack/index.mjs';

const valid = { title: 'Server down', customer: 'Globex', priority: 'urgent' };
const privateList = () => [{ id: 'T-1', title: 'Old', status: 'open', priority: 'low', customer: 'Initech', assignee: null, createdAt: 'x', version: 1 }];

test('createTicket returns the ticket and a ticket.created event, without touching the seed list', () => {
  const before = tickets.length;
  const list = privateList();
  const { ticket, event } = createTicket(valid, list);
  assert.equal(ticket.id, 'T-2');
  assert.deepEqual([ticket.status, ticket.version, ticket.assignee], ['open', 1, null]);
  assert.equal(list.length, 2);
  assert.equal(tickets.length, before);
  assert.equal(event.type, 'ticket.created');
  assert.deepEqual(event.ticket, { id: 'T-2', title: 'Server down', customer: 'Globex', priority: 'urgent', assignee: null, version: 1 });
  assert.match(event.id, /^[0-9a-f-]{36}$/);
  assert.ok(!Number.isNaN(Date.parse(event.occurredAt)));
});

test('createTicket validates input', () => {
  for (const bad of [{}, { ...valid, title: '' }, { ...valid, title: 'x'.repeat(201) }, { ...valid, customer: ' ' }, { ...valid, priority: 'critical' }, null]) {
    assert.throws(() => createTicket(bad, privateList()), ValidationError);
  }
  assert.equal(createTicket({ ...valid, priority: 'URGENT', assignee: ' Dana ' }, privateList()).ticket.assignee, 'Dana');
});

test('reassignTicket bumps the version and returns an event with previousAssignee', () => {
  const list = privateList();
  const first = reassignTicket('T-1', 'Dana', list);
  assert.equal(first.ticket.version, 2);
  assert.equal(first.event.type, 'ticket.reassigned');
  assert.equal(first.event.previousAssignee, null);
  assert.equal(first.event.ticket.assignee, 'Dana');
  const second = reassignTicket('T-1', 'Sam', list);
  assert.equal(second.ticket.version, 3);
  assert.equal(second.event.previousAssignee, 'Dana');
});

test('reassignTicket with the same assignee changes nothing and emits no event', () => {
  const list = privateList();
  reassignTicket('T-1', 'Dana', list);
  const r = reassignTicket('T-1', ' Dana ', list);
  assert.equal(r.event, null);
  assert.equal(r.ticket.version, 2);
});

test('reassignTicket with an unknown id returns undefined', () => {
  assert.equal(reassignTicket('T-999', 'Dana', privateList()), undefined);
});

const wire = (script) => {
  const fake = createFakeSlack(script);
  const store = createMemoryStore();
  store.save({ enabled: true, channelId: 'C0123456789' });
  const bus = createBus();
  const dispatcher = createDispatcher({
    client: createSlackClient({ token: TEST_TOKEN, fetch: fake.fetch }),
    store,
    baseUrl: 'https://desk.example.com',
    logger: createLogger(memoryLogger().sink),
    sleep: async () => {},
  });
  registerSlackIntegration(bus, { dispatcher });
  return { fake, store, bus };
};

test('end to end through the bus: urgent create and reassign each post once, other events do not', async () => {
  const { fake, bus } = wire([{ ok: true }]);
  const list = privateList();
  await bus.emit(createTicket({ ...valid, priority: 'low' }, list).event);
  assert.equal(fake.calls.length, 0);
  const { ticket, event } = createTicket(valid, list);
  await bus.emit(event);
  assert.equal(fake.calls.length, 1);
  await bus.emit(reassignTicket(ticket.id, 'Dana', list).event);
  assert.equal(fake.calls.length, 2);
  assert.match(JSON.parse(fake.calls[1].body).text, /reassigned to Dana/);
  assert.equal(reassignTicket(ticket.id, 'Dana', list).event, null);
});

test('a Slack outage does not change the result of create or reassign, and emit does not throw', async () => {
  const { fake, store, bus } = wire([{ status: 503 }]);
  const list = privateList();
  let created;
  assert.doesNotThrow(() => (created = createTicket(valid, list)));
  await assert.doesNotReject(bus.emit(created.event));
  let r;
  assert.doesNotThrow(() => (r = reassignTicket(created.ticket.id, 'Dana', list)));
  await assert.doesNotReject(bus.emit(r.event));
  assert.equal(r.ticket.assignee, 'Dana');
  assert.equal(list.length, 2);
  assert.equal(fake.calls.length, 8);
  assert.equal(store.get().status.state, 'error');
});

test('bus handler errors are caught', async () => {
  const bus = createBus();
  let second = false;
  bus.on('ticket.created', () => { throw new Error('bad handler'); });
  bus.on('ticket.created', () => { second = true; });
  const orig = console.error;
  console.error = () => {};
  try {
    await assert.doesNotReject(bus.emit({ type: 'ticket.created' }));
  } finally {
    console.error = orig;
  }
  assert.equal(second, true);
});
