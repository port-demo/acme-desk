// ConfigStore: where the chosen channel and the connection status live.
// In-memory for now (resets on restart); a database can replace it behind the same get/save/clear interface.

const initialState = () => ({
  enabled: false,
  channelId: null,
  channelName: null,
  status: { state: 'unknown', code: null, message: null, at: null },
});

export const createMemoryStore = () => {
  let state = initialState();
  return {
    get: () => ({ ...state, status: { ...state.status } }),
    save: (partial) => {
      state = { ...state, ...partial, status: { ...state.status, ...(partial.status ?? {}) } };
      return { ...state, status: { ...state.status } };
    },
    clear: () => {
      state = initialState();
    },
  };
};

export const getDefaultStore = () => (globalThis.__acmeSlackStore ??= createMemoryStore());
