/**
 * Chargily webhook — handles payment status updates.
 *
 * Chargily POSTs events such as 'payment.paid', 'payment.failed',
 * 'checkout.completed', 'checkout.failed'. We locate the submission by
 * chargily_checkout_id and flip payment_status to 'accepted' or 'denied'.
 * Returns 200 to acknowledge receipt (so Chargily stops retrying).
 */

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

export async function POST(req: Request) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase service client not configured' }, { status: 500 });
    }

    const body = await req.json();
    const { event, data } = body || {};

    const checkoutId = data?.checkout_id || data?.id;
    const paymentId = data?.payment_id || data?.id;
    const paymentStatus = data?.status || data?.payment_status;
    const paymentMethod = data?.payment_method || data?.method;
    const failureReason = data?.failure_reason || data?.failure_reason_text || data?.error_message;
    // Chargily may send customer details in the webhook
    const customerEmail = data?.customer_email || data?.email || data?.customer?.email;
    const customerPhone = data?.customer_phone || data?.phone || data?.customer?.phone;

    if (!checkoutId) {
      return NextResponse.json({ error: 'Missing checkout_id' }, { status: 400 });
    }

    // Find the submission by Chargily checkout ID
    const { data: submission, error } = await supabaseAdmin
      .from('submissions')
      .select('id, payment_status')
      .eq('chargily_checkout_id', checkoutId)
      .maybeSingle();

    if (error) {
      console.error('Chargily webhook lookup error:', error);
      return NextResponse.json({ error: 'Lookup failed' }, { status: 500 });
    }

    if (!submission) {
      console.warn(`Chargily webhook: no submission found for checkout ${checkoutId}`);
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    // Determine new status based on Chargily event
    let newStatus: 'accepted' | 'denied' | null = null;
    if (paymentStatus === 'paid' || event === 'payment.paid' || event === 'checkout.completed') {
      newStatus = 'accepted';
    } else if (paymentStatus === 'failed' || event === 'payment.failed' || event === 'checkout.failed') {
      newStatus = 'denied';
    } else {
      // Unknown status — acknowledge but ignore
      return NextResponse.json({ received: true });
    }

    // Only update if status is changing
    if (submission.payment_status === newStatus) {
      return NextResponse.json({ received: true, status: newStatus });
    }

    // Task: Only accepted submissions get a t-shirt number (auto-incremented).
    // Pending/denied submissions keep tshirt_number = null.
    let tshirtNumber: number | null = null;

    if (newStatus === 'accepted') {
      // Find the highest t-shirt number among accepted submissions
      const { data: maxTshirt } = await supabaseAdmin
        .from('submissions')
        .select('tshirt_number')
        .eq('payment_status', 'accepted')
        .not('tshirt_number', 'is', null)
        .order('tshirt_number', { ascending: false })
        .limit(1)
        .maybeSingle();
      tshirtNumber = (maxTshirt?.tshirt_number ?? 0) + 1;
    }

    const updatePayload: any = {
      payment_status: newStatus,
      chargily_payment_id: paymentId,
      chargily_paid_at: new Date().toISOString(),
      tshirt_number: tshirtNumber,
    };

    if (paymentMethod) {
      updatePayload.payment_method = paymentMethod;
    }

    if (failureReason) {
      updatePayload.failure_reason = failureReason;
    }

    if (customerEmail) {
      updatePayload.email = customerEmail;
    }

    if (customerPhone) {
      updatePayload.phone = customerPhone;
    }

    const { error: updateError } = await supabaseAdmin
      .from('submissions')
      .update(updatePayload)
      .eq('chargily_checkout_id', checkoutId);

    if (updateError) {
      console.error('Chargily webhook update error:', updateError);
      return NextResponse.json({ error: 'Update failed' }, { status: 500 });
    }

    console.log(
      `💰 Chargily webhook: submission ${submission.id} updated to ${newStatus} (checkout ${checkoutId})`,
    );

    return NextResponse.json({ received: true, status: newStatus });
  } catch (error) {
    console.error('Chargily webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
