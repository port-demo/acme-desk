import { notFound } from 'next/navigation';
import { findTicket, formatDate } from '../../../lib/tickets.mjs';
import flags from '../../../config/flags.json';

export default async function Ticket({ params }) {
  const { id } = await params;
  const t = findTicket(id);
  if (!t) notFound();
  // Planted incident: turning on new_ticket_view (the 'bad deploy') makes every ticket page return 500.
  if (flags.new_ticket_view) return t.history.map((h) => <p key={h}>{h}</p>);
  return (
    <article>
      <a href="/">← Back</a>
      <h1>{t.id}: {t.title}</h1>
      <p>Customer: {t.customer}</p>
      <p>Priority: {t.priority} · Status: {t.status}</p>
      <p>Opened: {formatDate(t.createdAt)}</p>
    </article>
  );
}
