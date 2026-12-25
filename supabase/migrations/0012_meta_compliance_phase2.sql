-- ============================================================================
-- InboxHog — Phase 2 Meta Verification & App Review Compliance
-- License: GNU AGPL-3.0-only
-- Target: Supabase Postgres 15+
-- Additive & idempotent migration.
-- ============================================================================

-- Store Meta Unified Login app-scoped Facebook user ID (GET /v27.0/me?fields=id)
-- so POST /api/meta/data-deletion matches either external_account_id or
-- meta_app_scoped_user_id from signed_request.user_id.
alter table public.social_accounts
  add column if not exists meta_app_scoped_user_id text;

create index if not exists idx_social_accounts_meta_app_scoped_user_id
  on public.social_accounts (meta_app_scoped_user_id)
  where meta_app_scoped_user_id is not null;

-- Optional per-workspace transparency toggle identifying AI-generated DMs
-- as an automated assistant for Meta & regional AI disclosure compliance.
alter table public.ai_skills_config
  add column if not exists disclose_ai_assistant boolean not null default false;
