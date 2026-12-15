import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../../lib/supabase';

const categories = ['ingredients', 'packaging', 'production', 'delivery', 'utilities', 'rent', 'staff', 'marketing', 'equipment', 'other'];
const methods = ['cash', 'bank_transfer', 'pos', 'card', 'other'];

// Validate and normalize an expense payload before writing financial data.
function normalizeExpense(body: Record<string, unknown>) {
  const description = String(body.description ?? '').trim();
  const category = String(body.category ?? 'other');
  const vendor = String(body.vendor ?? '').trim() || null;
  const paymentMethod = String(body.payment_method ?? 'other');
  const reference = String(body.reference ?? '').trim() || null;
  const notes = String(body.notes ?? '').trim() || null;
  const amount = Number(body.amount);
  const dateValue = String(body.incurred_at ?? '');
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const dateParts = datePattern.test(dateValue) ? dateValue.split('-').map(Number) : [];
  const isCalendarDate = dateParts.length === 3 && new Date(Date.UTC(dateParts[0], dateParts[1] - 1, dateParts[2])).toISOString().slice(0, 10) === dateValue;
  const date = isCalendarDate ? new Date(dateValue + 'T12:00:00+01:00') : new Date('invalid');
  if (!description || description.length > 180) return { error: 'Enter a description (maximum 180 characters).', record: null };
  if (!categories.includes(category)) return { error: 'Select a valid expense category.', record: null };
  if (!methods.includes(paymentMethod)) return { error: 'Select a valid payment method.', record: null };
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) return { error: 'Enter a valid expense amount.', record: null };
  if (Number.isNaN(date.getTime())) return { error: 'Enter a valid expense date.', record: null };
  return {
    error: null,
    record: {
      description, category, vendor, payment_method: paymentMethod, reference, notes,
      amount_kobo: Math.round(amount * 100), incurred_at: date.toISOString(),
    },
  };
}

export const POST: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) return new Response('Unauthorized', { status: 401 });
  let body: Record<string, unknown>;
  try { body = await context.request.json(); } catch { return Response.json({ error: 'Invalid request body.' }, { status: 400 }); }
  const normalized = normalizeExpense(body);
  if (normalized.error || !normalized.record) return Response.json({ error: normalized.error }, { status: 400 });
  const supabase = getServiceClient();
  const id = String(body.id ?? '').trim();
  const payload = { ...normalized.record };
  const result = id
    ? await supabase.from('finance_expenses').update(payload).eq('id', id).select('id').maybeSingle()
    : await supabase.from('finance_expenses').insert(payload).select('id').single();
  if (result.error || !result.data) return Response.json({ error: 'Could not save this expense. Confirm the finance migration has been applied.' }, { status: 500 });
  return Response.json({ ok: true, id: result.data.id });
};

export const DELETE: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) return new Response('Unauthorized', { status: 401 });
  let body: { id?: string };
  try { body = await context.request.json(); } catch { return Response.json({ error: 'Invalid request body.' }, { status: 400 }); }
  const id = String(body.id ?? '').trim();
  if (!id) return Response.json({ error: 'An expense ID is required.' }, { status: 400 });
  const { error } = await getServiceClient().from('finance_expenses').delete().eq('id', id);
  if (error) return Response.json({ error: 'Could not delete this expense.' }, { status: 500 });
  return Response.json({ ok: true });
};
