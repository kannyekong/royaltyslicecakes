import type { APIRoute } from 'astro';
import { getServiceClient } from '../../lib/supabase';
import { sendWhatsAppOrderNotice } from '../../lib/whatsapp';

/** Save an order enquiry first, then attempt the WhatsApp notification without losing the order on notification failure. */
export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    if (body.website) return new Response(JSON.stringify({ ok: true }), { status: 200 });

    const customerName = String(body.customerName ?? '').trim();
    const customerPhone = String(body.customerPhone ?? '').trim();
    const customerEmail = String(body.customerEmail ?? '').trim();
    const productId = String(body.productId ?? '').trim();
    const customCake = String(body.customCake ?? '') === 'true';
    const quantity = Number(body.quantity ?? 1);
    const fulfilmentMethod = String(body.fulfilmentMethod ?? 'collection');
    const deliveryAddress = String(body.deliveryAddress ?? '').trim();
    const preferredDate = String(body.preferredDate ?? '').trim();
    const customerNote = String(body.customerNote ?? '').trim();

    if (!customerName || customerName.length > 120 || !customerPhone || customerPhone.length > 40) {
      return Response.json(
        { error: 'Please provide your name and a valid phone number.' },
        { status: 400 },
      );
    }
    if (
      (!productId && !customCake) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 100
    ) {
      return Response.json(
        { error: 'Please choose a product and enter a valid quantity.' },
        { status: 400 },
      );
    }
    if (!['delivery', 'collection'].includes(fulfilmentMethod)) {
      return Response.json({ error: 'Please select delivery or collection.' }, { status: 400 });
    }
    if (fulfilmentMethod === 'delivery' && !deliveryAddress) {
      return Response.json({ error: 'Please provide your delivery address.' }, { status: 400 });
    }
    if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      return Response.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (preferredDate && !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
      return Response.json({ error: 'Please enter a valid preferred date.' }, { status: 400 });
    }

    const supabase = getServiceClient();
    let product: any = null;
    if (productId) {
      const { data, error: productError } = await supabase
        .from('products')
        .select('id, name, price_kobo, price_label')
        .eq('id', productId)
        .eq('is_active', true)
        .eq('is_available', true)
        .single();
      if (productError || !data)
        return Response.json({ error: 'This product is currently unavailable.' }, { status: 404 });
      product = data;
    }

    const { data: savedOrder, error: orderError } = await supabase
      .from('orders')
      .insert({
        product_id: product?.id ?? null,
        product_name: product?.name ?? 'Custom cake enquiry',
        unit_price_kobo: product?.price_kobo ?? null,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail || null,
        quantity,
        preferred_date: preferredDate || null,
        fulfilment_method: fulfilmentMethod,
        delivery_address: fulfilmentMethod === 'delivery' ? deliveryAddress : null,
        customer_note: customerNote || null,
      })
      .select('id, order_number')
      .single();

    if (orderError || !savedOrder) {
      console.error('Order save failed:', orderError?.message);
      return Response.json(
        { error: 'We could not save your order request. Please try again or call the bakery.' },
        { status: 500 },
      );
    }

    let notice;
    try {
      notice = await sendWhatsAppOrderNotice({
        orderNumber: savedOrder.order_number,
        customerName,
        customerPhone,
        productName: product?.name ?? 'Custom cake enquiry',
        quantity,
        preferredDate,
      });
    } catch (error) {
      notice = {
        status: 'failed' as const,
        messageId: null,
        error: error instanceof Error ? error.message : 'WhatsApp notification failed.',
      };
    }

    await supabase
      .from('orders')
      .update({
        notification_status: notice.status,
        notification_error: notice.error,
        whatsapp_message_id: notice.messageId,
      })
      .eq('id', savedOrder.id);

    return Response.json({
      ok: true,
      orderNumber: savedOrder.order_number,
      notificationStatus: notice.status,
      message:
        'Your order request has been received. The bakery will contact you to confirm availability and final details.',
    });
  } catch (error) {
    console.error('Order endpoint error:', error);
    return Response.json(
      { error: 'Something went wrong. Please try again or call the bakery.' },
      { status: 500 },
    );
  }
};
