import { tickets, openCount, search, byPriority, formatDate } from '../lib/tickets.mjs';

export default async function Home({ searchParams }) {
  const { q = '' } = await searchParams;
  const list = byPriority(q ? search(tickets, q) : tickets);
  return (
    <section>
      <h1>
        Inbox <span className="badge" data-testid="open-count">{openCount(tickets)} open</span>
      </h1>
      <form className="search">
        <input name="q" defaultValue={q} placeholder="Search tickets" />
        {/* BUG (planted, issue #5): the button text is the same color as its background. */}
        <button type="submit" className="btn-search">Search</button>
      </form>
      <ul className="tickets">
        {list.map((t) => (
          <li key={t.id} className={`ticket ${t.priority}`}>
            <a href={`/tickets/${t.id}`}>{t.id} · {t.title}</a>
            <span className="meta">{t.customer} · {t.priority} · {t.status} · {formatDate(t.createdAt)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
