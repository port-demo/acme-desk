import { bus as defaultBus } from './events.mjs';
import { registerSlackIntegration } from '../integrations/slack/index.mjs';

// Idempotent: safe to call on every request.
export const ensureIntegrationsRegistered = (bus = defaultBus) => {
  const done = (globalThis.__acmeRegisteredBuses ??= new WeakSet());
  if (done.has(bus)) return;
  done.add(bus);
  registerSlackIntegration(bus);
};
