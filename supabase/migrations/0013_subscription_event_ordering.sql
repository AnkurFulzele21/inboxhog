-- Dedicated provider-authored event timestamp for stale-webhook ordering.
-- `trg_subscriptions_updated_at` overwrites `updated_at` with now() on every UPDATE.
alter table public.subscriptions
  add column if not exists last_provider_event_at timestamptz;
