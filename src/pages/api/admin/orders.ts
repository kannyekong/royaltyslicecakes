import type { APIRoute } from 'astro';
import { getServiceClient, requireAdmin } from '../../../lib/supabase';

export const POST: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) return new Response('Unauthorized', { status: 401 });
  const body = await context.request.json();
  const id = String(body.id ?? '');
  const status = String(body.status ?? '');
  if (!id || !['new', 'contacted', 'accepted', 'completed', 'cancelled'].includes(status)) {
    return Response.json({ error: 'Invalid order update.' }, { status: 400 });
  }
  const { error } = await getServiceClient().from('orders').update({ status }).eq('id', id);
  if (error) return Response.json({ error: 'Could not update order.' }, { status: 500 });
  return Response.json({ ok: true });
};

/** Permanently delete an order after verifying administrator access. */
export const DELETE: APIRoute = async (context) => {
  if (!(await requireAdmin(context))) return new Response('Unauthorized', { status: 401 });
  let body: { id?: string };
  try {
    body = await context.request.json();
  } catch {
    return Response.json({ error: 'Invalid delete request.' }, { status: 400 });
  }
  const id = String(body.id ?? '').trim();
  if (!id) return Response.json({ error: 'An order ID is required.' }, { status: 400 });
  const { error } = await getServiceClient().from('orders').delete().eq('id', id);
  if (error) return Response.json({ error: 'Could not delete order.' }, { status: 500 });
  return Response.json({ ok: true });
};
