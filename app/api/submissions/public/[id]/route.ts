/**
 * GET /api/submissions/public/:id — get limited submission info (public, no auth).
 * Used by success/failure pages to show payment details to the user.
 * Only returns non-sensitive fields the user already knows.
 */

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

function toCamel(row: any) {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    dateOfBirth: row.date_of_birth,
    submittedAt: row.submitted_at,
    paymentStatus: row.payment_status,
    chargilyPaymentId: row.chargily_payment_id,
    chargilyAmount: row.chargily_amount,
    paymentMethod: row.payment_method,
    failureReason: row.failure_reason,
    email: row.email,
    phone: row.phone,
    tshirtNumber: row.tshirt_number,
  };
}

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase service client not configured' }, { status: 500 });
    }

    const { data, error } = await supabaseAdmin
      .from('submissions')
      .select('*')
      .eq('id', params.id)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    return NextResponse.json(toCamel(data));
  } catch (error) {
    if (error instanceof Response) return error;
    console.error('Error fetching public submission:', error);
    return NextResponse.json({ error: 'Failed to fetch submission' }, { status: 500 });
  }
}
