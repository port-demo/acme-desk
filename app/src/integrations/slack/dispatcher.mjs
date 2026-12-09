// Orchestrates one notification: config check -> filter -> dedupe -> build -> send with retry -> status -> log.
// dispatch() always resolves: Slack problems must never break ticket creation or reassignment.
import { createDedupe } from './dedupe.mjs';
import { toNotification, validateEvent } from './filter.mjs';
import { buildMessage } from './message.mjs';
import { createLogger } from './logger.mjs';
import { withRetry } from './retry.mjs';

const AUTH_CODES = new Set(['invalid_auth', 'token_revoked', 'token_expired', 'account_inactive', 'not_authed', 'missing_scope']);

const MESSAGES = {
  invalid_auth: 'Slack rejected the bot token.',
  token_revoked: 'The Slack bot token was revoked.',
  token_expired: 'The Slack bot token expired.',
  account_inactive: 'The Slack account is inactive.',
  not_authed: 'No Slack bot token is configured.',
  missing_scope: 'The Slack app is missing a required scope.',
  channel_not_found: 'The Slack channel was not found.',
  not_in_channel: 'The bot is not a member of the Slack channel.',
  is_archived: 'The Slack channel is archived.',
  rate_limited: 'Slack is rate limiting requests.',
  network: 'Slack could not be reached.',
};

export const TEST_MESSAGE_TEXT = ':white_check_mark: Acme Desk test message';

export const createDispatcher = ({
  client,
  store,
  baseUrl = '',
  hasToken = true,
  logger = createLogger(),
  sleep,
  random,
  now = () => Date.now(),
  dedupe = createDedupe({ now }),
} = {}) => {
  const retryOptions = { ...(sleep ? { sleep } : {}), ...(random ? { random } : {}) };
  let loggedAuthCode = null;

  const tokenPresent = () => (typeof hasToken === 'function' ? hasToken() : Boolean(hasToken));

  const recordSuccess = async () => {
    loggedAuthCode = null;
    await store.save({ status: { state: 'ok', code: null, message: null, at: new Date(now()).toISOString() } });
  };

  const recordFailure = async (result, context) => {
    const code = result.error === 'ratelimited' ? 'rate_limited' : result.error;
    await store.save({
      status: { state: 'error', code, message: MESSAGES[code] ?? 'Slack returned an error.', at: new Date(now()).toISOString() },
    });
    const fields = { ...context, code, attempts: result.attempts, httpStatus: result.status };
    logger.warn('slack.send.failed', fields);
    if (AUTH_CODES.has(code) && loggedAuthCode !== code) {
      loggedAuthCode = code;
      logger.error('slack.auth.problem', { code });
    }
    return code;
  };

  const send = (message, channelId) =>
    withRetry(() => client.postMessage({ channel: channelId, ...message }), retryOptions);

  const dispatch = async (event) => {
    try {
      const config = await store.get();
      if (!config.enabled || !config.channelId || !tokenPresent()) {
        logger.info('slack.skip.not_configured', { eventType: event?.type });
        return;
      }
      const invalid = validateEvent(event);
      if (invalid) {
        logger.warn('slack.event.invalid', { reason: invalid });
        return;
      }
      const notification = toNotification(event);
      if (!notification) return;
      if (!dedupe.begin(notification.key)) {
        logger.info('slack.skip.duplicate', { key: notification.key });
        return;
      }
      try {
        const result = await send(buildMessage(notification, { baseUrl }), config.channelId);
        if (result.ok) {
          dedupe.commit(notification.key);
          await recordSuccess();
          logger.info('slack.send.ok', { key: notification.key, attempts: result.attempts });
        } else {
          dedupe.abort(notification.key);
          await recordFailure(result, { key: notification.key });
        }
      } catch (err) {
        dedupe.abort(notification.key);
        throw err;
      }
    } catch (err) {
      logger.error('slack.dispatch.crashed', { error: err });
    }
  };

  const sendTest = async () => {
    try {
      const config = await store.get();
      if (!config.enabled || !config.channelId || !tokenPresent()) return { ok: false, error: 'not_configured' };
      const result = await send({ text: TEST_MESSAGE_TEXT, unfurl_links: false, unfurl_media: false }, config.channelId);
      if (result.ok) {
        await recordSuccess();
        return { ok: true };
      }
      const code = await recordFailure(result, { test: true });
      return { ok: false, error: code };
    } catch (err) {
      logger.error('slack.test.crashed', { error: err });
      return { ok: false, error: 'internal_error' };
    }
  };

  return { dispatch, sendTest };
};
