import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withRetry } from '../src/integrations/slack/retry.mjs';

const scripted = (results) => {
  let calls = 0;
  const fn = async () => results[Math.min(calls++, results.length - 1)];
  return { fn, count: () => calls };
};
const transient = { ok: false, error: 'http_503', retryable: true };
const recorder = () => {
  const delays = [];
  return { delays, sleep: async (ms) => void delays.push(ms) };
};

test('success on the first try makes one attempt and does not sleep', async () => {
  const s = scripted([{ ok: true }]);
  const r = recorder();
  const out = await withRetry(s.fn, { sleep: r.sleep });
  assert.deepEqual([out.ok, out.attempts, s.count(), r.delays.length], [true, 1, 1, 0]);
});

test('503, 503, ok succeeds on the third attempt', async () => {
  const s = scripted([transient, transient, { ok: true }]);
  const out = await withRetry(s.fn, { sleep: recorder().sleep });
  assert.deepEqual([out.ok, out.attempts], [true, 3]);
});

test('always failing stops after exactly 4 attempts', async () => {
  const s = scripted([transient]);
  const out = await withRetry(s.fn, { sleep: recorder().sleep });
  assert.deepEqual([out.ok, out.attempts, s.count()], [false, 4, 4]);
});

test('backoff is exponential and within jitter bounds', async () => {
  const hi = recorder();
  await withRetry(scripted([transient]).fn, { sleep: hi.sleep, random: () => 1 });
  assert.deepEqual(hi.delays, [500, 1000, 2000]);
  const lo = recorder();
  await withRetry(scripted([transient]).fn, { sleep: lo.sleep, random: () => 0 });
  assert.deepEqual(lo.delays, [250, 500, 1000]);
});

test('429 waits for Retry-After', async () => {
  const r = recorder();
  const s = scripted([{ ok: false, error: 'ratelimited', retryable: true, retryAfterMs: 2000 }, { ok: true }]);
  const out = await withRetry(s.fn, { sleep: r.sleep });
  assert.deepEqual([out.ok, r.delays], [true, [2000]]);
});

test('Retry-After above the cap gives up as rate_limited without sleeping', async () => {
  const r = recorder();
  const s = scripted([{ ok: false, error: 'ratelimited', retryable: true, retryAfterMs: 120000 }]);
  const out = await withRetry(s.fn, { sleep: r.sleep });
  assert.deepEqual([out.ok, out.error, out.attempts, r.delays.length], [false, 'rate_limited', 1, 0]);
});

test('permanent errors make a single attempt', async () => {
  const s = scripted([{ ok: false, error: 'invalid_auth', retryable: false }]);
  const out = await withRetry(s.fn, { sleep: recorder().sleep });
  assert.deepEqual([out.error, out.attempts, s.count()], ['invalid_auth', 1, 1]);
});
