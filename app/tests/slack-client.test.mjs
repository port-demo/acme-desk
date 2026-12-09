import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeSlack, TEST_TOKEN } from './helpers/fake-slack.mjs';
import { createSlackClient } from '../src/integrations/slack/client.mjs';

const clientFor = (script, opts = {}) => {
  const fake = createFakeSlack(script);
  return { fake, client: createSlackClient({ token: TEST_TOKEN, fetch: fake.fetch, ...opts }) };
};

test('postMessage sends a bearer header and JSON body to chat.postMessage', async () => {
  const { fake, client } = clientFor([{ ok: true }]);
  const r = await client.postMessage({ channel: 'C0123456789', text: 'hi' });
  assert.equal(r.ok, true);
  const [call] = fake.calls;
  assert.equal(call.url, 'https://slack.com/api/chat.postMessage');
  assert.equal(call.method, 'POST');
  assert.equal(call.headers.authorization, 'Bearer ' + TEST_TOKEN);
  assert.match(call.headers['content-type'], /application\/json/);
  assert.deepEqual(JSON.parse(call.body), { channel: 'C0123456789', text: 'hi' });
});

test('the token never appears in results', async () => {
  for (const step of [{ ok: true }, { error: 'invalid_auth' }, { status: 503 }, { status: 429 }, { throw: new Error('boom ' + TEST_TOKEN) }]) {
    const { client } = clientFor([step]);
    const r = await client.postMessage({ channel: 'C0123456789', text: 'hi' });
    assert.equal(JSON.stringify(r).includes(TEST_TOKEN), false);
  }
});

test('Slack error codes are normalised as permanent or retryable', async () => {
  for (const code of ['invalid_auth', 'token_revoked', 'channel_not_found', 'not_in_channel', 'is_archived', 'some_unknown_code']) {
    const { client } = clientFor([{ error: code }]);
    const r = await client.postMessage({});
    assert.deepEqual([r.ok, r.error, r.retryable], [false, code, false]);
  }
  for (const code of ['internal_error', 'service_unavailable', 'fatal_error', 'request_timeout']) {
    const { client } = clientFor([{ error: code }]);
    assert.equal((await client.postMessage({})).retryable, true);
  }
});

test('HTTP 429 carries Retry-After as retryAfterMs; default is one second', async () => {
  let r = await clientFor([{ status: 429, headers: { 'Retry-After': '2' } }]).client.postMessage({});
  assert.deepEqual([r.error, r.retryable, r.retryAfterMs, r.status], ['ratelimited', true, 2000, 429]);
  r = await clientFor([{ status: 429 }]).client.postMessage({});
  assert.equal(r.retryAfterMs, 1000);
  r = await clientFor([{ error: 'ratelimited', headers: { 'retry-after': '5' } }]).client.postMessage({});
  assert.deepEqual([r.retryable, r.retryAfterMs], [true, 5000]);
});

test('HTTP 5xx is retryable', async () => {
  const r = await clientFor([{ status: 503 }]).client.postMessage({});
  assert.deepEqual([r.ok, r.retryable, r.status], [false, true, 503]);
});

test('other 4xx without a Slack error body is permanent', async () => {
  const r = await clientFor([{ status: 404, raw: '{}' }]).client.postMessage({});
  assert.deepEqual([r.ok, r.retryable], [false, false]);
});

test('network errors and timeouts are retryable "network"', async () => {
  let r = await clientFor([{ throw: new Error('ECONNRESET') }]).client.postMessage({});
  assert.deepEqual([r.ok, r.error, r.retryable], [false, 'network', true]);
  r = await clientFor([{ hang: true }], { timeoutMs: 10 }).client.postMessage({});
  assert.deepEqual([r.ok, r.error, r.retryable], [false, 'network', true]);
});

test('invalid JSON is permanent', async () => {
  const r = await clientFor([{ raw: '<html>oops</html>' }]).client.postMessage({});
  assert.deepEqual([r.ok, r.error, r.retryable], [false, 'invalid_response', false]);
});

test('without a token nothing is sent', async () => {
  const fake = createFakeSlack();
  const r = await createSlackClient({ token: '', fetch: fake.fetch }).postMessage({});
  assert.deepEqual([r.ok, r.error], [false, 'not_authed']);
  assert.equal(fake.calls.length, 0);
});

test('listChannels and channelInfo map to {id,name} only', async () => {
  const body = { channels: [{ id: 'C1AAAAAAA', name: 'support', secret_stuff: 1 }] };
  const { client, fake } = clientFor([{ ok: true, body }]);
  const r = await client.listChannels();
  assert.deepEqual(r.data.channels, [{ id: 'C1AAAAAAA', name: 'support' }]);
  assert.equal(fake.calls[0].url, 'https://slack.com/api/conversations.list');
  const info = await clientFor([{ ok: true, body: { channel: { id: 'C1AAAAAAA', name: 'support', x: 1 } } }]).client.channelInfo('C1AAAAAAA');
  assert.deepEqual(info.data.channel, { id: 'C1AAAAAAA', name: 'support' });
});
