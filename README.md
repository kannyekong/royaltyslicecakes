# Bakery Website Starter

A simple Astro + Supabase bakery website. Customers browse a product catalogue, submit an order request for an item, or call/message the bakery. The bakery manages its catalogue, website content, images and order enquiries from a secure admin dashboard.

## Features

- Public product catalogue with NGN prices and product images.
- Product-specific order request forms and a custom cake enquiry form.
- Delivery or store collection requests.
- Order requests saved to Supabase and listed in the admin dashboard.
- WhatsApp Cloud API notification to the bakery after a request is saved.
- Admin login, product/category management, image uploads and editable website details.
- Invoice management with itemized invoices, fixed VAT, optional delivery charges, PDF print/download, email and WhatsApp sharing.\n- Paystack checkout, verified webhook payment updates and audited manual payment confirmation.

## Getting started

Read [`docs/SETUP.md`](docs/SETUP.md) for Supabase setup, first-admin provisioning, WhatsApp configuration, local development and Vercel deployment.

```bash
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:4348` for the website and `/admin/login` for the dashboard.

## Project structure

- `src/pages/` — public pages, order form, admin pages and API endpoints.
- `src/components/` — reusable Astro components.
- `src/lib/` — Supabase access, catalogue helpers and WhatsApp notification service.
- `supabase/migrations/` — database schema, RLS policies and storage buckets.
- `public/assets/` — template styles, fonts and original template images.

## Important

The bakery's actual business name, contact details, address, opening hours, product catalogue and photos must be entered in the admin dashboard before launch. The first admin user is created in Supabase Auth and then assigned the `admin` role in `public.profiles`. The WhatsApp Cloud API requires a configured Meta app and an approved message template; until those credentials are configured, order requests still save and appear in the dashboard, but WhatsApp notification status is shown as `not_configured`.
