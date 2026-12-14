# Bakery website setup

This project uses Astro, Supabase and the Vercel adapter. It supports enquiry orders, admin-generated invoices and full online payments through Paystack.

## Included

- Public product catalogue with NGN prices and product photos.
- Product-specific order request forms, plus a custom cake enquiry form.
- Delivery or collection selection.
- Order requests stored in Supabase and displayed in the admin dashboard.
- Telegram notification to the bakery when an order is submitted.
- Admin login, product/category management, image uploads and editable website details.
- Admin-generated invoices with itemized quantities, fixed VAT, optional delivery charges and downloadable/printable invoice pages.\n- Secure invoice payment links, Paystack checkout, webhook verification and manual payment confirmation.

## 1. Create the Supabase project

1. Create a Supabase project.
2. Open SQL Editor and run `supabase/migrations/202612100001_simplified_bakery.sql`.
3. In Supabase Authentication, create the first administrator user with email and password.
4. Copy that user's UUID from Authentication and run the following SQL, replacing the values:

```sql
insert into public.profiles (id, display_name, role)
values ('AUTH_USER_UUID', 'Bakery Admin', 'admin');
```

5. Copy the Project URL, publishable key and service-role key from Project Settings > API.

## 2. Apply later database updates

After the initial setup migration, run any newer SQL files in `supabase/migrations` in chronological order. The homepage slideshow update adds `hero_image_urls` to `public.site_settings`; run that migration before deploying the slideshow changes.

## 3. Configure environment variables

Copy `.env.example` to `.env` and set:

```dotenv
PUBLIC_SITE_URL=http://localhost:4348
PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
```

Keep `SUPABASE_SERVICE_ROLE_KEY` private. It must never use the `PUBLIC_` prefix and must never be sent to the browser or committed to Git.

## 4. Configure Telegram order notifications

The site sends the bakery a Telegram message after an order has been successfully saved in Supabase. If Telegram is not configured or its API is temporarily unavailable, the order is still saved and visible in the admin dashboard.

1. In Telegram, open your bot and press **Start**. Send it a message.
2. Retrieve the bot chat ID using the Telegram Bot API `getUpdates` endpoint. For a private chat, the `message.chat.id` value is the chat ID.
3. Add these environment variables to your local `.env` file and the Vercel project settings:

```dotenv
TELEGRAM_BOT_TOKEN=YOUR_TELEGRAM_BOT_TOKEN
TELEGRAM_CHAT_ID=YOUR_TELEGRAM_CHAT_ID
```

Keep the bot token private. Store it only as a server-side environment variable; never use a `PUBLIC_` prefix or commit the token to Git. Redeploy the Vercel project after adding or changing environment variables.

The bot must have received at least one message from the destination chat before it can send that chat a notification. For a one-to-one bakery alert, no webhook or group setup is required.

## 5. Configure invoices, email and Paystack\n\nRun `supabase/migrations/202612150001_invoice_payments.sql` after the existing site migrations. This creates invoice, invoice item, payment, webhook-event and activity-log tables and adds the default VAT setting (7.5%) to `site_settings`.\n\nThe admin can change the fixed VAT rate in Website settings; each issued invoice stores its own VAT-rate snapshot. Partial payments are not supported. An invoice is payable only for its full total. Delivery may be included as an invoice charge; otherwise the customer-responsibility note is printed on the invoice.\n\nAdd these server-only environment variables in Vercel (and local `.env` for testing):\n\n```dotenv\nPAYSTACK_SECRET_KEY=YOUR_PAYSTACK_SECRET_KEY\nRESEND_API_KEY=YOUR_RESEND_API_KEY\nINVOICE_FROM_EMAIL=Royalty Slice Cakes <invoices@your-verified-domain.com>\n```\n\n`PAYSTACK_SECRET_KEY` must be the Paystack secret key (test key for test mode, live key for production). Never use a `PUBLIC_` prefix. In Paystack Dashboard, configure the webhook URL as `https://www.royaltyslicecakes.com/api/paystack/webhook`. The webhook verifies Paystack's signature and then independently verifies the transaction amount, currency and status before marking an invoice paid.\n\nInvoice emails use Resend. Verify the sending domain in Resend and set `INVOICE_FROM_EMAIL` to an address on that verified domain. If the Resend variables are absent, invoice generation still works and the admin can copy the secure link, but automatic email delivery will show as not configured.\n\nCustomer invoice links are unguessable UUID tokens. Public visitors can view only an invoice addressed by its token; invoice and payment records are otherwise accessed through authenticated admin routes or server-side service-role operations.\n\n## 6. Install and run locally

Use Node.js 22.23.4 or newer.

```bash
npm install
npm run dev
```

Open `http://localhost:4348`. Sign in at `/admin/login`.

## 7. Deploy to Vercel

1. Push the project to GitHub and import it into Vercel.
2. Add all environment variables from `.env` to the Vercel project settings.
3. Deploy. The `@astrojs/vercel` adapter enables the server endpoints, Supabase session cookies and admin dashboard.
4. Test a product enquiry, generate an invoice, confirm the customer receives the invoice email, complete a Paystack test payment and verify the invoice changes to Paid. Also test a manual payment confirmation.

## Operational notes

- A submitted form is an order request, not a confirmed order. The bakery must contact the customer to confirm availability, final pricing and fulfilment.
- An order enquiry is not an invoice. The bakery confirms final items, quantities, prices and delivery before issuing an invoice.\n- Paystack is the automated payment provider; webhook and server-side verification are authoritative. Admin manual payment confirmation records the administrator and reference.
- The admin dashboard can update order status, but it does not send customer confirmations automatically.
- Public product and settings reads are read-only. All order creation and admin writes go through server endpoints; the service-role key stays server-side.
- The first admin must be provisioned manually in Supabase. There is no public admin registration page.
- Add a production rate limiter or CAPTCHA before advertising the public order form widely.
