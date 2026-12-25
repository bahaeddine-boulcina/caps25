/**
 * Auth helpers for the Trek Marathon admin panel.
 *
 * - Password hashing: pbkdf2 (100k iterations + pepper), same scheme as the
 *   original Node/Express backend so the security model is unchanged.
 * - Sessions: a random token stored in Supabase (`admin_sessions`) and sent to
 *   the browser in an httpOnly cookie. Works across Next.js serverless
 *   instances because session state lives in the database, not in memory.
 * - Cookies are set via `Set-Cookie` headers on the response (not the
 *   `cookies()` mutable API), which works cleanly in Next.js route handlers.
 */

import { cookies } from 'next/headers';
import { supabaseAdmin } from './supabase';
import crypto from 'crypto';

const PBKDF2_ITERATIONS = 100_000;
const PBKDF2_KEY_LEN = 64;
const PBKDF2_SALT_LEN = 16;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const COOKIE_NAME = 'trek_admin_session';

function getPepper(): string {
  const pepper = process.env.SESSION_SECRET || '';
  if (process.env.NODE_ENV === 'production' && !pepper) {
    throw new Error('SESSION_SECRET must be set in production');
  }
  return pepper;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(PBKDF2_SALT_LEN).toString('hex');
  const derived = crypto.pbkdf2Sync(
    password + getPepper(),
    salt,
    PBKDF2_ITERATIONS,
    PBKDF2_KEY_LEN,
    'sha256',
  );
  return `pbkdf2:${salt}:${PBKDF2_ITERATIONS}:${derived.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = String(stored).split(':');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const [, salt, iterations, key] = parts;
  const derived = crypto.pbkdf2Sync(
    password + getPepper(),
    salt,
    parseInt(iterations, 10),
    PBKDF2_KEY_LEN,
    'sha256',
  );
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), derived);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Build a `Set-Cookie` header value for the session token. */
function sessionCookieValue(token: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === 'production';
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

/** Append a session `Set-Cookie` header to a response. */
export function setSessionCookie(response: Response, token: string): void {
  response.headers.append(
    'Set-Cookie',
    sessionCookieValue(token, 60 * 60 * 24),
  );
}

/** Append a clearing `Set-Cookie` header to a response (logout). */
export function clearSessionCookie(response: Response): void {
  response.headers.append('Set-Cookie', sessionCookieValue('', 0));
}

/** Read the session token from the httpOnly cookie. */
export async function getSessionToken(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME);
  return typeof token === 'string' ? token : null;
}

/** Verify the current request's session. Returns { admin } or null. */
export async function getCurrentAdmin(): Promise<{ id: string; username: string; role: string } | null> {
  const token = await getSessionToken();
  if (!token || !supabaseAdmin) return null;

  const tokenHash = hashToken(token);
  const now = new Date().toISOString();

  const { data, error } = await supabaseAdmin
    .from('admin_sessions')
    .select('admin_id, token_hash, expires_at')
    .eq('token_hash', tokenHash)
    .gt('expires_at', now)
    .maybeSingle();

  if (error || !data) return null;

  const { data: admin, error: adminError } = await supabaseAdmin
    .from('admins')
    .select('id, username, role')
    .eq('id', data.admin_id)
    .maybeSingle();

  if (adminError || !admin) return null;

  return { id: admin.id, username: admin.username, role: admin.role };
}

type Admin = { id: string; username: string; role: string };

/** Require a valid admin session. Returns the admin, or a 401 Response if missing/invalid. */
export async function requireAdmin(): Promise<Admin | Response> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return new Response(JSON.stringify({ error: 'Authentication required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return admin;
}

/** Require the 'admin' role (not manager). */
export async function requireAdminRole(): Promise<Admin | Response> {
  const admin = await requireAdmin();
  if (admin instanceof Response) return admin;
  if (admin.role !== 'admin') {
    return new Response(JSON.stringify({ error: 'Admin role required' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return admin;
}

/** Create a session row in Supabase. Returns the raw token (caller sets cookie). */
export async function createSession(adminId: string): Promise<string> {
  if (!supabaseAdmin) throw new Error('Supabase service client not configured');
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  const { error } = await supabaseAdmin.from('admin_sessions').insert({
    admin_id: adminId,
    token_hash: tokenHash,
    expires_at: expiresAt,
  });
  if (error) throw error;

  return token;
}

/** Destroy the current server-side session row. */
export async function destroyServerSession(token: string | null): Promise<void> {
  if (!token || !supabaseAdmin) return;
  await supabaseAdmin.from('admin_sessions').delete().eq('token_hash', hashToken(token));
}
