/**
 * GET /api/submissions/:id — get a single submission (admin only).
 * PATCH /api/submissions/:id — update payment status (admin only).
 * DELETE /api/submissions/:id — delete a submission (admin role only).
 */

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { requireAdmin, requireAdminRole } from '@/lib/auth';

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

// ---------------------------------------------------------------------------
// GET
// ---------------------------------------------------------------------------
export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const auth = await requireAdmin();
    if (auth instanceof Response) return auth;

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
    console.error('Error fetching submission:', error);
    return NextResponse.json({ error: 'Failed to fetch submission' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// PATCH
// ---------------------------------------------------------------------------
export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const auth = await requireAdmin();
    if (auth instanceof Response) return auth;

    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase service client not configured' }, { status: 500 });
    }

    const { paymentStatus } = (await req.json()) as { paymentStatus?: string };
    if (!paymentStatus || !['pending', 'accepted', 'denied'].includes(paymentStatus)) {
      return NextResponse.json({ error: 'Invalid paymentStatus' }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from('submissions')
      .update({ payment_status: paymentStatus })
      .eq('id', params.id)
      .select()
      .single();

    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    return NextResponse.json(toCamel(data));
  } catch (error) {
    if (error instanceof Response) return error;
    console.error('Error updating submission:', error);
    return NextResponse.json({ error: 'Failed to update submission' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// DELETE
// ---------------------------------------------------------------------------
export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const auth = await requireAdminRole();
    if (auth instanceof Response) return auth;

    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase service client not configured' }, { status: 500 });
    }

    const { data, error } = await supabaseAdmin
      .from('submissions')
      .delete()
      .eq('id', params.id)
      .select()
      .single();

    if (error) throw error;
    if (!data) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error('Error deleting submission:', error);
    return NextResponse.json({ error: 'Failed to delete submission' }, { status: 500 });
  }
}
