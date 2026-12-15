import type { APIRoute } from 'astro';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { getServiceClient } from '../../../lib/supabase';
import { logInvoiceActivity, sendPaymentReceiptEmail } from '../../../lib/invoices';

export const POST: APIRoute = async ({ request }) => {
  const secret = import.meta.env.PAYSTACK_SECRET_KEY;
  if (!secret) return new Response('Webhook not configured', { status: 503 });
  const rawBody = await request.text();
  const signature = request.headers.get('x-paystack-signature') ?? '';
  const expected = createHmac('sha512', secret).update(rawBody).digest('hex');
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (signatureBuffer.length !== expectedBuffer.length || !timingSafeEqual(signatureBuffer, expectedBuffer)) {
    return new Response('Invalid signature', { status: 401 });
  }
  let event: any;
  try { event = JSON.parse(rawBody); } catch { return new Response('Invalid payload', { status: 400 }); }
  const reference = String(event.data?.reference ?? '');
  const supabase = getServiceClient();
  const { error: eventError } = await supabase.from('payment_events').upsert({
    provider: 'paystack', event_type: String(event.event ?? 'unknown'), reference: reference || null, payload: event,
  }, { onConflict: 'provider,event_type,reference', ignoreDuplicates: true });
  if (eventError) console.error('Paystack event log failed:', eventError.message);
  if (event.event !== 'charge.success' || !reference) return new Response('OK', { status: 200 });

  const verifyResponse = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secret}` } });
  const verification = await verifyResponse.json();
  if (!verifyResponse.ok || !verification.status || verification.data?.status !== 'success' || verification.data?.currency !== 'NGN' || verification.data?.reference !== reference) return new Response('Payment not verified', { status: 400 });
  const { data: payment } = await supabase.from('invoice_payments').select('*, invoices(*)').eq('reference', reference).single();
  if (!payment?.invoices) return new Response('Payment reference not found', { status: 404 });
  const invoice = payment.invoices;
  if (!['pending', 'successful'].includes(payment.status)) return new Response('Payment reference is no longer payable', { status: 409 });
  if (Number(verification.data.amount) !== Number(invoice.total_kobo) || Number(payment.amount_kobo) !== Number(invoice.total_kobo)) return new Response('Amount mismatch', { status: 400 });
  if (invoice.status === 'cancelled') return new Response('Invoice cancelled', { status: 409 });
  if (invoice.status === 'paid' && payment.status === 'successful') {
    const { data: business } = await supabase.from('site_settings').select('business_name').eq('id', 1).maybeSingle();
    await sendPaymentReceiptEmail(supabase, payment, invoice, business?.business_name || 'Royalty Slice Cakes');
    await supabase.from('payment_events').update({ processed_at: new Date().toISOString() }).eq('provider', 'paystack').eq('event_type', event.event).eq('reference', reference);
    return new Response('OK', { status: 200 });
  }
  if (invoice.status === 'paid') return new Response('Invoice already paid by another payment', { status: 409 });
  const paidAt = verification.data.paid_at || new Date().toISOString();
  await supabase.from('invoice_payments').update({ status: 'successful', paid_at: paidAt, metadata: verification.data }).eq('id', payment.id);
  await supabase.from('invoices').update({ status: 'paid', paid_at: paidAt, updated_at: new Date().toISOString() }).eq('id', invoice.id);
  await supabase.from('orders').update({ payment_status: 'paid' }).eq('id', invoice.order_id);
  await logInvoiceActivity(supabase, invoice.id, 'paystack_payment_verified', 'Paystack webhook payment verified successfully.', null, { reference });
  const { data: business } = await supabase.from('site_settings').select('business_name').eq('id', 1).maybeSingle();
  await sendPaymentReceiptEmail(supabase, payment, invoice, business?.business_name || 'Royalty Slice Cakes');
  await supabase.from('payment_events').update({ processed_at: new Date().toISOString() }).eq('provider', 'paystack').eq('event_type', event.event).eq('reference', reference);
  return new Response('OK', { status: 200 });
};
