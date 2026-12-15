import type { APIRoute } from 'astro';
import { getServiceClient } from '../../../lib/supabase';

export const POST: APIRoute = async ({ request }) => {
  const secret = import.meta.env.PAYSTACK_SECRET_KEY;
  if (!secret) return Response.json({ error: 'Online payments are not configured yet.' }, { status: 503 });
  let body: any;
  try { body = await request.json(); } catch { return Response.json({ error: 'Invalid payment request.' }, { status: 400 }); }
  const token = String(body.token ?? '').trim();
  const supabase = getServiceClient();
  const { data: invoice, error } = await supabase.from('invoices').select('*').eq('public_token', token).single();
  if (error || !invoice) return Response.json({ error: 'Invoice not found.' }, { status: 404 });
  if (invoice.status === 'paid') return Response.json({ error: 'This invoice has already been paid.' }, { status: 409 });
  if (invoice.status === 'cancelled') return Response.json({ error: 'This invoice is no longer payable.' }, { status: 409 });
  if (invoice.due_at && new Date(invoice.due_at).getTime() < Date.now()) return Response.json({ error: 'This invoice has expired. Please contact the bakery.' }, { status: 409 });
  const { data: existingPayments } = await supabase.from('invoice_payments').select('id').eq('invoice_id', invoice.id).eq('status', 'successful').limit(1);
  if (existingPayments?.length) return Response.json({ error: 'A payment has already been recorded for this invoice.' }, { status: 409 });

  // Reuse an existing Paystack checkout session to avoid opening multiple chargeable sessions for one invoice.
  const { data: pendingPayment } = await supabase
    .from('invoice_payments')
    .select('metadata')
    .eq('invoice_id', invoice.id)
    .eq('method', 'paystack')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const existingAuthorizationUrl = pendingPayment?.metadata?.authorization_url;
  if (existingAuthorizationUrl) return Response.json({ authorizationUrl: existingAuthorizationUrl });
  if (pendingPayment) return Response.json({ error: 'A payment session is already pending for this invoice. Please refresh the invoice or contact the bakery before trying again.' }, { status: 409 });
  if (!invoice.customer_email) return Response.json({ error: 'Please contact the bakery to update the email address on this invoice before paying online.' }, { status: 400 });
  const siteUrl = (import.meta.env.PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/$/, '');
  const response = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: invoice.customer_email,
      amount: Number(invoice.total_kobo),
      currency: 'NGN',
      callback_url: `${siteUrl}/invoice/${invoice.public_token}?payment=return`,
      reference: `RSC-${crypto.randomUUID().replace(/-/g, '').slice(0, 20).toUpperCase()}`,
      metadata: { invoice_id: invoice.id, invoice_number: invoice.invoice_number, custom_fields: [{ display_name: 'Invoice', variable_name: 'invoice_number', value: invoice.invoice_number }] },
    }),
  });
  const result = await response.json();
  if (!response.ok || !result.status || !result.data?.authorization_url) {
    console.error('Paystack initialization failed:', result.message);
    return Response.json({ error: 'Paystack could not initialize this payment. Please try again.' }, { status: 502 });
  }
  const { error: paymentRecordError } = await supabase.from('invoice_payments').insert({
    invoice_id: invoice.id, method: 'paystack', amount_kobo: invoice.total_kobo,
    status: 'pending', reference: result.data.reference, recorded_by_type: 'paystack',
    metadata: { authorization_code: result.data.access_code, authorization_url: result.data.authorization_url },
  });
  if (paymentRecordError) {
    console.error('Could not save Paystack payment reference:', paymentRecordError.message);
    return Response.json({ error: 'We could not prepare this payment safely. Please try again.' }, { status: 500 });
  }
  return Response.json({ authorizationUrl: result.data.authorization_url });
};
