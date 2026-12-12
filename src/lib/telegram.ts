interface TelegramOrderNotice {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  productName: string;
  quantity: number;
  preferredDate: string;
}

/** Send a plain-text new-order alert to the bakery's configured Telegram chat. */
export async function sendTelegramOrderNotice(order: TelegramOrderNotice) {
  const botToken = import.meta.env.TELEGRAM_BOT_TOKEN;
  const chatId = import.meta.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) {
    return { status: 'not_configured' as const, messageId: null, error: null };
  }

  const message = [
    '🎂 *New Royalty Slice Cakes order request*',
    '',
    `Reference: ${order.orderNumber}`,
    `Customer: ${order.customerName}`,
    `Phone: ${order.customerPhone}`,
    `Request: ${order.productName}`,
    `Quantity: ${order.quantity}`,
    `Preferred date: ${order.preferredDate || 'Not specified'}`,
    '',
    'Please open the admin dashboard to review the full request.',
  ].join('\n');

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
      }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload?.ok) {
      return {
        status: 'failed' as const,
        messageId: null,
        error: payload?.description || `Telegram API returned ${response.status}`,
      };
    }

    return {
      status: 'sent' as const,
      messageId: payload?.result?.message_id ?? null,
      error: null,
    };
  } catch (error) {
    return {
      status: 'failed' as const,
      messageId: null,
      error: error instanceof Error ? error.message : 'Telegram notification failed.',
    };
  }
}
