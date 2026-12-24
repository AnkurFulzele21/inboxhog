-- ============================================================================
-- InboxHog — Migration 0009: Reel Scheduler v2 Options & Subscription Uniqueness
-- License: GNU AGPL-3.0-only
-- Target: Supabase Postgres 15+
-- Additive & idempotent migration.
-- ============================================================================

alter table public.scheduled_posts
  add column if not exists publish_options jsonb not null default '{}'::jsonb
    check (jsonb_typeof(publish_options) = 'object'),
  add column if not exists cover_object_key text;

-- Prevent binding the same external subscription ID across multiple workspaces
-- within the same payment provider (e.g. Razorpay / Dodo Payments).
create unique index if not exists idx_subscriptions_provider_ext_sub
  on public.subscriptions (provider, external_subscription_id)
  where external_subscription_id is not null;
