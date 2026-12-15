import type { APIRoute } from 'astro';
import { getServiceClient } from '../../../lib/supabase';
import { logInvoiceActivity, sendPaymentReceiptEmail } from '../../../lib/invoices';

async function verifyAndRecord(reference: string) {
  const secret = import.meta.env.PAYSTACK_SECRET_KEY;
  if (!secret) return { ok: false, error: 'Payment verification is not configured.' };
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${secret}` } });
  const result = await response.json();
  if (!response.ok || !result.status || result.data?.status !== 'success' || result.data?.currency !== 'NGN' || result.data?.reference !== reference) return { ok: false, error: 'Payment has not been confirmed yet.' };
  const supabase = getServiceClient();
  const { data: payment } = await supabase.from('invoice_payments').select('*, invoices(*)').eq('reference', reference).single();
  if (!payment?.invoices) return { ok: false, error: 'Payment reference was not found.' };
  const invoice = payment.invoices;
  if (!['pending', 'successful'].includes(payment.status)) return { ok: false, error: 'This payment reference is no longer payable.' };
  if (Number(result.data.amount) !== Number(invoice.total_kobo) || Number(payment.amount_kobo) !== Number(invoice.total_kobo)) return { ok: false, error: 'The verified amount does not match this invoice.' };
  if (invoice.status === 'cancelled') return { ok: false, error: 'This invoice has been cancelled.' };
  if (invoice.status === 'paid' && payment.status === 'successful') {
    const { data: business } = await supabase.from('site_settings').select('business_name').eq('id', 1).maybeSingle();
    await sendPaymentReceiptEmail(supabase, payment, invoice, business?.business_name || 'Royalty Slice Cakes');
    return { ok: true };
  }
  if (invoice.status === 'paid') return { ok: false, error: 'This invoice has already been paid. Please contact the bakery if you believe another payment was charged.' };
  await supabase.from('invoice_payments').update({ status: 'successful', paid_at: result.data.paid_at || new Date().toISOString(), metadata: result.data }).eq('id', payment.id);
  await supabase.from('invoices').update({ status: 'paid', paid_at: result.data.paid_at || new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', invoice.id);
  await supabase.from('orders').update({ payment_status: 'paid' }).eq('id', invoice.order_id);
  await logInvoiceActivity(supabase, invoice.id, 'paystack_payment_verified', 'Paystack payment verified successfully.', null, { reference });
  const { data: business } = await supabase.from('site_settings').select('business_name').eq('id', 1).maybeSingle();
  await sendPaymentReceiptEmail(supabase, payment, invoice, business?.business_name || 'Royalty Slice Cakes');
  return { ok: true };
}

export const GET: APIRoute = async ({ url }) => {
  const reference = url.searchParams.get('reference')?.trim() ?? '';
  if (!reference) return Response.json({ error: 'Payment reference is required.' }, { status: 400 });
  const result = await verifyAndRecord(reference);
  return Response.json(result, { status: result.ok ? 200 : 409 });
};
