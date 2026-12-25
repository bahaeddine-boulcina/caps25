/**
 * POST /api/auth/login — verify admin credentials and establish a session.
 *
 * Sets an httpOnly session cookie (the token lives in Supabase `admin_sessions`),
 * so it works across Next.js serverless instances.
 */

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import {
  hashPassword,
  verifyPassword,
  createSession,
  setSessionCookie,
} from '@/lib/auth';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;

const loginAttemptStore = new Map<string, { count: number; resetTime: number }>();

function loginRateLimit(ip: string): boolean {
  const now = Date.now();
  let record = loginAttemptStore.get(ip);
  if (!record) {
    record = { count: 0, resetTime: now + LOGIN_WINDOW_MS };
    loginAttemptStore.set(ip, record);
  }
  if (now > record.resetTime) {
    record.count = 0;
    record.resetTime = now + LOGIN_WINDOW_MS;
  }
  record.count++;
  return record.count > LOGIN_MAX_ATTEMPTS;
}

function getIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'unknown';
}

export async function POST(req: Request) {
  try {
    const ip = getIp(req);
    if (loginRateLimit(ip)) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please try again later.' },
        { status: 429 },
      );
    }

    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Authentication service not configured' }, { status: 500 });
    }

    const { username, password } = (await req.json()) as { username?: string; password?: string };

    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password are required' }, { status: 400 });
    }

    const { data: admin, error } = await supabaseAdmin
      .from('admins')
      .select('id, username, password_hash, role')
      .eq('username', username)
      .maybeSingle();

    if (error || !admin) {
      // Never reveal which part was wrong — prevents username enumeration
      return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 });
    }

    if (!verifyPassword(password, admin.password_hash)) {
      // Never reveal which part was wrong — prevents username enumeration
      return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 });
    }

    // Create session + set httpOnly cookie
    const token = await createSession(admin.id);
    const response = NextResponse.json({
      success: true,
      username: admin.username,
      role: admin.role,
    });
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
