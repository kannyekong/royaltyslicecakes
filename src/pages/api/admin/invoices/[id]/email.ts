import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../../../lib/supabase';
import { logInvoiceActivity, sendInvoiceEmail } from '../../../../../lib/invoices';

/** Resend an invoice payment link to the customer's saved email address. */
export const POST: APIRoute = async (context) => {
  const admin = await requireAdmin(context);
  if (!admin) return new Response('Unauthorized', { status: 401 });
  const supabase = getServiceClient();
  const { data: invoice, error } = await supabase.from('invoices').select('*, invoice_items(*)').eq('id', context.params.id).single();
  if (error || !invoice) return Response.json({ error: 'Invoice not found.' }, { status: 404 });
  const { data: settings } = await supabase.from('site_settings').select('business_name').eq('id', 1).maybeSingle();
  const result = await sendInvoiceEmail(invoice, invoice.invoice_items ?? [], settings ?? {});
  await supabase.from('invoices').update({ email_status: result.status, email_error: result.error }).eq('id', invoice.id);
  await logInvoiceActivity(supabase, invoice.id, 'email_attempted', 'Invoice email send attempted.', admin.id, { status: result.status });
  if (result.status !== 'sent') return Response.json({ error: result.status === 'not_configured' ? 'Email delivery is not configured yet.' : result.error || 'Could not send invoice email.' }, { status: 503 });
  return Response.json({ ok: true });
};
