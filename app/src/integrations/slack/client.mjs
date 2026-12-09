// The only file that talks HTTP to Slack. Every outcome is normalised to
// { ok:true, data } | { ok:false, error, retryable, retryAfterMs?, status? }. It never throws and never returns the token.

const API = 'https://slack.com/api/';

export const SLACK_RETRYABLE = new Set([
  'internal_error',
  'service_unavailable',
  'fatal_error',
  'request_timeout',
  'ratelimited',
  'network',
]);

export const SLACK_PERMANENT = new Set([
  'invalid_auth',
  'token_revoked',
  'token_expired',
  'account_inactive',
  'not_authed',
  'missing_scope',
  'channel_not_found',
  'not_in_channel',
  'is_archived',
  'msg_too_long',
  'invalid_blocks',
]);

const retryAfterMs = (res) => {
  const seconds = Number(res.headers?.get?.('retry-after'));
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 1000;
};

export const createSlackClient = ({ token, fetch: fetchImpl = globalThis.fetch, timeoutMs = 4000 } = {}) => {
  const call = async (method, params, { json = false } = {}) => {
    if (!token) return { ok: false, error: 'not_authed', retryable: false };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(API + method, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': json ? 'application/json; charset=utf-8' : 'application/x-www-form-urlencoded',
        },
        body: json ? JSON.stringify(params) : new URLSearchParams(params).toString(),
        signal: controller.signal,
      });
      if (res.status === 429) {
        return { ok: false, error: 'ratelimited', retryable: true, retryAfterMs: retryAfterMs(res), status: 429 };
      }
      if (res.status >= 500) return { ok: false, error: `http_${res.status}`, retryable: true, status: res.status };
      let body;
      try {
        body = JSON.parse(await res.text());
      } catch {
        return { ok: false, error: 'invalid_response', retryable: false, status: res.status };
      }
      if (body?.ok === true) return { ok: true, data: body };
      if (!body || typeof body.error !== 'string') {
        return { ok: false, error: `http_${res.status}`, retryable: false, status: res.status };
      }
      const out = { ok: false, error: body.error, retryable: SLACK_RETRYABLE.has(body.error), status: res.status };
      if (body.error === 'ratelimited') out.retryAfterMs = retryAfterMs(res);
      return out;
    } catch {
      // Timeouts and network failures. The error text is dropped on purpose: it could echo request details.
      return { ok: false, error: 'network', retryable: true };
    } finally {
      clearTimeout(timer);
    }
  };

  return {
    postMessage: (message) => call('chat.postMessage', message, { json: true }),
    authTest: () => call('auth.test', {}),
    listChannels: async () => {
      const r = await call('conversations.list', { types: 'public_channel', exclude_archived: 'true', limit: '200' });
      if (!r.ok) return r;
      return { ok: true, data: { channels: (r.data.channels ?? []).map((c) => ({ id: c.id, name: c.name })) } };
    },
    channelInfo: async (channelId) => {
      const r = await call('conversations.info', { channel: channelId });
      if (!r.ok) return r;
      return { ok: true, data: { channel: { id: r.data.channel?.id, name: r.data.channel?.name } } };
    },
  };
};
