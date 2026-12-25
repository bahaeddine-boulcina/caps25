/**
 * GET /api/auth/verify — verify the current admin session.
 */

import { NextResponse } from 'next/server';
import { getCurrentAdmin } from '@/lib/auth';

export async function GET() {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) {
      return NextResponse.json({ error: 'No token provided' }, { status: 401 });
    }
    return NextResponse.json({ valid: true, username: admin.username, role: admin.role });
  } catch {
    return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
  }
}
