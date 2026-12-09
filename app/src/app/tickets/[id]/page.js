import { notFound } from 'next/navigation';
import { findTicket, formatDate } from '../../../lib/tickets.mjs';
import flags from '../../../config/flags.json';
import { QUICK_REPLIES, repliesFor, resolveVariant, showQuickReply, trackExposure } from '../../../lib/quick-reply.mjs';
import { quickReplyAction } from './actions.js';

// No agent auth in the demo app: the agent id comes from ?agent=, defaulting to a demo agent.
export default async function Ticket({ params, searchParams }) {
  const { id } = await params;
  const { flags: flagsParam, agent = 'agent-demo' } = await searchParams;
  const t = findTicket(id);
  if (!t) notFound();
  // Planted incident: turning on new_ticket_view (the 'bad deploy') makes every ticket page return 500.
  if (flags.new_ticket_view) return t.history.map((h) => <p key={h}>{h}</p>);

  const variant = resolveVariant({ flags, flagsParam, agentId: agent });
  const show = showQuickReply({ variant, ticket: t });
  // Exposure: control always, variant only when the quick-reply row is visible.
  if (variant === 'control' || show) trackExposure({ ticket: t, agentId: agent, variant });
  const replies = repliesFor(t.id);

  return (
    <article>
      <a href="/">← Back</a>
      <h1>{t.id}: {t.title}</h1>
      <p>Customer: {t.customer}</p>
      <p>Priority: {t.priority} · Status: {t.status}</p>
      <p>Opened: {formatDate(t.createdAt)}</p>
      {replies.length > 0 && (
        <section data-testid="replies">
          {replies.map((r) => (
            <p key={r.repliedAt}><strong>{r.author}</strong> ({r.repliedAt}): {r.text}</p>
          ))}
        </section>
      )}
      {show && (
        <section data-testid="quick-reply">
          <h2>Quick reply</h2>
          {QUICK_REPLIES.map((q) => (
            <form key={q.id} action={quickReplyAction} style={{ display: 'inline-block', marginRight: 8 }}>
              <input type="hidden" name="ticketId" value={t.id} />
              <input type="hidden" name="replyId" value={q.id} />
              <input type="hidden" name="agentId" value={agent} />
              <input type="hidden" name="loadedAt" value={Date.now()} />
              <button type="submit">{q.label}</button>
            </form>
          ))}
        </section>
      )}
    </article>
  );
}
