// Retry loop driven by the normalised client result: { ok } | { ok:false, error, retryable, retryAfterMs? }.

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const withRetry = async (
  fn,
  { maxAttempts = 4, baseMs = 500, maxDelayMs = 30000, sleep = defaultSleep, random = Math.random } = {},
) => {
  for (let attempt = 1; ; attempt++) {
    const result = await fn(attempt);
    if (result.ok) return { ...result, attempts: attempt };
    if (!result.retryable) return { ...result, attempts: attempt };
    if (attempt >= maxAttempts) return { ...result, attempts: attempt };

    let delay;
    if (result.retryAfterMs !== undefined) {
      if (result.retryAfterMs > maxDelayMs) {
        return { ok: false, error: 'rate_limited', retryable: false, attempts: attempt };
      }
      delay = result.retryAfterMs;
    } else {
      delay = Math.min(maxDelayMs, baseMs * 2 ** (attempt - 1)) * (0.5 + random() / 2);
    }
    await sleep(delay);
  }
};
