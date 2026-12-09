'use client';
import { useEffect, useState } from 'react';
import { statusLabel } from '../../../integrations/slack/settings.mjs';

const call = async (url, method, body) => {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
};

export default function SlackTile({ initial }) {
  const [view, setView] = useState(initial);
  const [channels, setChannels] = useState([]);
  const [selected, setSelected] = useState(initial.channelId ?? '');
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!view.tokenConfigured) return;
    call('/api/integrations/slack/channels', 'GET').then((r) => {
      if (r.ok) setChannels(r.data.channels);
    });
  }, [view.tokenConfigured]);

  const run = async (fn) => {
    setBusy(true);
    setNote('');
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    const r = await call('/api/integrations/slack', 'GET');
    if (r.ok) setView(r.data);
  };

  const connect = () =>
    run(async () => {
      const r = await call('/api/integrations/slack', 'PUT', { channelId: (manual || selected).trim() });
      if (r.ok) setView(r.data);
      else setNote(`Could not connect: ${r.data.error ?? 'unknown_error'}`);
    });

  const sendTest = () =>
    run(async () => {
      const r = await call('/api/integrations/slack/test', 'POST');
      setNote(r.ok ? 'Test message sent.' : `Test failed: ${r.data.error ?? 'unknown_error'}`);
      await refresh();
    });

  const disconnect = () =>
    run(async () => {
      const r = await call('/api/integrations/slack', 'DELETE');
      if (r.ok) setView(r.data);
    });

  const label = statusLabel(view);
  const problem = view.enabled && view.status.state === 'error';

  return (
    <div className="tile" data-testid="slack-tile">
      <h2>
        Slack <span className={`pill ${problem || !view.tokenConfigured ? 'pill-error' : view.enabled ? 'pill-ok' : ''}`}>{label}</span>
      </h2>
      <p className="meta">Posts to a channel when a new urgent ticket arrives or an urgent ticket is reassigned.</p>
      {!view.tokenConfigured ? <p className="tile-error">SLACK_BOT_TOKEN is not set on the server.</p> : null}
      {problem && view.status.message ? <p className="tile-error">{view.status.message}</p> : null}
      {view.enabled ? <p>Channel: <strong>#{view.channelName ?? view.channelId}</strong></p> : null}
      <div className="tile-row">
        <select value={selected} onChange={(e) => setSelected(e.target.value)} disabled={busy || !view.tokenConfigured} aria-label="Channel">
          <option value="">Select a channel…</option>
          {channels.map((c) => (
            <option key={c.id} value={c.id}>#{c.name}</option>
          ))}
        </select>
        <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="or channel ID (C0123456789)" aria-label="Channel ID" disabled={busy || !view.tokenConfigured} />
      </div>
      <div className="tile-row">
        <button className="btn" onClick={connect} disabled={busy || !view.tokenConfigured || !(manual || selected)}>
          {view.enabled ? 'Save channel' : 'Connect'}
        </button>
        <button className="btn" onClick={sendTest} disabled={busy || !view.enabled}>Send test message</button>
        <button className="btn btn-secondary" onClick={disconnect} disabled={busy || !view.enabled}>Disconnect</button>
      </div>
      {note ? <p role="status">{note}</p> : null}
    </div>
  );
}
