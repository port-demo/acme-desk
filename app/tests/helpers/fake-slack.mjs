// Fake Slack for tests. The vendor is never called: importing this file replaces globalThis.fetch with a
// function that fails, and createFakeSlack() returns a fetch that only answers for slack.com.

globalThis.fetch = async (url) => {
  throw new Error('Real network call attempted in a test: ' + url);
};

// script: responses consumed in order (the last one repeats). Each entry is one of:
//   { ok: true, body? } | { error: 'channel_not_found' } | { status: 429, headers: { 'retry-after': '2' } }
//   { status: 503 } | { throw: new Error('ECONNRESET') } | { hang: true } | { raw: 'not json' }
export const createFakeSlack = (script = [{ ok: true }]) => {
  const calls = [];
  let i = 0;
  const fetch = async (url, init = {}) => {
    const u = new URL(url);
    if (u.hostname !== 'slack.com') throw new Error('fake slack refused host ' + u.hostname);
    const headers = Object.fromEntries(Object.entries(init.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    calls.push({ url: String(url), method: init.method, headers, body: init.body });
    const step = script[Math.min(i++, script.length - 1)];
    if (step.throw) throw step.throw;
    if (step.hang) {
      return new Promise((_, reject) => {
        init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
      });
    }
    const status = step.status ?? 200;
    const text =
      step.raw ??
      JSON.stringify(step.error ? { ok: false, error: step.error } : { ok: status < 400, ...(step.body ?? { ts: '1700000000.000100', channel: 'C0123456789' }) });
    const lower = Object.fromEntries(Object.entries(step.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    return { status, ok: status < 400, headers: { get: (name) => lower[name.toLowerCase()] ?? null }, text: async () => text };
  };
  return { fetch, calls };
};

export const TEST_TOKEN = 'xoxb-test-token';

export const memoryLogger = () => {
  const lines = [];
  const sink = { info: (l) => lines.push(l), warn: (l) => lines.push(l), error: (l) => lines.push(l), log: (l) => lines.push(l) };
  return { lines, sink };
};
