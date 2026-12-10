# Bakery website setup

This project uses Astro, Supabase and the Vercel adapter. It is an enquiry-order website, not an ecommerce checkout.

## Included

- Public product catalogue with NGN prices and product photos.
- Product-specific order request forms, plus a custom cake enquiry form.
- Delivery or collection selection.
- Order requests stored in Supabase and displayed in the admin dashboard.
- WhatsApp Cloud API notification to the bakery when an order is submitted.
- Admin login, product/category management, image uploads and editable website details.
- No customer accounts, cart, payment gateway, payment records or online checkout.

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

## 4. Configure WhatsApp notifications

The site sends the bakery a WhatsApp template message after the order is successfully saved. The WhatsApp API is optional during local setup; until configured, orders still save and the dashboard displays `not_configured`.

1. Set up a Meta WhatsApp Business Platform app and connect the bakery's WhatsApp Business phone number.
2. Create and get approval for a WhatsApp message template named `new_bakery_order` (or configure another name in the environment).
3. Use this template body with six variables in this exact order:

   `New website order {{1}}. Customer: {{2}} ({{3}}). Product: {{4}}. Quantity: {{5}}. Preferred date: {{6}}. Please open the bakery admin dashboard for the full order details.`

5. Add these environment variables in `.env` and in the Vercel project settings:

```dotenv
WHATSAPP_ACCESS_TOKEN=YOUR_META_ACCESS_TOKEN
WHATSAPP_PHONE_NUMBER_ID=YOUR_WHATSAPP_PHONE_NUMBER_ID
WHATSAPP_ADMIN_RECIPIENT=2348012345678
WHATSAPP_TEMPLATE_NAME=new_bakery_order
WHATSAPP_TEMPLATE_LANGUAGE=en
WHATSAPP_API_VERSION=v22.0
```

`WHATSAPP_ADMIN_RECIPIENT` is the bakery's WhatsApp destination number in international format, digits only. The access token and phone number ID come from Meta's WhatsApp Cloud API setup.

## 5. Install and run locally

Use Node.js 22.23.4 or newer.

```bash
npm install
npm run dev
```

Open `http://localhost:4348`. Sign in at `/admin/login`.

## 6. Deploy to Vercel

1. Push the project to GitHub and import it into Vercel.
2. Add all environment variables from `.env` to the Vercel project settings.
3. Deploy. The `@astrojs/vercel` adapter enables the server endpoints, Supabase session cookies and admin dashboard.
4. Test a product enquiry and confirm it appears in the dashboard and the bakery WhatsApp account receives the approved template message.

## Operational notes

- A submitted form is an order request, not a confirmed order. The bakery must contact the customer to confirm availability, final pricing and fulfilment.
- Product prices are displayed for information only; this website does not collect payment.
- The admin dashboard can update order status, but it does not send customer confirmations automatically.
- Public product and settings reads are read-only. All order creation and admin writes go through server endpoints; the service-role key stays server-side.
- The first admin must be provisioned manually in Supabase. There is no public admin registration page.
- Add a production rate limiter or CAPTCHA before advertising the public order form widely.
