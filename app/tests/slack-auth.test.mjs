import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeSlack, TEST_TOKEN } from './helpers/fake-slack.mjs';
import { adminCookieHeader, isAdmin, safeEqual, verifyAdminKey } from '../src/lib/auth.mjs';
import { loadSlackEnv } from '../src/integrations/slack/config.mjs';
import { createSlackClient } from '../src/integrations/slack/client.mjs';
import { createSettings, serializeStatus, statusLabel } from '../src/integrations/slack/settings.mjs';
import { createMemoryStore } from '../src/integrations/slack/store.mjs';
import { redact } from '../src/integrations/slack/logger.mjs';

const req = (cookie) => ({ headers: new Headers(cookie ? { cookie } : {}) });
const env = { ACME_DESK_ADMIN_KEY: 's3cret-key' };

test('isAdmin accepts the correct key and rejects wrong or missing keys', () => {
  assert.equal(isAdmin(req('acme_admin=s3cret-key'), env), true);
  assert.equal(isAdmin(req('other=1; acme_admin=s3cret-key'), env), true);
  assert.equal(isAdmin(req('acme_admin=wrong'), env), false);
  assert.equal(isAdmin(req('acme_admin='), env), false);
  assert.equal(isAdmin(req('other=s3cret-key'), env), false);
  assert.equal(isAdmin(req(), env), false);
  assert.equal(isAdmin(null, env), false);
});

test('with ACME_DESK_ADMIN_KEY unset nobody is admin (fail closed)', () => {
  assert.equal(isAdmin(req('acme_admin='), {}), false);
  assert.equal(isAdmin(req('acme_admin=undefined'), {}), false);
  assert.equal(verifyAdminKey('', {}), false);
  assert.equal(verifyAdminKey(undefined, {}), false);
});

test('key comparison is constant-time safe for different lengths', () => {
  assert.equal(safeEqual('a', 'a'), true);
  assert.equal(safeEqual('a', 'abc'), false);
});

test('the admin cookie is httpOnly and strict', () => {
  const header = adminCookieHeader('s3cret-key', { NODE_ENV: 'production' });
  assert.match(header, /HttpOnly/);
  assert.match(header, /SameSite=Strict/);
  assert.match(header, /Secure/);
  assert.equal(isAdmin(req(header.split(';')[0]), env), true);
});

test('loadSlackEnv reads the token and validates the base URL', () => {
  assert.deepEqual(loadSlackEnv({ SLACK_BOT_TOKEN: ' ' + TEST_TOKEN + ' ', ACME_DESK_BASE_URL: 'https://desk.example.com/' }), {
    token: TEST_TOKEN,
    baseUrl: 'https://desk.example.com',
    hasToken: true,
  });
  assert.equal(loadSlackEnv({}).hasToken, false);
  assert.equal(loadSlackEnv({ ACME_DESK_BASE_URL: 'ftp://x' }).baseUrl, '');
  assert.equal(loadSlackEnv({ ACME_DESK_BASE_URL: 'http://desk.local', NODE_ENV: 'production' }).baseUrl, '');
  assert.equal(loadSlackEnv({ ACME_DESK_BASE_URL: 'http://localhost:3000' }).baseUrl, 'http://localhost:3000');
});

test('the status serializer returns tokenConfigured and never a token-like string', () => {
  const store = createMemoryStore();
  store.save({ enabled: true, channelId: 'C0123456789', channelName: 'support', token: TEST_TOKEN, status: { state: 'error', code: 'invalid_auth', message: 'Slack rejected the bot token.', at: 'now' } });
  const view = serializeStatus(store.get(), { tokenConfigured: true });
  const json = JSON.stringify(view);
  assert.equal(view.tokenConfigured, true);
  assert.equal(typeof view.tokenConfigured, 'boolean');
  assert.equal(/xox[a-z]-|Bearer|hooks\.slack\.com/i.test(json), false);
  assert.equal(json.includes(TEST_TOKEN), false);
});

test('status labels', () => {
  const base = { tokenConfigured: true, enabled: true, status: { state: 'ok' } };
  assert.equal(statusLabel({ ...base, tokenConfigured: false }), 'Token missing');
  assert.equal(statusLabel({ ...base, enabled: false }), 'Not connected');
  assert.equal(statusLabel({ ...base, status: { state: 'error', code: 'not_in_channel' } }), 'Connection problem: not_in_channel');
  assert.equal(statusLabel(base), 'Connected');
});

test('connect verifies the token and channel, then saves; failures save nothing', async () => {
  const info = { ok: true, body: { channel: { id: 'C0123456789', name: 'support' } } };
  const fake = createFakeSlack([{ ok: true }, info]);
  const store = createMemoryStore();
  const settings = createSettings({ client: createSlackClient({ token: TEST_TOKEN, fetch: fake.fetch }), store, hasToken: true });
  assert.deepEqual(await settings.connect('C0123456789'), { ok: true });
  assert.deepEqual(fake.calls.map((c) => c.url), ['https://slack.com/api/auth.test', 'https://slack.com/api/conversations.info']);
  assert.deepEqual([store.get().enabled, store.get().channelId, store.get().channelName], [true, 'C0123456789', 'support']);

  const fake2 = createFakeSlack([{ ok: true }, { error: 'channel_not_found' }]);
  const store2 = createMemoryStore();
  const s2 = createSettings({ client: createSlackClient({ token: TEST_TOKEN, fetch: fake2.fetch }), store: store2, hasToken: true });
  assert.deepEqual(await s2.connect('C0123456789'), { ok: false, error: 'channel_not_found' });
  assert.equal(store2.get().enabled, false);

  assert.deepEqual(await s2.connect('not a channel'), { ok: false, error: 'invalid_channel' });
  const s3 = createSettings({ client: createSlackClient({ token: '', fetch: fake2.fetch }), store: store2, hasToken: false });
  assert.deepEqual(await s3.connect('C0123456789'), { ok: false, error: 'not_authed' });
});

test('disconnect clears the channel and disables sending', async () => {
  const store = createMemoryStore();
  store.save({ enabled: true, channelId: 'C0123456789', channelName: 'support' });
  const settings = createSettings({ client: createSlackClient({ token: TEST_TOKEN, fetch: createFakeSlack().fetch }), store, hasToken: true });
  await settings.disconnect();
  assert.deepEqual([store.get().enabled, store.get().channelId], [false, null]);
});

test('redact removes tokens, bearer headers, webhook URLs and secret keys', () => {
  const out = JSON.stringify(
    redact({ a: 'x ' + TEST_TOKEN, b: 'Authorization: Bearer abc.def', c: 'https://hooks.slack.com/services/T/B/X', d: { token: 'zzz' }, e: new Error('custom-secret leaked') }, ['custom-secret']),
  );
  for (const bad of [TEST_TOKEN, 'abc.def', 'hooks.slack.com', 'zzz', 'custom-secret']) assert.equal(out.includes(bad), false, bad);
});
