// Stand-in for real roles: Acme Desk has no users yet, so "lead/admin" means the request carries the
// secret ACME_DESK_ADMIN_KEY in the httpOnly cookie acme_admin. Fails closed when the env var is unset.
// Replace isAdmin() with a real session check when accounts exist.
import { createHash, timingSafeEqual } from 'node:crypto';

export const ADMIN_COOKIE = 'acme_admin';

const digest = (s) => createHash('sha256').update(String(s)).digest();

export const safeEqual = (a, b) => timingSafeEqual(digest(a), digest(b));

export const verifyAdminKey = (key, env = process.env) => {
  const expected = env.ACME_DESK_ADMIN_KEY;
  if (!expected || typeof key !== 'string' || !key) return false;
  return safeEqual(key, expected);
};

const readCookie = (header, name) => {
  for (const part of String(header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
};

// request: anything with headers.get('cookie'), such as a Request or next/headers headers().
export const isAdmin = (request, env = process.env) =>
  verifyAdminKey(readCookie(request?.headers?.get?.('cookie'), ADMIN_COOKIE), env);

export const adminCookieHeader = (key, env = process.env) =>
  `${ADMIN_COOKIE}=${encodeURIComponent(key)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800${env.NODE_ENV === 'production' ? '; Secure' : ''}`;
