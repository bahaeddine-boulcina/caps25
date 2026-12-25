/**
 * GET /api/submissions — list submissions with filters (admin only).
 * POST /api/submissions — kept for compatibility (creates a pending submission;
 *  payments now go through /api/payments/checkout).
 */

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { requireAdmin } from '@/lib/auth';
import crypto from 'crypto';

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
export async function GET(req: Request) {
  try {
    const auth = await requireAdmin();
    if (auth instanceof Response) return auth;

    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase service client not configured' }, { status: 500 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const search = searchParams.get('search');
    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') ?? '10', 10)));
    const skip = (page - 1) * limit;

    let query = supabaseAdmin.from('submissions').select('*', { count: 'exact' });

    if (status && ['pending', 'accepted', 'denied'].includes(status)) {
      query = query.eq('payment_status', status);
    }

    if (search) {
      const term = `%${search.toLowerCase()}%`;
      query = query.or(
        `first_name.ilike.${term},last_name.ilike.${term},date_of_birth.ilike.${term}`,
      );
    }

    const { data, error, count } = await query
      .order('submitted_at', { ascending: false })
      .range(skip, skip + limit - 1);

    if (error) throw error;

    const submissions = (data || []).map(toCamel);
    const total = count ?? 0;

    return NextResponse.json({
      submissions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error('Error fetching submissions:', error);
    return NextResponse.json({ error: 'Failed to fetch submissions' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST (compatibility — no longer requires payment proof; Chargily handles payment)
// ---------------------------------------------------------------------------
export async function POST(req: Request) {
  try {
    const auth = await requireAdmin();
    if (auth instanceof Response) return auth;

    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase service client not configured' }, { status: 500 });
    }

    const { firstName, lastName, dateOfBirth, email, phone } = (await req.json()) as {
      firstName?: string;
      lastName?: string;
      dateOfBirth?: string;
      email?: string;
      phone?: string;
    };

    if (!firstName || !lastName || !dateOfBirth) {
      return NextResponse.json({ error: 'Missing required fields: firstName, lastName, dateOfBirth' }, { status: 400 });
    }

    const nameRegex = /^[A-Za-zÀ-ÿ\u0600-\u06FF\s'-]{2,50}$/;
    if (!nameRegex.test(firstName.trim()) || !nameRegex.test(lastName.trim())) {
      return NextResponse.json({ error: 'Invalid name format' }, { status: 400 });
    }

    const dob = new Date(dateOfBirth);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (isNaN(dob.getTime()) || dob > today) {
      return NextResponse.json({ error: 'Date of birth must be a valid date in the past' }, { status: 400 });
    }

    const ageMs = today.getTime() - dob.getTime();
    const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
    if (ageYears < 18) {
      return NextResponse.json({ error: 'You must be at least 18 years old to subscribe' }, { status: 400 });
    }

    const existing = await supabaseAdmin
      .from('submissions')
      .select('id, payment_status')
      .eq('first_name', firstName.trim())
      .eq('last_name', lastName.trim())
      .eq('date_of_birth', dateOfBirth)
      .limit(1)
      .maybeSingle();

    if (existing.data && existing.data.payment_status === 'accepted') {
      return NextResponse.json(
        {
          error: 'A registration with this name and date of birth is already accepted.',
          existingId: existing.data.id,
        },
        { status: 409 },
      );
    }

    const id = crypto.randomUUID();

    // Auto-increment tshirt_number starting from 1
    const { data: maxTshirt } = await supabaseAdmin
      .from('submissions')
      .select('tshirt_number')
      .not('tshirt_number', 'is', null)
      .order('tshirt_number', { ascending: false })
      .limit(1)
      .maybeSingle();
    const tshirtNumber = (maxTshirt?.tshirt_number ?? 0) + 1;

    const { data, error } = await supabaseAdmin
      .from('submissions')
      .insert({
        id,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        date_of_birth: dateOfBirth,
        email: email || null,
        phone: phone || null,
        tshirt_number: tshirtNumber,
        payment_status: 'pending',
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json(toCamel(data), { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error('Error creating submission:', error);
    return NextResponse.json({ error: 'Failed to create submission' }, { status: 500 });
  }
}
