import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../lib/supabase';
import { calculateInvoiceTotals, logInvoiceActivity, makeInvoiceNumber, nairaToKobo, sendInvoiceEmail } from '../../../lib/invoices';

export const GET: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) return new Response('Unauthorized', { status: 401 });
  const supabase = getServiceClient();
  const { data, error } = await supabase.from('invoices').select('*, invoice_items(*)').order('created_at', { ascending: false }).limit(200);
  if (error) return Response.json({ error: 'Could not load invoices.' }, { status: 500 });
  return Response.json({ invoices: data ?? [] });
};

/** Create an immutable invoice from the selected order and administrator-entered line items. */
export const POST: APIRoute = async (context) => {
  const admin = await requireAdmin(context);
  if (!admin) return new Response('Unauthorized', { status: 401 });
  try {
    const body = await context.request.json();
    const orderId = String(body.orderId ?? '').trim();
    if (!orderId || !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) {
      return Response.json({ error: 'Choose an order and provide at least one invoice item.' }, { status: 400 });
    }
    const supabase = getServiceClient();
    const [{ data: order, error: orderError }, { data: settings }] = await Promise.all([
      supabase.from('orders').select('*').eq('id', orderId).single(),
      supabase.from('site_settings').select('business_name,email,invoice_vat_rate').eq('id', 1).maybeSingle(),
    ]);
    if (orderError || !order) return Response.json({ error: 'The selected order could not be found.' }, { status: 404 });
    const { data: existingInvoice } = await supabase.from('invoices').select('id,invoice_number').eq('order_id', order.id).maybeSingle();
    if (existingInvoice) return Response.json({ error: `An invoice (${existingInvoice.invoice_number}) already exists for this order.`, invoiceId: existingInvoice.id }, { status: 409 });

    const items = body.items.map((item: any, index: number) => {
      const description = String(item.description ?? '').trim();
      const quantity = Number(item.quantity);
      const unitPriceKobo = nairaToKobo(item.unitPrice);
      if (!description || description.length > 180 || !Number.isInteger(quantity) || quantity < 1 || quantity > 10000 || unitPriceKobo === null) {
        throw new Error(`Please check invoice item ${index + 1}.`);
      }
      return { description, quantity, unit_price_kobo: unitPriceKobo, line_total_kobo: quantity * unitPriceKobo, sort_order: index };
    });
    const deliveryKobo = nairaToKobo(body.deliveryFee ?? 0);
    if (deliveryKobo === null) return Response.json({ error: 'Enter a valid delivery charge.' }, { status: 400 });
    const vatRate = Number(settings?.invoice_vat_rate ?? 7.5);
    const totals = calculateInvoiceTotals(items.map((item: any) => ({ description: item.description, quantity: item.quantity, unitPriceKobo: item.unit_price_kobo })), vatRate, deliveryKobo);
    if (totals.totalKobo <= 0 || !Number.isSafeInteger(totals.totalKobo)) return Response.json({ error: 'Invoice total must be greater than zero.' }, { status: 400 });

    const invoiceNumber = makeInvoiceNumber();
    const dueAt = body.dueDate ? new Date(`${body.dueDate}T23:59:59.000Z`).toISOString() : new Date(Date.now() + 7 * 86400000).toISOString();
    const { data: invoice, error: invoiceError } = await supabase.from('invoices').insert({
      order_id: order.id,
      invoice_number: invoiceNumber,
      customer_name: order.customer_name,
      customer_email: order.customer_email || null,
      customer_phone: order.customer_phone,
      fulfilment_method: order.fulfilment_method,
      delivery_address: order.delivery_address,
      subtotal_kobo: totals.subtotalKobo,
      vat_rate: vatRate,
      vat_kobo: totals.vatKobo,
      delivery_kobo: deliveryKobo,
      delivery_included: deliveryKobo > 0,
      total_kobo: totals.totalKobo,
      status: 'sent',
      due_at: dueAt,
      created_by: admin.id,
      notes: String(body.notes ?? '').trim().slice(0, 2000) || null,
    }).select('*').single();
    if (invoiceError || !invoice) {
      console.error('Invoice creation failed:', invoiceError?.message);
      return Response.json({ error: 'Could not create the invoice. Please try again.' }, { status: 500 });
    }

    const { error: itemsError } = await supabase.from('invoice_items').insert(items.map((item: any) => ({ ...item, invoice_id: invoice.id })));
    if (itemsError) {
      await supabase.from('invoices').delete().eq('id', invoice.id);
      console.error('Invoice item creation failed:', itemsError.message);
      return Response.json({ error: 'Could not save invoice items.' }, { status: 500 });
    }

    const { data: savedItems } = await supabase.from('invoice_items').select('*').eq('invoice_id', invoice.id).order('sort_order');
    const emailResult = await sendInvoiceEmail(invoice, savedItems ?? [], settings ?? {});
    await supabase.from('invoices').update({ email_status: emailResult.status, email_error: emailResult.error }).eq('id', invoice.id);
    await logInvoiceActivity(supabase, invoice.id, 'created', 'Invoice generated from order ' + order.order_number, admin.id, { email_status: emailResult.status });
    if (emailResult.status === 'sent') await logInvoiceActivity(supabase, invoice.id, 'emailed', 'Invoice email sent to customer.', admin.id);
    return Response.json({
      ok: true,
      invoiceId: invoice.id,
      invoiceNumber,
      invoiceUrl: `${new URL(context.request.url).origin}/invoice/${invoice.public_token}`,
      emailStatus: emailResult.status,
      emailError: emailResult.error,
    }, { status: 201 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Could not create invoice.' }, { status: 400 });
  }
};
