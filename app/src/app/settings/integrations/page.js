import { headers } from 'next/headers';
import { isAdmin } from '../../../lib/auth.mjs';
import { getSlackSettings } from '../../../integrations/slack/index.mjs';
import SlackTile from './SlackTile.js';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Integrations · Acme Desk' };

export default async function IntegrationsSettings({ searchParams }) {
  const { error } = await searchParams;
  const admin = isAdmin({ headers: await headers() });
  return (
    <section>
      <h1>Integrations</h1>
      {admin ? (
        <SlackTile initial={await getSlackSettings().getStatus()} />
      ) : (
        <form className="tile" method="post" action="/api/admin/session">
          <h2>Admin key</h2>
          <p className="meta">Integration settings are for support leads and admins. Enter the admin key to continue.</p>
          {error ? <p className="tile-error">That key was not accepted.</p> : null}
          <div className="search">
            <input name="key" type="password" autoComplete="off" placeholder="Admin key" />
            <button type="submit" className="btn">Continue</button>
          </div>
        </form>
      )}
    </section>
  );
}
