/**
 * GET /api/submissions/stats — counts by payment status (admin only).
 */

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { requireAdmin } from '@/lib/auth';

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth instanceof Response) return auth;

    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase service client not configured' }, { status: 500 });
    }

    const { data, error } = await supabaseAdmin
      .from('submissions')
      .select('payment_status');

    if (error) throw error;

    const stats = { total: 0, pending: 0, accepted: 0, denied: 0 };
    (data || []).forEach((row: any) => {
      stats.total += 1;
      if (row.payment_status === 'pending') stats.pending += 1;
      else if (row.payment_status === 'accepted') stats.accepted += 1;
      else if (row.payment_status === 'denied') stats.denied += 1;
    });

    return NextResponse.json(stats);
  } catch (error) {
    if (error instanceof Response) return error;
    console.error('Error fetching stats:', error);
    return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 });
  }
}
