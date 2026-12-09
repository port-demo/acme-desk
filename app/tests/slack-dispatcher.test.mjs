import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeSlack, memoryLogger, TEST_TOKEN } from './helpers/fake-slack.mjs';
import { createSlackClient } from '../src/integrations/slack/client.mjs';
import { createDispatcher, TEST_MESSAGE_TEXT } from '../src/integrations/slack/dispatcher.mjs';
import { createMemoryStore } from '../src/integrations/slack/store.mjs';
import { createLogger } from '../src/integrations/slack/logger.mjs';

const CHANNEL = 'C0123456789';

const setup = (script = [{ ok: true }], { configured = true, hasToken = true, client } = {}) => {
  const fake = createFakeSlack(script);
  const store = createMemoryStore();
  if (configured) store.save({ enabled: true, channelId: CHANNEL, channelName: 'support' });
  const { lines, sink } = memoryLogger();
  const delays = [];
  const dispatcher = createDispatcher({
    client: client ?? createSlackClient({ token: TEST_TOKEN, fetch: fake.fetch }),
    store,
    baseUrl: 'https://desk.example.com',
    hasToken,
    logger: createLogger(sink, { secrets: [TEST_TOKEN] }),
    sleep: async (ms) => void delays.push(ms),
    random: () => 1,
  });
  return { fake, store, lines, delays, dispatcher };
};

const ticket = (over = {}) => ({ id: 'T-9', title: 'Server down', customer: 'Globex', priority: 'urgent', assignee: null, version: 1, ...over });
const created = (over) => ({ id: 'e', type: 'ticket.created', occurredAt: 'x', ticket: ticket(over) });
const reassigned = (assignee, previousAssignee, version, over = {}) => ({
  id: 'e',
  type: 'ticket.reassigned',
  occurredAt: 'x',
  ticket: ticket({ assignee, version, ...over }),
  previousAssignee,
});

test('not configured: no channel, disabled, or no token sends nothing and resolves', async () => {
  for (const opts of [{ configured: false }, { hasToken: false }]) {
    const s = setup([{ ok: true }], opts);
    await s.dispatcher.dispatch(created());
    assert.equal(s.fake.calls.length, 0);
  }
  const s = setup();
  s.store.save({ enabled: false });
  await s.dispatcher.dispatch(created());
  assert.equal(s.fake.calls.length, 0);
});

test('urgent created posts exactly one message to the saved channel and status becomes ok', async () => {
  const s = setup();
  await s.dispatcher.dispatch(created());
  assert.equal(s.fake.calls.length, 1);
  const body = JSON.parse(s.fake.calls[0].body);
  assert.equal(body.channel, CHANNEL);
  assert.match(body.text, /Server down/);
  assert.match(body.text, /Globex/);
  assert.match(body.text, /https:\/\/desk\.example\.com\/tickets\/T-9/);
  assert.equal(s.store.get().status.state, 'ok');
});

test('non-urgent created, non-urgent reassigned and same-assignee reassigned send nothing', async () => {
  const s = setup();
  await s.dispatcher.dispatch(created({ priority: 'high' }));
  await s.dispatcher.dispatch(reassigned('Dana', 'Sam', 2, { priority: 'medium' }));
  await s.dispatcher.dispatch(reassigned('Dana', 'Dana', 2));
  assert.equal(s.fake.calls.length, 0);
});

test('urgent reassigned posts one message naming the new assignee', async () => {
  const s = setup();
  await s.dispatcher.dispatch(reassigned('Dana', 'Sam', 2));
  assert.equal(s.fake.calls.length, 1);
  assert.match(JSON.parse(s.fake.calls[0].body).text, /reassigned to Dana/);
});

test('the same event dispatched twice posts once; different reassignments both post', async () => {
  const s = setup();
  await s.dispatcher.dispatch(created());
  await s.dispatcher.dispatch(created());
  assert.equal(s.fake.calls.length, 1);
  await s.dispatcher.dispatch(reassigned('Dana', null, 2));
  await s.dispatcher.dispatch(reassigned('Sam', 'Dana', 3));
  await s.dispatcher.dispatch(reassigned('Sam', 'Dana', 3));
  assert.equal(s.fake.calls.length, 3);
});

test('a failed send can be dispatched again with the same key', async () => {
  const s = setup([{ error: 'channel_not_found' }, { ok: true }]);
  await s.dispatcher.dispatch(created());
  assert.equal(s.fake.calls.length, 1);
  await s.dispatcher.dispatch(created());
  assert.equal(s.fake.calls.length, 2);
  assert.equal(s.store.get().status.state, 'ok');
});

test('permanent Slack errors make one attempt and set an error status', async () => {
  for (const code of ['invalid_auth', 'token_revoked', 'channel_not_found', 'not_in_channel']) {
    const s = setup([{ error: code }]);
    await s.dispatcher.dispatch(created());
    assert.equal(s.fake.calls.length, 1, code);
    const { status } = s.store.get();
    assert.deepEqual([status.state, status.code], ['error', code]);
    assert.ok(status.message);
  }
});

test('transient failures are retried up to 4 attempts, then the status is error', async () => {
  const s = setup([{ status: 503 }]);
  await s.dispatcher.dispatch(created());
  assert.equal(s.fake.calls.length, 4);
  assert.equal(s.store.get().status.state, 'error');
  assert.equal(s.delays.length, 3);
});

test('a transient failure that recovers ends with status ok', async () => {
  const s = setup([{ status: 503 }, { throw: new Error('ECONNRESET') }, { ok: true }]);
  await s.dispatcher.dispatch(created());
  assert.equal(s.fake.calls.length, 3);
  assert.equal(s.store.get().status.state, 'ok');
});

test('429 honours Retry-After and a later success resets the error status', async () => {
  const s = setup([{ error: 'invalid_auth' }, { status: 429, headers: { 'retry-after': '2' } }, { ok: true }]);
  await s.dispatcher.dispatch(created());
  assert.equal(s.store.get().status.code, 'invalid_auth');
  await s.dispatcher.dispatch(reassigned('Dana', null, 2));
  assert.deepEqual(s.delays, [2000]);
  assert.equal(s.store.get().status.state, 'ok');
});

test('rate limit longer than the cap gives up as rate_limited', async () => {
  const s = setup([{ status: 429, headers: { 'retry-after': '120' } }]);
  await s.dispatcher.dispatch(created());
  assert.equal(s.fake.calls.length, 1);
  assert.equal(s.store.get().status.code, 'rate_limited');
});

test('dispatch never rejects, even when the client throws unexpectedly', async () => {
  const client = { postMessage: async () => { throw new Error('kaboom ' + TEST_TOKEN); } };
  const s = setup([{ ok: true }], { client });
  await assert.doesNotReject(s.dispatcher.dispatch(created()));
  assert.ok(s.lines.some((l) => l.includes('slack.dispatch.crashed')));
  // the key was released, so a retry of the same event is allowed
  await s.dispatcher.dispatch(created());
  assert.equal(s.lines.filter((l) => l.includes('slack.dispatch.crashed')).length, 2);
});

test('invalid events are dropped and logged', async () => {
  const s = setup();
  await s.dispatcher.dispatch({ type: 'ticket.created' });
  assert.equal(s.fake.calls.length, 0);
  assert.ok(s.lines.some((l) => l.includes('slack.event.invalid')));
});

test('logs never contain the token or an Authorization header', async () => {
  const s = setup([{ error: 'invalid_auth' }, { throw: new Error('failed with ' + TEST_TOKEN) }, { status: 503 }]);
  await s.dispatcher.dispatch(created());
  await s.dispatcher.dispatch(reassigned('Dana', null, 2));
  await s.dispatcher.dispatch(reassigned('Sam', 'Dana', 3));
  assert.ok(s.lines.length > 0);
  const all = s.lines.join('\n');
  assert.equal(all.includes(TEST_TOKEN), false);
  assert.equal(/authorization/i.test(all), false);
  assert.equal(/Bearer/.test(all), false);
  assert.equal(JSON.stringify(s.store.get()).includes(TEST_TOKEN), false);
});

test('an auth problem is logged at error level once until it recovers', async () => {
  const s = setup([{ error: 'invalid_auth' }, { error: 'invalid_auth' }, { ok: true }, { error: 'invalid_auth' }]);
  await s.dispatcher.dispatch(created({ id: 'T-1' }));
  await s.dispatcher.dispatch(created({ id: 'T-2' }));
  assert.equal(s.lines.filter((l) => l.includes('slack.auth.problem')).length, 1);
  await s.dispatcher.dispatch(created({ id: 'T-3' }));
  await s.dispatcher.dispatch(created({ id: 'T-4' }));
  assert.equal(s.lines.filter((l) => l.includes('slack.auth.problem')).length, 2);
});

test('sendTest posts the test text and reports Slack errors', async () => {
  const ok = setup();
  assert.deepEqual(await ok.dispatcher.sendTest(), { ok: true });
  assert.equal(JSON.parse(ok.fake.calls[0].body).text, TEST_MESSAGE_TEXT);
  const bad = setup([{ error: 'not_in_channel' }]);
  assert.deepEqual(await bad.dispatcher.sendTest(), { ok: false, error: 'not_in_channel' });
  assert.equal(bad.store.get().status.code, 'not_in_channel');
  const none = setup([{ ok: true }], { configured: false });
  assert.deepEqual(await none.dispatcher.sendTest(), { ok: false, error: 'not_configured' });
  assert.equal(none.fake.calls.length, 0);
});
