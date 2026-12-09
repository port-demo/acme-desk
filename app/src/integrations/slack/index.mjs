import { loadSlackEnv } from './config.mjs';
import { createSlackClient } from './client.mjs';
import { createDispatcher } from './dispatcher.mjs';
import { createSettings } from './settings.mjs';
import { getDefaultStore } from './store.mjs';
import { createLogger } from './logger.mjs';

export { toNotification } from './filter.mjs';
export { buildMessage, escapeMrkdwn } from './message.mjs';
export { createSlackClient } from './client.mjs';
export { createDispatcher } from './dispatcher.mjs';
export { createMemoryStore, getDefaultStore } from './store.mjs';
export { serializeStatus, statusLabel } from './settings.mjs';

// Default wiring from the environment: the real Slack client, the in-memory store, the console logger.
const getServices = () => {
  if (!globalThis.__acmeSlackServices) {
    const env = loadSlackEnv();
    const store = getDefaultStore();
    const client = createSlackClient({ token: env.token });
    const hasToken = () => loadSlackEnv().hasToken;
    globalThis.__acmeSlackServices = {
      dispatcher: createDispatcher({
        client,
        store,
        baseUrl: env.baseUrl,
        hasToken,
        logger: createLogger(console, { secrets: [env.token] }),
      }),
      settings: createSettings({ client, store, hasToken }),
    };
  }
  return globalThis.__acmeSlackServices;
};

export const getSlackDispatcher = () => getServices().dispatcher;
export const getSlackSettings = () => getServices().settings;

export const registerSlackIntegration = (bus, deps = {}) => {
  const dispatcher = deps.dispatcher ?? getSlackDispatcher();
  bus.on('ticket.created', (event) => dispatcher.dispatch(event));
  bus.on('ticket.reassigned', (event) => dispatcher.dispatch(event));
  return dispatcher;
};
