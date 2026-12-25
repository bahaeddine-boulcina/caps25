/**
 * GET /api/health — health check.
 */

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function GET() {
  const timestamp = new Date().toISOString();
  let database = 'disconnected';

  try {
    if (supabaseAdmin) {
      await supabaseAdmin.from('submissions').select('id').limit(1);
      database = 'connected';
    }
  } catch {
    database = 'disconnected';
  }

  return NextResponse.json({ status: 'ok', timestamp, database });
}
