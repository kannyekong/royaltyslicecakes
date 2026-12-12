alter table public.orders
  add column if not exists telegram_message_id bigint;
