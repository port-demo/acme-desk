// In-process dedupe of notification keys: in-flight and already-sent keys are rejected.

export const createDedupe = ({ ttlMs = 24 * 60 * 60 * 1000, max = 1000, now = () => Date.now() } = {}) => {
  const entries = new Map(); // key -> { state: 'inflight' | 'sent', at }

  const purge = () => {
    const t = now();
    for (const [key, e] of entries) if (t - e.at > ttlMs) entries.delete(key);
  };

  return {
    begin(key) {
      purge();
      if (entries.has(key)) return false;
      entries.set(key, { state: 'inflight', at: now() });
      while (entries.size > max) entries.delete(entries.keys().next().value);
      return true;
    },
    commit(key) {
      entries.set(key, { state: 'sent', at: now() });
    },
    abort(key) {
      if (entries.get(key)?.state === 'inflight') entries.delete(key);
    },
  };
};
