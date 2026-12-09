import { adminCookieHeader, verifyAdminKey } from '../../../../lib/auth.mjs';

// Sets the admin cookie from the "Admin key" form on the settings page.
export async function POST(request) {
  const form = await request.formData();
  const key = form.get('key');
  const headers = { Location: '/settings/integrations' };
  if (verifyAdminKey(typeof key === 'string' ? key : '')) headers['Set-Cookie'] = adminCookieHeader(key);
  else headers.Location += '?error=invalid_key';
  return new Response(null, { status: 303, headers });
}
