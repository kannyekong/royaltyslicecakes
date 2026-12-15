import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../../../lib/supabase';
import { logInvoiceActivity, nairaToKobo, sendPaymentReceiptEmail } from '../../../../../lib/invoices';

/** Record a full, manually received payment with an administrator audit trail. */
export const POST: APIRoute = async (context) => {
  const admin = await requireAdmin(context);
  if (!admin) return new Response('Unauthorized', { status: 401 });
  const invoiceId = context.params.id ?? '';
  let body: any;
  try { body = await context.request.json(); } catch { return Response.json({ error: 'Invalid payment details.' }, { status: 400 }); }
  const method = String(body.method ?? '');
  if (!['bank_transfer','cash','pos','other'].includes(method)) return Response.json({ error: 'Select a valid payment method.' }, { status: 400 });
  const amountKobo = nairaToKobo(body.amount);
  if (amountKobo === null) return Response.json({ error: 'Enter a valid payment amount.' }, { status: 400 });
  const supabase = getServiceClient();
  const { data: invoice, error } = await supabase.from('invoices').select('*').eq('id', invoiceId).single();
  if (error || !invoice) return Response.json({ error: 'Invoice not found.' }, { status: 404 });
  if (invoice.status === 'paid') return Response.json({ error: 'This invoice is already marked as paid.' }, { status: 409 });
  if (invoice.status === 'cancelled') return Response.json({ error: 'Cancelled invoices cannot be paid.' }, { status: 409 });
  if (amountKobo !== Number(invoice.total_kobo)) return Response.json({ error: 'Manual payment must equal the full invoice total. Partial payments are not supported.' }, { status: 400 });
  const reference = String(body.reference ?? '').trim() || `MANUAL-${crypto.randomUUID()}`;
  const parsedPaidAt = body.paidAt ? new Date(body.paidAt) : new Date();
  if (Number.isNaN(parsedPaidAt.getTime())) return Response.json({ error: 'Enter a valid payment date.' }, { status: 400 });
  const paidAt = parsedPaidAt.toISOString();
  const { data: savedPayment, error: paymentError } = await supabase.from('invoice_payments').insert({
    invoice_id: invoiceId, method, amount_kobo: amountKobo, status: 'successful',
    reference, paid_at: paidAt, recorded_by: admin.id, recorded_by_type: 'admin',
    note: String(body.note ?? '').trim().slice(0, 1000) || null,
  }).select('*').single();
  if (paymentError) return Response.json({ error: 'Could not record this payment. Check that the reference has not already been used.' }, { status: 500 });
  const { error: updateError } = await supabase.from('invoices').update({ status: 'paid', paid_at: paidAt, updated_at: new Date().toISOString() }).eq('id', invoiceId);
  await supabase.from('orders').update({ payment_status: 'paid' }).eq('id', invoice.order_id);
  if (updateError) return Response.json({ error: 'Payment was recorded, but invoice status could not be updated. Please contact support.' }, { status: 500 });
  await logInvoiceActivity(supabase, invoiceId, 'manual_payment_confirmed', 'Administrator confirmed full payment.', admin.id, { method, amount_kobo: amountKobo, reference });
  const { data: business } = await supabase.from('site_settings').select('business_name').eq('id', 1).maybeSingle();
  await sendPaymentReceiptEmail(supabase, savedPayment, { ...invoice, customer_email: invoice.customer_email }, business?.business_name || 'Royalty Slice Cakes');
  return Response.json({ ok: true });
};
