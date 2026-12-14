import type { SupabaseClient } from '@supabase/supabase-js';

export type InvoiceLineInput = {
  description: string;
  quantity: number;
  unitPriceKobo: number;
};

export function nairaToKobo(value: unknown): number | null {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000000) return null;
  return Math.round(amount * 100);
}

export function formatNairaKobo(value: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value / 100);
}

export function calculateInvoiceTotals(items: InvoiceLineInput[], vatRate: number, deliveryKobo: number) {
  const subtotalKobo = items.reduce((total, item) => total + item.quantity * item.unitPriceKobo, 0);
  const taxableKobo = subtotalKobo + deliveryKobo;
  const vatKobo = Math.round((taxableKobo * vatRate) / 100);
  return { subtotalKobo, vatKobo, deliveryKobo, totalKobo: taxableKobo + vatKobo };
}

export function makeInvoiceNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
  return `RSC-INV-${year}-${suffix}`;
}

export async function logInvoiceActivity(
  supabase: SupabaseClient,
  invoiceId: string,
  action: string,
  description: string,
  actorId: string | null,
  metadata: Record<string, unknown> = {},
) {
  await supabase.from('invoice_activity_logs').insert({
    invoice_id: invoiceId,
    action,
    description,
    actor_id: actorId,
    metadata,
  });
}

/** Send the invoice payment link using Resend; invoice creation remains successful if email is not configured. */
export async function sendInvoiceEmail(invoice: any, items: any[], siteSettings: any) {
  const apiKey = import.meta.env.RESEND_API_KEY;
  const from = import.meta.env.INVOICE_FROM_EMAIL;
  if (!invoice.customer_email) return { status: 'not_applicable' as const, error: null };
  if (!apiKey || !from) return { status: 'not_configured' as const, error: null };

  const siteUrl = (import.meta.env.PUBLIC_SITE_URL || 'https://www.royaltyslicecakes.com').replace(/\/$/, '');
  const invoiceUrl = `${siteUrl}/invoice/${invoice.public_token}`;
  const itemRows = items.map((item) => `
    <tr>
      <td style="padding:10px 8px;border-bottom:1px solid #eee;">${escapeHtml(item.description)}</td>
      <td style="padding:10px 8px;text-align:center;border-bottom:1px solid #eee;">${item.quantity}</td>
      <td style="padding:10px 8px;text-align:right;border-bottom:1px solid #eee;">${formatNairaKobo(item.line_total_kobo)}</td>
    </tr>`).join('');
  const html = `
    <div style="font-family:Arial,sans-serif;color:#25212a;max-width:640px;margin:auto;">
      <h1 style="color:#4f016c;">${escapeHtml(siteSettings.business_name || 'Royalty Slice Cakes')}</h1>
      <p>Your invoice <strong>${escapeHtml(invoice.invoice_number)}</strong> is ready.</p>
      <p>Hello ${escapeHtml(invoice.customer_name)}, please review your invoice and complete payment securely using the link below.</p>
      <table style="width:100%;border-collapse:collapse;"><thead><tr><th align="left">Item</th><th>Qty</th><th align="right">Amount</th></tr></thead><tbody>${itemRows}</tbody></table>
      <p style="text-align:right;">Subtotal: <strong>${formatNairaKobo(invoice.subtotal_kobo)}</strong></p>
      ${invoice.delivery_included ? `<p style="text-align:right;">Delivery: <strong>${formatNairaKobo(invoice.delivery_kobo)}</strong></p>` : '<p>Delivery charges are the responsibility of the customer.</p>'}
      <p style="text-align:right;">VAT (${invoice.vat_rate}%): <strong>${formatNairaKobo(invoice.vat_kobo)}</strong></p>
      <h2 style="text-align:right;color:#4f016c;">Total: ${formatNairaKobo(invoice.total_kobo)}</h2>
      <p style="margin:28px 0;"><a href="${invoiceUrl}" style="background:#4f016c;color:#fff;padding:14px 22px;text-decoration:none;border-radius:6px;">View invoice & pay</a></p>
      <p style="font-size:13px;color:#666;">You can also open this link in your browser to download or print the invoice.</p>
    </div>`;
  try {
    const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [invoice.customer_email],
      subject: `Invoice ${invoice.invoice_number} from ${siteSettings.business_name || 'Royalty Slice Cakes'}`,
      html,
      text: `Your invoice ${invoice.invoice_number} is ready. View and pay securely: ${invoiceUrl}. Total: ${formatNairaKobo(invoice.total_kobo)}.`,
    }),
  });
    if (!response.ok) {
      const detail = await response.text();
      return { status: 'failed' as const, error: detail.slice(0, 500) };
    }
    return { status: 'sent' as const, error: null };
  } catch (error) {
    return { status: 'failed' as const, error: error instanceof Error ? error.message : 'Email provider request failed.' };
  }
}

/** Escape customer and invoice text before inserting it into an HTML email. */
function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character);
}

/** Email a receipt after a payment is confirmed; mark it sent only after the provider accepts it. */
/** Email a receipt after a payment is confirmed; mark it sent only after the provider accepts it. */
export async function sendPaymentReceiptEmail(supabase: SupabaseClient, payment: any, invoice: any, businessName: string) {
  const apiKey = import.meta.env.RESEND_API_KEY;
  const from = import.meta.env.INVOICE_FROM_EMAIL;
  if (!invoice.customer_email || !apiKey || !from || !payment?.id || payment.receipt_email_sent_at) return;
  const siteUrl = (import.meta.env.PUBLIC_SITE_URL || 'https://www.royaltyslicecakes.com').replace(/\/$/, '');
  const invoiceUrl = `${siteUrl}/invoice/${invoice.public_token}`;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [invoice.customer_email],
        subject: `Payment receipt for ${invoice.invoice_number}`,
        html: `<div style="font-family:Arial,sans-serif;color:#25212a;max-width:600px;margin:auto"><h1 style="color:#4f016c">${escapeHtml(businessName)}</h1><h2>Payment received</h2><p>We have confirmed your payment for invoice <strong>${escapeHtml(invoice.invoice_number)}</strong>.</p><p>Amount received: <strong>${formatNairaKobo(payment.amount_kobo)}</strong></p><p>Payment reference: ${escapeHtml(payment.reference || 'Manual payment')}</p><p><a href="${invoiceUrl}">View your paid invoice</a></p><p>Thank you for choosing us.</p></div>`,
        text: `Payment received for invoice ${invoice.invoice_number}. Amount: ${formatNairaKobo(payment.amount_kobo)}. View: ${invoiceUrl}`,
      }),
    });
    if (response.ok) await supabase.from('invoice_payments').update({ receipt_email_sent_at: new Date().toISOString() }).eq('id', payment.id);
    else console.error('Payment receipt email failed:', (await response.text()).slice(0, 400));
  } catch (error) {
    console.error('Payment receipt email error:', error);
  }
}
