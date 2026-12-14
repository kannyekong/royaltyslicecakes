-- Invoice and payment management for Royalty Slice Cakes.
-- All monetary values are stored as integer kobo.

alter table public.site_settings
  add column if not exists invoice_vat_rate numeric(5,2) not null default 7.50;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  invoice_number text not null unique,
  public_token uuid not null unique default gen_random_uuid(),
  customer_name text not null,
  customer_email text,
  customer_phone text,
  fulfilment_method text not null default 'collection' check (fulfilment_method in ('delivery','collection')),
  delivery_address text,
  subtotal_kobo bigint not null check (subtotal_kobo >= 0),
  vat_rate numeric(5,2) not null default 7.50 check (vat_rate >= 0 and vat_rate <= 100),
  vat_kobo bigint not null check (vat_kobo >= 0),
  delivery_kobo bigint not null default 0 check (delivery_kobo >= 0),
  delivery_included boolean not null default false,
  total_kobo bigint not null check (total_kobo > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  status text not null default 'sent' check (status in ('draft','sent','paid','overdue','cancelled')),
  due_at timestamptz,
  issued_at timestamptz not null default now(),
  paid_at timestamptz,
  email_status text not null default 'pending' check (email_status in ('pending','sent','not_configured','failed','not_applicable')),
  email_error text,
  created_by uuid references auth.users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists invoices_order_id_unique_idx on public.invoices(order_id);
create index if not exists invoices_status_created_idx on public.invoices(status, created_at desc);
create index if not exists invoices_public_token_idx on public.invoices(public_token);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null,
  quantity integer not null check (quantity > 0),
  unit_price_kobo bigint not null check (unit_price_kobo >= 0),
  line_total_kobo bigint not null check (line_total_kobo >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists invoice_items_invoice_idx on public.invoice_items(invoice_id, sort_order);

create table if not exists public.invoice_payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  method text not null check (method in ('paystack','bank_transfer','cash','pos','other')),
  amount_kobo bigint not null check (amount_kobo > 0),
  status text not null default 'successful' check (status in ('pending','successful','failed','reversed')),
  reference text unique,
  paid_at timestamptz not null default now(),
  recorded_by uuid references auth.users(id) on delete set null,
  recorded_by_type text not null default 'admin' check (recorded_by_type in ('admin','paystack')),
  note text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists invoice_payments_invoice_idx on public.invoice_payments(invoice_id, paid_at desc);
create unique index if not exists invoice_payments_one_successful_per_invoice_idx on public.invoice_payments(invoice_id) where status = 'successful';

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'paystack',
  event_type text not null,
  reference text,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  processing_error text,
  created_at timestamptz not null default now(),
  unique(provider, event_type, reference)
);

create table if not exists public.invoice_activity_logs (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  action text not null,
  description text,
  actor_id uuid references auth.users(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists invoice_activity_invoice_idx on public.invoice_activity_logs(invoice_id, created_at desc);

alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.invoice_payments enable row level security;
alter table public.payment_events enable row level security;
alter table public.invoice_activity_logs enable row level security;

-- No anon/authenticated policies: public invoice access is mediated by server routes,
-- and all administrative writes are performed after requireAdmin() using service role.

alter table public.orders
  add column if not exists payment_status text not null default 'unpaid'
  check (payment_status in ('unpaid','paid'));

alter table public.invoice_payments add column if not exists receipt_email_sent_at timestamptz;
