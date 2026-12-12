interface WhatsAppOrderNotice {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  productName: string;
  quantity: number;
  preferredDate: string;
}

/** Notify the bakery using its approved WhatsApp Cloud API message template. */
export async function sendWhatsAppOrderNotice(order: WhatsAppOrderNotice) {
  const accessToken = import.meta.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = import.meta.env.WHATSAPP_PHONE_NUMBER_ID;
  const recipient = import.meta.env.WHATSAPP_ADMIN_RECIPIENT;
  const templateName = import.meta.env.WHATSAPP_TEMPLATE_NAME || 'new_bakery_order';
  const language = import.meta.env.WHATSAPP_TEMPLATE_LANGUAGE || 'en';
  const apiVersion = import.meta.env.WHATSAPP_API_VERSION || 'v22.0';

  if (!accessToken || !phoneNumberId || !recipient) {
    return { status: 'not_configured' as const, messageId: null, error: null };
  }

  const response = await fetch(
    `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient.replace(/\D/g, ''),
        type: 'template',
        template: {
          name: templateName,
          language: { code: language },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: order.orderNumber },
                { type: 'text', text: order.customerName },
                { type: 'text', text: order.customerPhone },
                { type: 'text', text: order.productName },
                { type: 'text', text: String(order.quantity) },
                { type: 'text', text: order.preferredDate || 'Not specified' },
              ],
            },
          ],
        },
      }),
    },
  );

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      status: 'failed' as const,
      messageId: null,
      error: payload?.error?.message || `WhatsApp API returned ${response.status}`,
    };
  }

  return {
    status: 'sent' as const,
    messageId: payload?.messages?.[0]?.id ?? null,
    error: null,
  };
}
