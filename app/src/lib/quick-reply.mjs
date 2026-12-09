import { track as defaultTrack } from './analytics.mjs';

export const FLAG_NAME = 'exp_ticket_quick_reply';

// Fixed copy (final wording to be confirmed by the PM in review). {customer} is replaced when known.
export const QUICK_REPLIES = [
  { id: 'acknowledge', label: 'Acknowledge', text: "Hi {customer}, thanks for reaching out, we've received your request and are looking into it. We'll update you shortly." },
  { id: 'need_info', label: 'Need info', text: 'Hi {customer}, thanks for contacting us. Could you share more details (steps to reproduce, screenshots, or account email) so we can help?' },
  { id: 'resolved', label: 'Resolved / how-to', text: "Hi {customer}, thanks for your message. Here's how to resolve this: [link]. Let us know if that doesn't work." },
];

// In-memory reply store (the demo app has no database). ticketId -> [{ author, text, repliedAt, via }]
export const replyStore = new Map();
export const repliesFor = (ticketId) => replyStore.get(ticketId) ?? [];

// Stable 50/50 split per agent: the same agent always gets the same arm.
export const hashAgent = (agentId, flagName = FLAG_NAME) => {
  let h = 5381;
  for (const ch of `${agentId}:${flagName}`) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h;
};

// Flag resolution. flagsParam is the raw ?flags= value (comma separated).
// - ?flags=<flag_name> forces the variant (reviewer preview).
// - flags.json value true enables the experiment; agents are then split 50/50.
// - false (the default) always yields control.
export const resolveVariant = ({ flags, flagsParam, agentId, flagName = FLAG_NAME }) => {
  const forced = String(flagsParam ?? '').split(',').map((s) => s.trim()).includes(flagName);
  if (forced) return 'quick_reply';
  if (flags?.[flagName] !== true) return 'control';
  return hashAgent(agentId, flagName) % 2 === 0 ? 'quick_reply' : 'control';
};

export const flagOn = ({ flags, flagsParam, flagName = FLAG_NAME }) =>
  flags?.[flagName] === true || String(flagsParam ?? '').split(',').map((s) => s.trim()).includes(flagName);

// The row is shown only for an open ticket that has no agent reply yet (keeps the test on the first reply).
export const showQuickReply = ({ variant, ticket }) =>
  variant === 'quick_reply' && ticket.status === 'open' && repliesFor(ticket.id).length === 0;

export const renderReply = (replyId, customer) => {
  const r = QUICK_REPLIES.find((q) => q.id === replyId);
  if (!r) return null;
  return r.text.replace('{customer}', customer || 'there');
};

// Exposure is fired once per agent per ticket, not on every re-render.
const seenExposure = new Set();
export const trackExposure = ({ ticket, agentId, variant, track = defaultTrack }) => {
  const key = `${agentId}:${ticket.id}`;
  if (seenExposure.has(key)) return false;
  seenExposure.add(key);
  track(`${FLAG_NAME}_exposure`, { agent_id: agentId, ticket_id: ticket.id, flag_name: FLAG_NAME, variant });
  return true;
};
export const resetExposure = () => seenExposure.clear();

// One-click send. Uses the same store a normal reply would use. On failure nothing is stored.
export const sendQuickReply = ({ ticket, replyId, agentId, msSincePageLoad = null, now = new Date(), track = defaultTrack, store = replyStore, failWith = null }) => {
  const common = { agent_id: agentId, ticket_id: ticket.id, flag_name: FLAG_NAME, variant: 'quick_reply', timestamp: now.toISOString() };
  track('ticket_quick_reply_clicked', { ...common, reply_id: replyId, ms_since_page_load: msSincePageLoad });
  try {
    const text = renderReply(replyId, ticket.customer);
    if (!text) throw new Error(`unknown quick reply: ${replyId}`);
    if (failWith) throw failWith;
    const existing = store.get(ticket.id) ?? [];
    const isFirst = existing.length === 0;
    store.set(ticket.id, [...existing, { author: agentId, text, repliedAt: now.toISOString(), via: 'quick_reply' }]);
    track('ticket_quick_reply_sent', { ...common, reply_id: replyId });
    if (isFirst) {
      const minutes = (now - new Date(ticket.createdAt)) / 60000;
      track('ticket_first_reply_sent', { ...common, via: 'quick_reply', minutes_since_ticket_created: Math.round(minutes), within_1h: minutes <= 60 });
    }
    return { ok: true };
  } catch (err) {
    track('ticket_quick_reply_failed', { ...common, reply_id: replyId, error: err.message });
    return { ok: false, error: err.message };
  }
};
