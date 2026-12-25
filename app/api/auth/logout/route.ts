/**
 * POST /api/auth/logout — destroy the current admin session.
 */

import { NextResponse } from 'next/server';
import { getSessionToken, destroyServerSession, clearSessionCookie } from '@/lib/auth';

export async function POST() {
  const token = await getSessionToken();
  await destroyServerSession(token);
  const response = NextResponse.json({ success: true });
  clearSessionCookie(response);
  return response;
}
