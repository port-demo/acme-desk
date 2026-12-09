// Server-only: read secrets from the environment. Never import this from a client component.
// SLACK_BOT_TOKEN is a secret; ACME_DESK_BASE_URL is plain configuration.

const normalizeBaseUrl = (raw, env) => {
  const value = String(raw ?? '').trim().replace(/\/+$/, '');
  if (!value) return '';
  let url;
  try {
    url = new URL(value);
  } catch {
    return '';
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
  if (env.NODE_ENV === 'production' && url.protocol !== 'https:') return '';
  return value;
};

export const loadSlackEnv = (env = process.env) => {
  const token = String(env.SLACK_BOT_TOKEN ?? '').trim();
  return { token, baseUrl: normalizeBaseUrl(env.ACME_DESK_BASE_URL, env), hasToken: token.length > 0 };
};
