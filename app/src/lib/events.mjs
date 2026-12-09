// Tiny in-process event bus. Handler errors are caught and logged, never rethrown.

export const createBus = () => {
  const handlers = new Map();
  return {
    on(type, fn) {
      if (!handlers.has(type)) handlers.set(type, []);
      handlers.get(type).push(fn);
    },
    async emit(event) {
      for (const fn of handlers.get(event?.type) ?? []) {
        try {
          await fn(event);
        } catch (err) {
          console.error(JSON.stringify({ level: 'error', event: 'bus.handler.failed', type: event?.type, error: String(err?.message ?? err) }));
        }
      }
    },
  };
};

export const bus = (globalThis.__acmeBus ??= createBus());
export const on = (type, fn) => bus.on(type, fn);
export const emit = (event) => bus.emit(event);
