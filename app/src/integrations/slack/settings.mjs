// Settings operations behind the admin-only endpoints. Nothing here ever returns the token.

const CHANNEL_ID = /^[CG][A-Z0-9]{6,}$/;

export const serializeStatus = (config, { tokenConfigured }) => ({
  tokenConfigured: Boolean(tokenConfigured),
  enabled: Boolean(config.enabled),
  channelId: config.channelId ?? null,
  channelName: config.channelName ?? null,
  status: {
    state: config.status?.state ?? 'unknown',
    code: config.status?.code ?? null,
    message: config.status?.message ?? null,
    at: config.status?.at ?? null,
  },
});

export const statusLabel = (view) => {
  if (!view.tokenConfigured) return 'Token missing';
  if (!view.enabled) return 'Not connected';
  if (view.status.state === 'error') return `Connection problem: ${view.status.code}`;
  return 'Connected';
};

export const createSettings = ({ client, store, hasToken }) => {
  const tokenPresent = () => (typeof hasToken === 'function' ? hasToken() : Boolean(hasToken));

  return {
    getStatus: async () => serializeStatus(await store.get(), { tokenConfigured: tokenPresent() }),

    listChannels: async () => {
      if (!tokenPresent()) return { ok: false, error: 'not_authed' };
      const r = await client.listChannels();
      return r.ok ? { ok: true, channels: r.data.channels } : { ok: false, error: r.error };
    },

    // "Connect": verify the token (auth.test), verify the channel (conversations.info), then save it.
    connect: async (channelId) => {
      if (!tokenPresent()) return { ok: false, error: 'not_authed' };
      if (typeof channelId !== 'string' || !CHANNEL_ID.test(channelId.trim())) return { ok: false, error: 'invalid_channel' };
      const id = channelId.trim();
      const auth = await client.authTest();
      if (!auth.ok) return { ok: false, error: auth.error };
      const info = await client.channelInfo(id);
      if (!info.ok) return { ok: false, error: info.error };
      await store.save({
        enabled: true,
        channelId: info.data.channel.id ?? id,
        channelName: info.data.channel.name ?? null,
        status: { state: 'ok', code: null, message: null, at: new Date().toISOString() },
      });
      return { ok: true };
    },

    disconnect: async () => {
      await store.clear();
      return { ok: true };
    },
  };
};
