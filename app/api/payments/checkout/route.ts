/**
 * Chargily (Edahabia) checkout creation — public route.
 *
 * Creates a Chargily checkout session, stores the submission as 'pending'
 * with the Chargily checkout id, and returns the checkout URL to redirect
 * the payer to. The Chargily webhook (/api/webhooks/chargily) later updates
 * the submission's payment_status to 'accepted' or 'denied'.
 */

import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabaseAdmin } from '@/lib/supabase';
import { hashPassword, verifyPassword } from '@/lib/auth';

// ---------------------------------------------------------------------------
// Chargily configuration
// ---------------------------------------------------------------------------
// Chargily Pay API key — use your secret key for checkout creation
const CHARGILY_API_KEY = process.env.CHARGILY_API_KEY || '';
// Correct Chargily Pay API base URL per https://dev.chargily.com/pay-v2/ docs.
// Test: https://pay.chargily.net/test/api/v2
// Live: https://pay.chargily.net/api/v2 (set via CHARGILY_API_BASE env var)
const CHARGILY_API_BASE = process.env.CHARGILY_API_BASE || 'https://pay.chargily.net/test/api/v2';
const CHARGILY_PRICE_ID = process.env.CHARGILY_PRICE_ID || '';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// ---------------------------------------------------------------------------
// Rate limiting (in-memory, same approach as the original Express server)
// ---------------------------------------------------------------------------
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 30;

function rateLimit(ip: string): boolean {
  const now = Date.now();
  let record = rateLimitStore.get(ip);
  if (!record) {
    record = { count: 0, resetTime: now + RATE_LIMIT_WINDOW_MS };
    rateLimitStore.set(ip, record);
  }
  if (now > record.resetTime) {
    record.count = 0;
    record.resetTime = now + RATE_LIMIT_WINDOW_MS;
  }
  record.count++;
  return record.count > RATE_LIMIT_MAX_REQUESTS;
}

function getIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'unknown';
}

// ---------------------------------------------------------------------------
// Validation helpers (mirror the original server-side validation)
// ---------------------------------------------------------------------------
const nameRegex = /^[A-Za-zÀ-ÿ\u0600-\u06FF\s'-]{2,50}$/;

function parseDob(value: string | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return d;
}

// ---------------------------------------------------------------------------
// Chargily helper: create checkout session
// ---------------------------------------------------------------------------
async function createChargilyCheckout({ firstName, lastName, dateOfBirth, amount, successUrl, failureUrl, locale }: {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  amount: number;
  successUrl: string;
  failureUrl: string;
  locale: string;
}) {
  if (!CHARGILY_API_KEY) throw new Error('Chargily API key not configured');
  if (!CHARGILY_PRICE_ID) throw new Error('Chargily price ID not configured');

  const response = await fetch(`${CHARGILY_API_BASE}/checkouts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${CHARGILY_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      items: [
        {
          price: CHARGILY_PRICE_ID,
          quantity: 1,
        },
      ],
      success_url: successUrl,
      failure_url: failureUrl,
      payment_method: 'edahabia',
      locale,
      metadata: {
        first_name: firstName,
        last_name: lastName,
        date_of_birth: dateOfBirth,
      },
    }),
  });

  const responseText = await response.text();
  let data: any;
  try {
    data = JSON.parse(responseText);
  } catch {
    const isHtml = responseText.trim().startsWith('<!DOCTYPE') || responseText.trim().startsWith('<html');
    if (isHtml) {
      throw new Error(
        `Chargily API returned HTML instead of JSON (HTTP ${response.status}). Called ${CHARGILY_API_BASE}/checkouts — check CHARGILY_API_BASE env var (current: ${CHARGILY_API_BASE}).`,
      );
    }
    throw new Error(
      `Chargily API returned unexpected response (HTTP ${response.status}): ${responseText.substring(0, 200)}`,
    );
  }

  if (!response.ok || !data.id) {
    throw new Error(data.error || data.message || `Chargily API error (HTTP ${response.status})`);
  }

  return data;
}

// ---------------------------------------------------------------------------
// POST /api/payments/checkout
// ---------------------------------------------------------------------------
export async function POST(req: Request) {
  try {
    const ip = getIp(req);
    if (rateLimit(ip)) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429, headers: { 'Retry-After': '60' } },
      );
    }

    if (!supabaseAdmin) {
      return NextResponse.json(
        { error: 'Supabase service client not configured' },
        { status: 500 },
      );
    }

    if (!CHARGILY_API_KEY) {
      return NextResponse.json(
        { error: 'Chargily API key not configured on server' },
        { status: 500 },
      );
    }
    if (!CHARGILY_PRICE_ID) {
      return NextResponse.json(
        { error: 'Chargily price ID not configured on server' },
        { status: 500 },
      );
    }

    const body = (await req.json()) as {
      firstName?: string;
      lastName?: string;
      dateOfBirth?: string;
      amount?: number;
      lang?: string;
      email?: string;
      phone?: string;
    };
    const { firstName, lastName, dateOfBirth, amount, lang, email, phone } = body;

    if (!firstName || !lastName || !dateOfBirth) {
      return NextResponse.json(
        { error: 'Missing required fields: firstName, lastName, dateOfBirth' },
        { status: 400 },
      );
    }

    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    if (!nameRegex.test(trimmedFirst) || !nameRegex.test(trimmedLast)) {
      return NextResponse.json({ error: 'Invalid name format' }, { status: 400 });
    }

    const dob = parseDob(dateOfBirth);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!dob || dob > today) {
      return NextResponse.json(
        { error: 'Date of birth must be a valid date in the past' },
        { status: 400 },
      );
    }

    // Task 4: Minimum age 18+
    const ageMs = today.getTime() - dob.getTime();
    const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
    if (ageYears < 18) {
      return NextResponse.json(
        { error: 'You must be at least 18 years old to subscribe' },
        { status: 400 },
      );
    }

    // Static price: 2000 DZD
    const amountNum = 2000;

    // Determine locale for Chargily based on website language
    const locale = lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr' : 'en';

    // Check for duplicate (same name + DOB, regardless of payment status)
    const existing = await supabaseAdmin
      .from('submissions')
      .select('id, payment_status, chargily_checkout_id, tshirt_number')
      .eq('first_name', trimmedFirst)
      .eq('last_name', trimmedLast)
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

    if (existing.data && existing.data.chargily_checkout_id) {
      // Pending registration already exists with a checkout — ask user to complete payment
      return NextResponse.json({
        submissionId: existing.data.id,
        checkoutUrl: null,
        message: 'A pending registration already exists. Please complete the payment.',
      });
    }

    // Generate submission ID first so we can pass it in success/failure URLs
    const id = crypto.randomUUID();
    const now = new Date();

    // Task 8: Auto-increment tshirt_number starting from 1
    const { data: maxTshirt } = await supabaseAdmin
      .from('submissions')
      .select('tshirt_number')
      .not('tshirt_number', 'is', null)
      .order('tshirt_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    const tshirtNumber = (maxTshirt?.tshirt_number ?? 0) + 1;

    // Build success/failure URLs with submission_id so the return pages can show details
    const successUrl = `${APP_URL}/success?submission_id=${id}`;
    const failureUrl = `${APP_URL}/failure?submission_id=${id}`;

    // Create submission as pending with email, phone, tshirt_number
    const { error: insertError } = await supabaseAdmin.from('submissions').insert({
      id,
      first_name: trimmedFirst,
      last_name: trimmedLast,
      date_of_birth: dateOfBirth,
      submitted_at: now.toISOString(),
      payment_status: 'pending',
      chargily_amount: amountNum,
      email: email || null,
      phone: phone || null,
      tshirt_number: tshirtNumber,
    });

    if (insertError) {
      console.error('Insert submission error:', insertError);
      return NextResponse.json(
        { error: 'Failed to create payment session', details: insertError.message },
        { status: 500 },
      );
    }

    // Diagnostics: confirm key is present (masked) and which base URL is used
    const keyPrefix = CHARGILY_API_KEY.substring(0, 8);
    console.log(
      `[Chargily] API key present: ${CHARGILY_API_KEY.length > 0}, prefix: ${keyPrefix}..., base: ${CHARGILY_API_BASE}, locale: ${locale}`,
    );

    // Create Chargily checkout session with submission-aware URLs and locale
    let chargilyData: any;
    try {
      chargilyData = await createChargilyCheckout({
        firstName: trimmedFirst,
        lastName: trimmedLast,
        dateOfBirth,
        amount: amountNum,
        successUrl,
        failureUrl,
        locale,
      });
    } catch (err) {
      console.error('Chargily checkout error:', err);
      // Submission already created as pending — leave it for webhook or admin to resolve
      return NextResponse.json(
        {
          error: 'Failed to create payment session',
          details: (err as Error).message,
        },
        { status: 500 },
      );
    }

    // Update submission with Chargily checkout ID
    const { error: updateError } = await supabaseAdmin
      .from('submissions')
      .update({ chargily_checkout_id: chargilyData.id })
      .eq('id', id);

    if (updateError) {
      console.error('Update submission checkout ID error:', updateError);
      return NextResponse.json(
        { error: 'Failed to create payment session', details: updateError.message },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        submissionId: id,
        checkoutUrl: chargilyData.checkout_url || chargilyData.url,
        submission: {
          id,
          firstName: trimmedFirst,
          lastName: trimmedLast,
          dateOfBirth,
          submittedAt: now.toISOString(),
          paymentStatus: 'pending',
          chargilyCheckoutId: chargilyData.id,
          email,
          phone,
          tshirtNumber,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('Error creating checkout:', error);
    return NextResponse.json(
      { error: 'Failed to create payment session', details: (error as Error).message },
      { status: 500 },
    );
  }
}
