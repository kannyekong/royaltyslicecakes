-- Finance module: manually recorded operating expenses.
-- Amounts are stored in integer kobo; invoice payments remain the source of confirmed sales revenue.

create table if not exists public.finance_expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('ingredients','packaging','production','delivery','utilities','rent','staff','marketing','equipment','other')),
  description text not null,
  vendor text,
  amount_kobo bigint not null check (amount_kobo > 0),
  payment_method text not null default 'other' check (payment_method in ('cash','bank_transfer','pos','card','other')),
  reference text,
  incurred_at timestamptz not null default now(),
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists finance_expenses_incurred_idx on public.finance_expenses(incurred_at desc);

alter table public.finance_expenses enable row level security;
-- No anon/authenticated policies: finance records are accessed through admin-verified server routes using the service role.
