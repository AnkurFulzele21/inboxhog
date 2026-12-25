-- InboxHog Full Bootstrap Schema (1-paste self-host setup)
-- Generated automatically from supabase/migrations/0001 through 0013.
-- For incremental upgrades on an existing database, run only new files in supabase/migrations/.

-- ============================================================================
-- 0001_initial_schema.sql
-- ============================================================================
-- ============================================================================
-- InboxHog — Initial Multi-Channel Database Schema & Strict RLS (Phase 1)
-- License: GNU AGPL-3.0-only
-- Target: Supabase Postgres 15+
-- ============================================================================

create extension if not exists "pgcrypto";

-- ── 1. Enums ────────────────────────────────────────────────────────────────
do $$ begin
  create type public.social_channel as enum ('instagram', 'whatsapp', 'messenger', 'telegram');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.safety_mode as enum ('auto_send', 'draft_approve');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.lead_intent as enum ('hot', 'warm', 'cold');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.post_status as enum ('draft', 'scheduled', 'publishing', 'published', 'failed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.trigger_type as enum ('keyword', 'any_comment', 'story_reply', 'dm_inbound');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.workspace_role as enum ('owner', 'admin', 'member');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.message_direction as enum ('inbound', 'outbound');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.delivery_state as enum ('received', 'draft_pending', 'queued', 'sent', 'failed', 'blocked');
exception when duplicate_object then null; end $$;

-- ── 2. Core Tables ──────────────────────────────────────────────────────────
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 100),
  slug text not null unique,
  byo_llm_provider text check (byo_llm_provider in ('openai', 'anthropic', 'gemini')),
  byo_llm_key_enc text,
  webhook_url text,
  webhook_secret_enc text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.workspace_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  channel public.social_channel not null default 'instagram',
  external_account_id text not null,
  handle text not null,
  avatar_url text,
  access_token_enc text not null,
  token_expires_at timestamptz,
  daily_dm_count integer not null default 0 check (daily_dm_count >= 0),
  daily_dm_reset_at timestamptz not null default now(),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (channel, external_account_id),
  unique (workspace_id, id)
);

create table if not exists public.playbooks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  social_account_id uuid not null,
  name text not null check (char_length(trim(name)) between 2 and 100),
  trigger_type public.trigger_type not null default 'keyword',
  trigger_keywords text[] not null default '{}',
  public_reply_templates text[] not null default '{}',
  opening_dm_template text not null,
  ai_closer_goal text not null,
  approved_links jsonb not null default '[]'::jsonb,
  safety_mode public.safety_mode not null default 'draft_approve',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, social_account_id) references public.social_accounts(workspace_id, id) on delete cascade
);

create table if not exists public.scheduled_posts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  social_account_id uuid not null,
  playbook_id uuid,
  media_object_key text not null,
  caption text not null default '',
  status public.post_status not null default 'draft',
  scheduled_for timestamptz not null,
  external_media_id text,
  container_id text,
  qstash_message_id text,
  error_message text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, social_account_id) references public.social_accounts(workspace_id, id) on delete cascade,
  foreign key (workspace_id, playbook_id) references public.playbooks(workspace_id, id) on delete set null (playbook_id)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  social_account_id uuid not null,
  playbook_id uuid,
  source_post_id uuid,
  participant_external_id text not null,
  participant_handle text not null,
  participant_avatar_url text,
  ai_paused boolean not null default false,
  last_inbound_at timestamptz not null default now(),
  last_message_preview text not null default '',
  unread_count integer not null default 0 check (unread_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (social_account_id, participant_external_id),
  unique (workspace_id, id),
  foreign key (workspace_id, social_account_id) references public.social_accounts(workspace_id, id) on delete cascade,
  foreign key (workspace_id, playbook_id) references public.playbooks(workspace_id, id) on delete set null (playbook_id),
  foreign key (workspace_id, source_post_id) references public.scheduled_posts(workspace_id, id) on delete set null (source_post_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  conversation_id uuid not null,
  direction public.message_direction not null,
  delivery_state public.delivery_state not null default 'received',
  body text not null,
  external_message_id text,
  is_ai_generated boolean not null default false,
  is_echo boolean not null default false,
  error_message text,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, conversation_id) references public.conversations(workspace_id, id) on delete cascade
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  source_post_id uuid,
  conversation_id uuid,
  ig_handle text not null,
  full_name text,
  email text,
  intent public.lead_intent not null default 'warm',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, ig_handle),
  foreign key (workspace_id, source_post_id) references public.scheduled_posts(workspace_id, id) on delete set null (source_post_id),
  foreign key (workspace_id, conversation_id) references public.conversations(workspace_id, id) on delete set null (conversation_id)
);

-- Service-role only idempotency ledger for Meta/Dodo webhooks
create table if not exists public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  channel public.social_channel not null,
  external_event_id text not null,
  event_type text not null default 'unknown',
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (channel, external_event_id)
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
  provider text not null default 'dodo_payments',
  external_customer_id text,
  external_subscription_id text,
  plan text not null default 'free' check (plan in ('free', 'starter', 'pro', 'agency')),
  status text not null default 'active',
  cancel_at_period_end boolean not null default false,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mcp_proxy_connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  label text not null default 'Self-hosted instance',
  instance_url text not null,
  api_key_enc text not null,
  is_active boolean not null default true,
  last_ping_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ── 3. Performance Indexes ──────────────────────────────────────────────────
create index if not exists idx_workspace_members_user on public.workspace_members (user_id);
create index if not exists idx_social_accounts_workspace on public.social_accounts (workspace_id);
create index if not exists idx_playbooks_workspace on public.playbooks (workspace_id, is_active);
create index if not exists idx_scheduled_posts_status_time on public.scheduled_posts (status, scheduled_for asc);
create index if not exists idx_conversations_workspace_updated on public.conversations (workspace_id, updated_at desc);
create index if not exists idx_messages_conversation_created on public.messages (conversation_id, created_at asc);
create unique index if not exists idx_messages_conv_ext_id on public.messages (conversation_id, external_message_id) where external_message_id is not null;
create index if not exists idx_leads_workspace_intent on public.leads (workspace_id, intent);
create index if not exists idx_audit_logs_workspace_created on public.audit_logs (workspace_id, created_at desc);

-- ── 4. Updated-At Trigger ───────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'workspaces',
    'social_accounts',
    'playbooks',
    'scheduled_posts',
    'conversations',
    'leads',
    'subscriptions',
    'mcp_proxy_connections'
  ] loop
    execute format('drop trigger if exists trg_%s_updated_at on public.%I', tbl, tbl);
    execute format(
      'create trigger trg_%s_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      tbl, tbl
    );
  end loop;
end $$;

-- ── 5. Tenant Membership Helper & Auto-Workspace Signup Trigger ─────────────
create or replace function public.is_workspace_member(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
  );
$$;

create or replace function public.is_workspace_admin(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
      and wm.role in ('owner', 'admin')
  );
$$;

revoke all on function public.is_workspace_member(uuid) from public, anon;
grant execute on function public.is_workspace_member(uuid) to authenticated;
revoke all on function public.is_workspace_admin(uuid) from public, anon;
grant execute on function public.is_workspace_admin(uuid) to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_ws_id uuid;
  display_name text;
  slug_val text;
begin
  display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'My Workspace'
  );
  slug_val := lower(regexp_replace(display_name, '[^a-zA-Z0-9]+', '-', 'g'));
  slug_val := trim(both '-' from slug_val);
  if slug_val = '' then
    slug_val := 'workspace';
  end if;
  slug_val := slug_val || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  insert into public.workspaces (name, slug)
  values (left(display_name || '''s Studio', 100), slug_val)
  returning id into new_ws_id;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (new_ws_id, new.id, 'owner');

  insert into public.subscriptions (workspace_id, plan, status, cancel_at_period_end)
  values (new_ws_id, 'free', 'active', false);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ── 6. Strict Row Level Security (RLS) on Every Table ───────────────────────
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.social_accounts enable row level security;
alter table public.playbooks enable row level security;
alter table public.scheduled_posts enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.leads enable row level security;
alter table public.webhook_events enable row level security;
alter table public.subscriptions enable row level security;
alter table public.mcp_proxy_connections enable row level security;
alter table public.audit_logs enable row level security;

-- Lock webhook_events strictly to service_role
revoke all on table public.webhook_events from anon, authenticated;

-- workspaces (members read; only owner/admin can mutate workspace settings)
drop policy if exists "workspaces_select" on public.workspaces;
create policy "workspaces_select" on public.workspaces
  for select using (public.is_workspace_member(id));

drop policy if exists "workspaces_update" on public.workspaces;
create policy "workspaces_update" on public.workspaces
  for update using (public.is_workspace_admin(id))
  with check (public.is_workspace_admin(id));

-- workspace_members
drop policy if exists "workspace_members_select" on public.workspace_members;
create policy "workspace_members_select" on public.workspace_members
  for select using (public.is_workspace_member(workspace_id));

-- Admin-only mutation tables (social_accounts, mcp_proxy_connections)
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'social_accounts',
    'mcp_proxy_connections'
  ] loop
    execute format('drop policy if exists "%s_select" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_select" on public.%I for select using (public.is_workspace_member(workspace_id))',
      tbl, tbl
    );

    execute format('drop policy if exists "%s_insert" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_insert" on public.%I for insert with check (public.is_workspace_admin(workspace_id))',
      tbl, tbl
    );

    execute format('drop policy if exists "%s_update" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_update" on public.%I for update using (public.is_workspace_admin(workspace_id)) with check (public.is_workspace_admin(workspace_id))',
      tbl, tbl
    );

    execute format('drop policy if exists "%s_delete" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_delete" on public.%I for delete using (public.is_workspace_admin(workspace_id))',
      tbl, tbl
    );
  end loop;
end $$;

-- Tenant operational tables with full workspace-scoped CRUD
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'playbooks',
    'scheduled_posts',
    'conversations',
    'messages',
    'leads'
  ] loop
    execute format('drop policy if exists "%s_select" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_select" on public.%I for select using (public.is_workspace_member(workspace_id))',
      tbl, tbl
    );

    execute format('drop policy if exists "%s_insert" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_insert" on public.%I for insert with check (public.is_workspace_member(workspace_id))',
      tbl, tbl
    );

    execute format('drop policy if exists "%s_update" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_update" on public.%I for update using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id))',
      tbl, tbl
    );

    execute format('drop policy if exists "%s_delete" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_delete" on public.%I for delete using (public.is_workspace_member(workspace_id))',
      tbl, tbl
    );
  end loop;
end $$;

-- subscriptions (read-only for members; writes come from Dodo webhook service_role)
drop policy if exists "subscriptions_select" on public.subscriptions;
create policy "subscriptions_select" on public.subscriptions
  for select using (public.is_workspace_member(workspace_id));

-- audit_logs (read + append only; immutable)
drop policy if exists "audit_logs_select" on public.audit_logs;
create policy "audit_logs_select" on public.audit_logs
  for select using (public.is_workspace_member(workspace_id));

drop policy if exists "audit_logs_insert" on public.audit_logs;
create policy "audit_logs_insert" on public.audit_logs
  for insert with check (public.is_workspace_member(workspace_id));

-- ============================================================================
-- 0002_enable_realtime.sql
-- ============================================================================
-- ============================================================================
-- InboxHog — Enable Supabase Realtime for Inbox tables (Phase 4)
-- License: GNU AGPL-3.0-only
-- ============================================================================

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'conversations'
  ) then
    alter publication supabase_realtime add table public.conversations;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- ============================================================================
-- 0003_oauth_agent_tables.sql
-- ============================================================================
-- InboxHog Phase 5 — OAuth 2.1 + PKCE + Dynamic Client Registration & Scoped Agent Tokens
-- Run in Supabase SQL Editor after 0001_initial_schema.sql and 0002_enable_realtime.sql.

-- 1. Registered OAuth 2.1 clients (built-in CLI + Dynamic Client Registration for Claude/ChatGPT)
create table if not exists public.oauth_clients (
  client_id text primary key,
  client_name text not null,
  redirect_uris text[] not null,
  token_endpoint_auth_method text not null default 'none',
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.oauth_clients enable row level security;
-- No public policies: service-role only.

-- 2. Short-lived authorization codes (SHA-256 hashed at rest, single-use via consumed_at CAS)
create table if not exists public.oauth_authorization_codes (
  code_hash text primary key,
  client_id text not null references public.oauth_clients(client_id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redirect_uri text not null,
  scopes text[] not null,
  code_challenge text not null,
  code_challenge_method text not null default 'S256' check (code_challenge_method = 'S256'),
  target_mode text not null default 'cloud' check (target_mode in ('cloud', 'self_hosted')),
  proxy_connection_id uuid references public.mcp_proxy_connections(id) on delete cascade,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_oauth_auth_codes_expires on public.oauth_authorization_codes (expires_at);

alter table public.oauth_authorization_codes enable row level security;
-- No public policies: service-role only.

-- 3. Revocable scoped OAuth access & refresh tokens (SHA-256 hashed at rest)
create table if not exists public.oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null default gen_random_uuid(),
  client_id text not null references public.oauth_clients(client_id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  scopes text[] not null,
  access_token_hash text not null unique,
  refresh_token_hash text not null unique,
  target_mode text not null default 'cloud' check (target_mode in ('cloud', 'self_hosted')),
  proxy_connection_id uuid references public.mcp_proxy_connections(id) on delete cascade,
  expires_at timestamptz not null,
  refresh_expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_oauth_tokens_workspace_revoked on public.oauth_tokens (workspace_id, revoked_at);
create index if not exists idx_oauth_tokens_family on public.oauth_tokens (family_id);

-- Idempotent column upgrades if 0003 was applied before Audit #7.
alter table public.oauth_authorization_codes
  add column if not exists target_mode text not null default 'cloud' check (target_mode in ('cloud', 'self_hosted'));
alter table public.oauth_tokens
  add column if not exists family_id uuid not null default gen_random_uuid();
alter table public.oauth_tokens
  add column if not exists target_mode text not null default 'cloud' check (target_mode in ('cloud', 'self_hosted'));

alter table public.oauth_tokens enable row level security;

-- Lock down direct PostgREST access: all writes happen server-side via service_role.
revoke all on table public.oauth_clients, public.oauth_authorization_codes, public.oauth_tokens from anon, authenticated;
grant select (id, client_id, workspace_id, user_id, scopes, target_mode, proxy_connection_id, expires_at, refresh_expires_at, revoked_at, last_used_at, created_at)
  on public.oauth_tokens to authenticated;

drop policy if exists "oauth_tokens_select_member" on public.oauth_tokens;
create policy "oauth_tokens_select_member"
  on public.oauth_tokens
  for select
  using (
    exists (
      select 1
      from public.workspace_members wm
      where wm.workspace_id = oauth_tokens.workspace_id
        and wm.user_id = auth.uid()
    )
  );

drop policy if exists "oauth_tokens_update_owner_or_self" on public.oauth_tokens;

-- 4. Seed built-in public CLI client (`npx inboxhog login`)
insert into public.oauth_clients (client_id, client_name, redirect_uris, token_endpoint_auth_method, is_public)
values (
  'inboxhog-cli',
  'InboxHog CLI (npx inboxhog)',
  array['http://127.0.0.1/callback', 'http://localhost/callback'],
  'none',
  true
)
on conflict (client_id) do nothing;

-- ============================================================================
-- 0004_workspace_api_keys.sql
-- ============================================================================
-- InboxHog — Static Workspace API Keys for n8n, Zapier, Make & Self-Host MCP Proxy
-- Run in Supabase SQL Editor after 0001_initial_schema.sql, 0002_enable_realtime.sql, and 0003_oauth_agent_tables.sql.

create table if not exists public.workspace_api_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  key_prefix text not null,
  key_hash text not null unique,
  scopes text[] not null,
  expires_at timestamptz,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_workspace_api_keys_workspace_revoked
  on public.workspace_api_keys (workspace_id, revoked_at);

alter table public.workspace_api_keys enable row level security;

-- Lock down direct PostgREST access: all mutations happen server-side via service_role.
revoke all on table public.workspace_api_keys from anon, authenticated;
grant select (id, workspace_id, created_by_user_id, name, key_prefix, scopes, expires_at, revoked_at, last_used_at, created_at)
  on public.workspace_api_keys to authenticated;

drop policy if exists "workspace_api_keys_select_member" on public.workspace_api_keys;
create policy "workspace_api_keys_select_member"
  on public.workspace_api_keys
  for select
  using (
    exists (
      select 1
      from public.workspace_members wm
      where wm.workspace_id = workspace_api_keys.workspace_id
        and wm.user_id = auth.uid()
    )
  );

-- ============================================================================
-- 0005_company_saas_os.sql
-- ============================================================================
-- InboxHog Wave 1: Company SaaS OS Schema Extension
-- Fully idempotent & additive. Safe to run multiple times in Supabase SQL Editor.

-- 1. Additive columns on existing core tables
ALTER TABLE public.social_accounts
  ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;

ALTER TABLE public.workspaces
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS language text NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS disable_url_shortener boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS notification_prefs jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS notification_email text,
  ADD COLUMN IF NOT EXISTS notification_phone text,
  ADD COLUMN IF NOT EXISTS invoice_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false;

ALTER TABLE public.playbooks
  ADD COLUMN IF NOT EXISTS folder_id uuid,
  ADD COLUMN IF NOT EXISTS target_media_id text,
  ADD COLUMN IF NOT EXISTS target_scope text NOT NULL DEFAULT 'any_post',
  ADD COLUMN IF NOT EXISTS follow_gate_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS follow_gate_message text;

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'subscribed',
  ADD COLUMN IF NOT EXISTS automations_paused boolean NOT NULL DEFAULT false;

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS is_favorite boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_completed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reminder_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_note text;

-- Idempotent CHECK constraints on additive columns
DO $$ BEGIN
  ALTER TABLE public.workspaces
    ADD CONSTRAINT chk_workspaces_language
    CHECK (language IN ('en', 'es', 'fr', 'de', 'pt', 'hi'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.workspaces
    ADD CONSTRAINT chk_workspaces_timezone_len
    CHECK (char_length(trim(timezone)) BETWEEN 1 AND 64);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.playbooks
    ADD CONSTRAINT chk_playbooks_target_scope
    CHECK (target_scope IN ('any_post', 'specific_post', 'next_post'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.leads
    ADD CONSTRAINT chk_leads_status
    CHECK (status IN ('subscribed', 'unsubscribed'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. New company SaaS tables (strict workspace_id + composite tenant FKs)
CREATE TABLE IF NOT EXISTS public.automation_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id)
);
CREATE INDEX IF NOT EXISTS idx_automation_folders_ws
  ON public.automation_folders(workspace_id, created_at DESC);

-- Ensure UNIQUE (workspace_id, id) exists if table was created by an earlier run
DO $$ BEGIN
  ALTER TABLE public.automation_folders
    ADD CONSTRAINT automation_folders_workspace_id_id_key UNIQUE (workspace_id, id);
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;

-- Composite FK preventing cross-tenant playbook -> folder linking
DO $$ BEGIN
  ALTER TABLE public.playbooks
    ADD CONSTRAINT fk_playbooks_folder_same_ws
    FOREIGN KEY (workspace_id, folder_id)
    REFERENCES public.automation_folders(workspace_id, id)
    ON DELETE SET NULL (folder_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.automation_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  social_account_id uuid,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  is_active boolean NOT NULL DEFAULT false,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_automation_sequences_account_same_ws
    FOREIGN KEY (workspace_id, social_account_id)
    REFERENCES public.social_accounts(workspace_id, id)
    ON DELETE SET NULL (social_account_id)
);
CREATE INDEX IF NOT EXISTS idx_automation_sequences_ws
  ON public.automation_sequences(workspace_id, updated_at DESC);

-- Upgrade legacy FK from earlier draft if needed
DO $$ BEGIN
  ALTER TABLE public.automation_sequences
    DROP CONSTRAINT IF EXISTS automation_sequences_social_account_id_fkey;
  ALTER TABLE public.automation_sequences
    ADD CONSTRAINT fk_automation_sequences_account_same_ws
    FOREIGN KEY (workspace_id, social_account_id)
    REFERENCES public.social_accounts(workspace_id, id)
    ON DELETE SET NULL (social_account_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.contact_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 60),
  color text NOT NULL DEFAULT '#1D4ED8' CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, name),
  UNIQUE (workspace_id, id)
);

DO $$ BEGIN
  ALTER TABLE public.contact_tags
    ADD CONSTRAINT contact_tags_workspace_id_id_key UNIQUE (workspace_id, id);
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.leads
    ADD CONSTRAINT leads_workspace_id_id_key UNIQUE (workspace_id, id);
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.lead_tag_links (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL,
  tag_id uuid NOT NULL,
  PRIMARY KEY (lead_id, tag_id),
  CONSTRAINT fk_lead_tag_links_lead_same_ws
    FOREIGN KEY (workspace_id, lead_id)
    REFERENCES public.leads(workspace_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_lead_tag_links_tag_same_ws
    FOREIGN KEY (workspace_id, tag_id)
    REFERENCES public.contact_tags(workspace_id, id) ON DELETE CASCADE
);

-- Upgrade legacy non-composite FKs if table already existed
DO $$ BEGIN
  ALTER TABLE public.lead_tag_links
    DROP CONSTRAINT IF EXISTS lead_tag_links_lead_id_fkey,
    DROP CONSTRAINT IF EXISTS lead_tag_links_tag_id_fkey;
  ALTER TABLE public.lead_tag_links
    ADD CONSTRAINT fk_lead_tag_links_lead_same_ws
      FOREIGN KEY (workspace_id, lead_id)
      REFERENCES public.leads(workspace_id, id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_lead_tag_links_tag_same_ws
      FOREIGN KEY (workspace_id, tag_id)
      REFERENCES public.contact_tags(workspace_id, id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.inbox_labels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 60),
  color text NOT NULL DEFAULT '#1D4ED8' CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, name),
  UNIQUE (workspace_id, id)
);

DO $$ BEGIN
  ALTER TABLE public.inbox_labels
    ADD CONSTRAINT inbox_labels_workspace_id_id_key UNIQUE (workspace_id, id);
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.conversation_label_links (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL,
  label_id uuid NOT NULL,
  PRIMARY KEY (conversation_id, label_id),
  CONSTRAINT fk_conv_label_links_conv_same_ws
    FOREIGN KEY (workspace_id, conversation_id)
    REFERENCES public.conversations(workspace_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_conv_label_links_label_same_ws
    FOREIGN KEY (workspace_id, label_id)
    REFERENCES public.inbox_labels(workspace_id, id) ON DELETE CASCADE
);

-- Upgrade legacy non-composite FKs if table already existed
DO $$ BEGIN
  ALTER TABLE public.conversation_label_links
    DROP CONSTRAINT IF EXISTS conversation_label_links_conversation_id_fkey,
    DROP CONSTRAINT IF EXISTS conversation_label_links_label_id_fkey;
  ALTER TABLE public.conversation_label_links
    ADD CONSTRAINT fk_conv_label_links_conv_same_ws
      FOREIGN KEY (workspace_id, conversation_id)
      REFERENCES public.conversations(workspace_id, id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_conv_label_links_label_same_ws
      FOREIGN KEY (workspace_id, label_id)
      REFERENCES public.inbox_labels(workspace_id, id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.canned_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 80),
  shortcut text NOT NULL CHECK (char_length(trim(shortcut)) BETWEEN 1 AND 40),
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_canned_responses_ws
  ON public.canned_responses(workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.ai_knowledge_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  source_type text NOT NULL CHECK (source_type IN ('text', 'faq', 'url')),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 120),
  content text NOT NULL DEFAULT '' CHECK (char_length(content) <= 4000),
  source_url text CHECK (source_url IS NULL OR source_url ~* '^https://'),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ai_knowledge_sources_ws
  ON public.ai_knowledge_sources(workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.ai_skills_config (
  workspace_id uuid PRIMARY KEY REFERENCES public.workspaces(id) ON DELETE CASCADE,
  ai_replies_enabled boolean NOT NULL DEFAULT true,
  ai_comments_enabled boolean NOT NULL DEFAULT false,
  goals jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (char_length(trim(email)) BETWEEN 3 AND 180),
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  group_name text NOT NULL DEFAULT 'General' CHECK (char_length(trim(group_name)) BETWEEN 1 AND 60),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked')),
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_workspace_invitations_ws
  ON public.workspace_invitations(workspace_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_workspace_invitations_pending_email
  ON public.workspace_invitations(workspace_id, lower(email))
  WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS public.user_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  share_slug text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_user_templates_ws
  ON public.user_templates(workspace_id, created_at DESC);

-- 3. Updated-at triggers matching 0001_initial_schema.sql
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['automation_sequences', 'ai_skills_config'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
      tbl, tbl
    );
  END LOOP;
END $$;

-- 4. Enable strict Row Level Security on every new tenant table
ALTER TABLE public.automation_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_tag_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inbox_labels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_label_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canned_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_knowledge_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_skills_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_templates ENABLE ROW LEVEL SECURITY;

-- Operational tables: members can read & collaborate within their workspace
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'automation_folders',
    'automation_sequences',
    'contact_tags',
    'lead_tag_links',
    'inbox_labels',
    'conversation_label_links',
    'canned_responses',
    'user_templates'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_select ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_insert ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_update ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_delete ON public.%I', tbl, tbl);

    EXECUTE format(
      'CREATE POLICY %I_select ON public.%I FOR SELECT USING (public.is_workspace_member(workspace_id))',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_insert ON public.%I FOR INSERT WITH CHECK (public.is_workspace_member(workspace_id))',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_update ON public.%I FOR UPDATE USING (public.is_workspace_member(workspace_id)) WITH CHECK (public.is_workspace_member(workspace_id))',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_delete ON public.%I FOR DELETE USING (public.is_workspace_member(workspace_id))',
      tbl, tbl
    );
  END LOOP;
END $$;

-- Admin-controlled AI tables: members can read; only owners/admins can mutate
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['ai_knowledge_sources', 'ai_skills_config'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_select ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_insert ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_update ON public.%I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I_delete ON public.%I', tbl, tbl);

    EXECUTE format(
      'CREATE POLICY %I_select ON public.%I FOR SELECT USING (public.is_workspace_member(workspace_id))',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_insert ON public.%I FOR INSERT WITH CHECK (public.is_workspace_admin(workspace_id))',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_update ON public.%I FOR UPDATE USING (public.is_workspace_admin(workspace_id)) WITH CHECK (public.is_workspace_admin(workspace_id))',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY %I_delete ON public.%I FOR DELETE USING (public.is_workspace_admin(workspace_id))',
      tbl, tbl
    );
  END LOOP;
END $$;

-- Invitations: strictly owner/admin only (prevents invite email disclosure & escalation)
DROP POLICY IF EXISTS workspace_invitations_select ON public.workspace_invitations;
DROP POLICY IF EXISTS workspace_invitations_insert ON public.workspace_invitations;
DROP POLICY IF EXISTS workspace_invitations_update ON public.workspace_invitations;
DROP POLICY IF EXISTS workspace_invitations_delete ON public.workspace_invitations;

CREATE POLICY workspace_invitations_select ON public.workspace_invitations
  FOR SELECT USING (public.is_workspace_admin(workspace_id));
CREATE POLICY workspace_invitations_insert ON public.workspace_invitations
  FOR INSERT WITH CHECK (public.is_workspace_admin(workspace_id));
CREATE POLICY workspace_invitations_update ON public.workspace_invitations
  FOR UPDATE USING (public.is_workspace_admin(workspace_id))
  WITH CHECK (public.is_workspace_admin(workspace_id));
CREATE POLICY workspace_invitations_delete ON public.workspace_invitations
  FOR DELETE USING (public.is_workspace_admin(workspace_id));

-- ============================================================================
-- 0006_usage_quotas.sql
-- ============================================================================
-- ============================================================================
-- InboxHog — Stage 2 Usage Metering, Plan Quotas & Hard AI Spend Caps
-- License: GNU AGPL-3.0-only
-- Target: Supabase Postgres 15+
-- Additive & idempotent migration.
-- ============================================================================

create table if not exists public.workspace_usage_monthly (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  month_key text not null check (month_key ~ '^\d{4}-\d{2}$'),
  ai_calls_count integer not null default 0 check (ai_calls_count >= 0),
  byo_ai_calls_count integer not null default 0 check (byo_ai_calls_count >= 0),
  ai_estimated_cost_microusd bigint not null default 0 check (ai_estimated_cost_microusd >= 0),
  dms_sent_count integer not null default 0 check (dms_sent_count >= 0),
  reels_scheduled_count integer not null default 0 check (reels_scheduled_count >= 0),
  api_requests_count integer not null default 0 check (api_requests_count >= 0),
  ai_alert_80_sent_at timestamptz,
  ai_alert_100_sent_at timestamptz,
  dm_alert_80_sent_at timestamptz,
  dm_alert_100_sent_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (workspace_id, month_key)
);

-- Upgrade path if an earlier version of 0006 was already applied.
alter table public.workspace_usage_monthly
  add column if not exists ai_alert_80_sent_at timestamptz,
  add column if not exists ai_alert_100_sent_at timestamptz,
  add column if not exists dm_alert_80_sent_at timestamptz,
  add column if not exists dm_alert_100_sent_at timestamptz;

create table if not exists public.platform_usage_daily (
  day_key text primary key check (day_key ~ '^\d{4}-\d{2}-\d{2}$'),
  platform_ai_calls_count integer not null default 0 check (platform_ai_calls_count >= 0),
  platform_ai_cost_microusd bigint not null default 0 check (platform_ai_cost_microusd >= 0),
  updated_at timestamptz not null default now()
);

alter table public.workspace_usage_monthly enable row level security;
alter table public.platform_usage_daily enable row level security;

drop policy if exists "workspace_usage_monthly_select_member" on public.workspace_usage_monthly;
create policy "workspace_usage_monthly_select_member"
  on public.workspace_usage_monthly
  for select
  using (public.is_workspace_member(workspace_id));

-- No client policies on platform_usage_daily (service-role only).

create or replace function public.consume_workspace_quota(
  p_workspace_id uuid,
  p_month_key text,
  p_metric text,
  p_limit integer,
  p_amount integer default 1
)
returns table (
  allowed boolean,
  used integer,
  limit_val integer,
  crossed_80 boolean,
  crossed_100 boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_col text;
  v_alert_80_col text := null;
  v_alert_100_col text := null;
  v_prev_used integer;
  v_new_used integer;
  v_alert_80 timestamptz := null;
  v_alert_100 timestamptz := null;
  v_crossed_80 boolean := false;
  v_crossed_100 boolean := false;
begin
  if p_month_key !~ '^\d{4}-\d{2}$' then
    raise exception 'Invalid month_key format';
  end if;
  if p_amount < 1 or p_amount > 1000 then
    raise exception 'Invalid quota amount';
  end if;

  if p_metric = 'ai_calls' then
    v_col := 'ai_calls_count';
    v_alert_80_col := 'ai_alert_80_sent_at';
    v_alert_100_col := 'ai_alert_100_sent_at';
  elsif p_metric = 'byo_ai_calls' then
    v_col := 'byo_ai_calls_count';
  elsif p_metric = 'dms_sent' then
    v_col := 'dms_sent_count';
    v_alert_80_col := 'dm_alert_80_sent_at';
    v_alert_100_col := 'dm_alert_100_sent_at';
  elsif p_metric = 'reels_scheduled' then
    v_col := 'reels_scheduled_count';
  elsif p_metric = 'api_requests' then
    v_col := 'api_requests_count';
  else
    raise exception 'Invalid quota metric: %', p_metric;
  end if;

  if p_metric <> 'byo_ai_calls' and p_limit <= 0 then
    raise exception 'p_limit must be positive for metric: %', p_metric;
  end if;

  insert into public.workspace_usage_monthly (workspace_id, month_key)
  values (p_workspace_id, p_month_key)
  on conflict (workspace_id, month_key) do nothing;

  if v_alert_80_col is not null then
    execute format(
      'select %I, %I, %I from public.workspace_usage_monthly where workspace_id = $1 and month_key = $2 for update',
      v_col, v_alert_80_col, v_alert_100_col
    )
    into v_prev_used, v_alert_80, v_alert_100
    using p_workspace_id, p_month_key;
  else
    execute format(
      'select %I from public.workspace_usage_monthly where workspace_id = $1 and month_key = $2 for update',
      v_col
    )
    into v_prev_used
    using p_workspace_id, p_month_key;
  end if;

  if p_limit > 0 and (v_prev_used + p_amount) > p_limit then
    if v_alert_100_col is not null and v_alert_100 is null then
      execute format(
        'update public.workspace_usage_monthly set %I = now(), updated_at = now() where workspace_id = $1 and month_key = $2',
        v_alert_100_col
      )
      using p_workspace_id, p_month_key;
      v_crossed_100 := true;
    end if;
    return query select false, v_prev_used, p_limit, false, v_crossed_100;
    return;
  end if;

  v_new_used := v_prev_used + p_amount;

  if p_limit > 0 and v_alert_80_col is not null then
    if v_new_used >= p_limit and v_alert_100 is null then
      v_crossed_100 := true;
      v_alert_100 := now();
    elsif (v_new_used::numeric / p_limit::numeric) >= 0.8 and v_alert_80 is null then
      v_crossed_80 := true;
      v_alert_80 := now();
    end if;
  end if;

  if v_alert_80_col is not null then
    execute format(
      'update public.workspace_usage_monthly set %I = $1, %I = $2, %I = $3, updated_at = now() where workspace_id = $4 and month_key = $5',
      v_col, v_alert_80_col, v_alert_100_col
    )
    using v_new_used, v_alert_80, v_alert_100, p_workspace_id, p_month_key;
  else
    execute format(
      'update public.workspace_usage_monthly set %I = $1, updated_at = now() where workspace_id = $2 and month_key = $3',
      v_col
    )
    using v_new_used, p_workspace_id, p_month_key;
  end if;

  return query select true, v_new_used, p_limit, v_crossed_80, v_crossed_100;
end;
$$;

create or replace function public.consume_platform_ai_slot(
  p_day_key text,
  p_daily_limit integer
)
returns table (
  allowed boolean,
  used integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used integer;
begin
  if p_day_key !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Invalid day_key format';
  end if;
  if p_daily_limit <= 0 then
    raise exception 'p_daily_limit must be positive';
  end if;

  insert into public.platform_usage_daily (day_key)
  values (p_day_key)
  on conflict (day_key) do nothing;

  update public.platform_usage_daily
  set platform_ai_calls_count = platform_ai_calls_count + 1,
      updated_at = now()
  where day_key = p_day_key
    and platform_ai_calls_count < p_daily_limit
  returning platform_ai_calls_count into v_used;

  if v_used is null then
    select platform_ai_calls_count into v_used
    from public.platform_usage_daily
    where day_key = p_day_key;
    return query select false, coalesce(v_used, p_daily_limit);
    return;
  end if;

  return query select true, v_used;
end;
$$;

create or replace function public.record_workspace_ai_cost(
  p_workspace_id uuid,
  p_month_key text,
  p_day_key text,
  p_cost_microusd bigint,
  p_is_byo boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_cost_microusd < 0 then
    return;
  end if;
  if p_month_key !~ '^\d{4}-\d{2}$' or p_day_key !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Invalid date key format';
  end if;

  insert into public.workspace_usage_monthly (workspace_id, month_key, ai_estimated_cost_microusd)
  values (p_workspace_id, p_month_key, p_cost_microusd)
  on conflict (workspace_id, month_key)
  do update set
    ai_estimated_cost_microusd = public.workspace_usage_monthly.ai_estimated_cost_microusd + excluded.ai_estimated_cost_microusd,
    updated_at = now();

  if not p_is_byo then
    insert into public.platform_usage_daily (day_key, platform_ai_cost_microusd)
    values (p_day_key, p_cost_microusd)
    on conflict (day_key)
    do update set
      platform_ai_cost_microusd = public.platform_usage_daily.platform_ai_cost_microusd + excluded.platform_ai_cost_microusd,
      updated_at = now();
  end if;
end;
$$;

revoke all on function public.consume_workspace_quota(uuid, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_workspace_quota(uuid, text, text, integer, integer) to service_role;

revoke all on function public.consume_platform_ai_slot(text, integer) from public, anon, authenticated;
grant execute on function public.consume_platform_ai_slot(text, integer) to service_role;

revoke all on function public.record_workspace_ai_cost(uuid, text, text, bigint, boolean) from public, anon, authenticated;
grant execute on function public.record_workspace_ai_cost(uuid, text, text, bigint, boolean) to service_role;

-- ============================================================================
-- 0007_meta_compliance.sql
-- ============================================================================
-- ============================================================================
-- InboxHog — Stage 3 Meta Anti-Ban & Compliance Engine
-- License: GNU AGPL-3.0-only
-- Target: Supabase Postgres 15+
-- Additive & idempotent migration.
-- ============================================================================

alter table public.social_accounts
  add column if not exists hourly_dm_count integer not null default 0 check (hourly_dm_count >= 0),
  add column if not exists hourly_dm_reset_at timestamptz not null default now(),
  add column if not exists meta_usage_pct integer not null default 0 check (meta_usage_pct between 0 and 100),
  add column if not exists meta_usage_updated_at timestamptz,
  add column if not exists circuit_breaker_until timestamptz,
  add column if not exists circuit_breaker_reason text,
  add column if not exists last_meta_error_code integer,
  add column if not exists needs_reconnect boolean not null default false;

create table if not exists public.contact_automation_cooldowns (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  social_account_id uuid not null,
  participant_external_id text not null,
  scope_key text not null,
  last_triggered_at timestamptz not null default now(),
  primary key (social_account_id, participant_external_id, scope_key),
  foreign key (workspace_id, social_account_id) references public.social_accounts(workspace_id, id) on delete cascade
);

create index if not exists idx_contact_cooldowns_workspace_time
  on public.contact_automation_cooldowns (workspace_id, last_triggered_at desc);

create index if not exists idx_contact_cooldowns_triggered_at
  on public.contact_automation_cooldowns (last_triggered_at);

alter table public.contact_automation_cooldowns enable row level security;

drop policy if exists "contact_automation_cooldowns_select_member" on public.contact_automation_cooldowns;
create policy "contact_automation_cooldowns_select_member"
  on public.contact_automation_cooldowns
  for select
  using (public.is_workspace_member(workspace_id));

-- Writes go exclusively through service_role RPCs below.

create or replace function public.claim_account_dm_budget(
  p_account_id uuid,
  p_hourly_limit integer,
  p_daily_limit integer
)
returns table (
  claimed boolean,
  reason text,
  hourly_count integer,
  daily_count integer,
  hourly_reset_at timestamptz,
  daily_reset_at timestamptz,
  circuit_breaker_until timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.social_accounts%rowtype;
  v_hourly integer;
  v_daily integer;
  v_hourly_reset timestamptz;
  v_daily_reset timestamptz;
begin
  if p_account_id is null or p_hourly_limit is null or p_daily_limit is null or p_hourly_limit <= 0 or p_daily_limit <= 0 then
    raise exception 'DM limits must be positive non-null integers';
  end if;

  select * into v_row
  from public.social_accounts
  where id = p_account_id
  for update;

  if not found or not v_row.is_active or v_row.needs_reconnect then
    return query select false, 'account_unavailable'::text, 0, 0, null::timestamptz, null::timestamptz, null::timestamptz;
    return;
  end if;

  if v_row.circuit_breaker_until is not null and v_row.circuit_breaker_until > now() then
    return query select
      false,
      'circuit_breaker_open'::text,
      v_row.hourly_dm_count,
      v_row.daily_dm_count,
      v_row.hourly_dm_reset_at,
      v_row.daily_dm_reset_at,
      v_row.circuit_breaker_until;
    return;
  end if;

  if v_row.hourly_dm_reset_at is null or now() - v_row.hourly_dm_reset_at >= interval '1 hour' then
    v_hourly := 0;
    v_hourly_reset := now();
  else
    v_hourly := v_row.hourly_dm_count;
    v_hourly_reset := v_row.hourly_dm_reset_at;
  end if;

  if v_row.daily_dm_reset_at is null or now() - v_row.daily_dm_reset_at >= interval '24 hours' then
    v_daily := 0;
    v_daily_reset := now();
  else
    v_daily := v_row.daily_dm_count;
    v_daily_reset := v_row.daily_dm_reset_at;
  end if;

  if v_hourly >= p_hourly_limit then
    return query select false, 'hourly_cap'::text, v_hourly, v_daily, v_hourly_reset, v_daily_reset, null::timestamptz;
    return;
  end if;

  if v_daily >= p_daily_limit then
    return query select false, 'daily_cap'::text, v_hourly, v_daily, v_hourly_reset, v_daily_reset, null::timestamptz;
    return;
  end if;

  update public.social_accounts
  set
    hourly_dm_count = v_hourly + 1,
    hourly_dm_reset_at = v_hourly_reset,
    daily_dm_count = v_daily + 1,
    daily_dm_reset_at = v_daily_reset,
    circuit_breaker_until = null,
    circuit_breaker_reason = null
  where id = p_account_id;

  return query select true, 'ok'::text, v_hourly + 1, v_daily + 1, v_hourly_reset, v_daily_reset, null::timestamptz;
end;
$$;

create or replace function public.release_account_dm_budget(
  p_account_id uuid,
  p_hourly_reset_at timestamptz default null,
  p_daily_reset_at timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_account_id is null then
    return;
  end if;

  update public.social_accounts
  set
    hourly_dm_count = case
      when p_hourly_reset_at is null or hourly_dm_reset_at = p_hourly_reset_at
        then greatest(0, hourly_dm_count - 1)
      else hourly_dm_count
    end,
    daily_dm_count = case
      when p_daily_reset_at is null or daily_dm_reset_at = p_daily_reset_at
        then greatest(0, daily_dm_count - 1)
      else daily_dm_count
    end
  where id = p_account_id;
end;
$$;

create or replace function public.claim_contact_cooldown(
  p_workspace_id uuid,
  p_social_account_id uuid,
  p_participant_external_id text,
  p_scope_key text,
  p_cooldown_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hit integer;
begin
  if p_workspace_id is null or p_social_account_id is null or p_participant_external_id is null or p_scope_key is null or p_cooldown_seconds is null or p_cooldown_seconds < 1 or p_cooldown_seconds > 86400 then
    raise exception 'p_cooldown_seconds must be between 1 and 86400';
  end if;

  insert into public.contact_automation_cooldowns (
    workspace_id,
    social_account_id,
    participant_external_id,
    scope_key,
    last_triggered_at
  )
  values (
    p_workspace_id,
    p_social_account_id,
    p_participant_external_id,
    p_scope_key,
    now()
  )
  on conflict (social_account_id, participant_external_id, scope_key)
  do update set last_triggered_at = now()
  where public.contact_automation_cooldowns.last_triggered_at <= now() - make_interval(secs => p_cooldown_seconds)
  returning 1 into v_hit;

  return coalesce(v_hit, 0) = 1;
end;
$$;

revoke all on function public.claim_account_dm_budget(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_account_dm_budget(uuid, integer, integer) to service_role;

revoke all on function public.release_account_dm_budget(uuid, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.release_account_dm_budget(uuid, timestamptz, timestamptz) to service_role;

revoke all on function public.claim_contact_cooldown(uuid, uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.claim_contact_cooldown(uuid, uuid, text, text, integer) to service_role;

-- ============================================================================
-- 0008_realtime_and_indexes.sql
-- ============================================================================
-- ============================================================================
-- InboxHog — Stage 4 Realtime Replica Identity, Atomic Unread & Hot-Path Indexes
-- License: GNU AGPL-3.0-only
-- Target: Supabase Postgres 15+
-- Additive & idempotent migration.
-- ============================================================================

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'conversations'
  ) then
    alter publication supabase_realtime add table public.conversations;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

-- Deliver payload.old on messages UPDATE so RealtimeInbox can patch draft counts
-- in-memory without firing full /api/inbox refetches.
-- conversations only needs payload.new, so leave its replica identity default.
alter table public.messages replica identity full;

-- Short-lived lease column so concurrent duplicate QStash deliveries cannot double-send.
alter table public.webhook_events
  add column if not exists processing_started_at timestamptz;

-- Atomic unread_count increment invoked only when an inbound message is newly inserted.
create or replace function public.increment_conversation_unread(
  p_conversation_id uuid,
  p_workspace_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_conversation_id is null or p_workspace_id is null then
    return;
  end if;

  update public.conversations
  set unread_count = coalesce(unread_count, 0) + 1
  where id = p_conversation_id
    and workspace_id = p_workspace_id;
end;
$$;

revoke all on function public.increment_conversation_unread(uuid, uuid) from public, anon, authenticated;
grant execute on function public.increment_conversation_unread(uuid, uuid) to service_role;

-- Composite hot-path indexes for Inbox, Realtime workers & webhook lookups.
create index if not exists idx_messages_ws_conv_created_id
  on public.messages (workspace_id, conversation_id, created_at desc, id desc);

create index if not exists idx_messages_ws_draft_pending
  on public.messages (workspace_id, conversation_id)
  where delivery_state = 'draft_pending';

create index if not exists idx_messages_conv_state_created
  on public.messages (workspace_id, conversation_id, delivery_state, created_at desc);

create index if not exists idx_conversations_ws_updated
  on public.conversations (workspace_id, updated_at desc);

create index if not exists idx_leads_ws_conv
  on public.leads (workspace_id, conversation_id)
  where conversation_id is not null;

create index if not exists idx_scheduled_posts_ws_acct_media
  on public.scheduled_posts (workspace_id, social_account_id, external_media_id)
  where external_media_id is not null;

-- ============================================================================
-- 0009_reel_scheduler_options.sql
-- ============================================================================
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

-- ============================================================================
-- 0010_automation_interactive_buttons.sql
-- ============================================================================
-- 0010_automation_interactive_buttons.sql
-- Adds customizable interactive Instagram DM button & Follow-Gate flow settings.

ALTER TABLE public.playbooks
  ADD COLUMN IF NOT EXISTS flow_config jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'playbooks_flow_config_is_object'
  ) THEN
    ALTER TABLE public.playbooks
      ADD CONSTRAINT playbooks_flow_config_is_object
      CHECK (jsonb_typeof(flow_config) = 'object');
  END IF;
END $$;

-- ============================================================================
-- 0011_audit_logs_billing_guard.sql
-- ============================================================================
-- 0011_audit_logs_billing_guard.sql
-- Prevents non-system workspace members from forging billing/dm/ai_closer audit log rows.

DROP POLICY IF EXISTS "audit_logs_insert" ON public.audit_logs;

CREATE POLICY "audit_logs_insert"
  ON public.audit_logs
  FOR INSERT
  WITH CHECK (
    public.is_workspace_member(workspace_id)
    AND action NOT LIKE 'billing.%'
    AND action NOT LIKE 'dm.%'
    AND action NOT LIKE 'ai_closer.%'
    AND action NOT LIKE 'follow_gate.%'
    AND action NOT LIKE 'reel.published'
    AND action NOT LIKE 'reel.publish_failed'
  );

-- ============================================================================
-- 0012_meta_compliance_phase2.sql
-- ============================================================================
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

-- ============================================================================
-- 0013_subscription_event_ordering.sql
-- ============================================================================
-- Dedicated provider-authored event timestamp for stale-webhook ordering.
-- `trg_subscriptions_updated_at` overwrites `updated_at` with now() on every UPDATE.
alter table public.subscriptions
  add column if not exists last_provider_event_at timestamptz;
-- ============================================================================
-- Migration 0014: Column-Level RLS Hardening (Secrets & Anti-Ban Counters)
-- Prevents authenticated workspace members from reading *_enc ciphertexts or
-- resetting anti-ban DM counters / circuit breakers directly via PostgREST.
-- Server API routes and workers continue operating through service_role.
-- Idempotent: safe to run multiple times and resilient to optional columns.
-- ============================================================================

do $$
declare
  ws_select_cols text;
  ws_update_cols text;
  sa_select_cols text;
  sa_update_cols text;
  mp_select_cols text;
begin
  -- 1. public.workspaces: exclude byo_llm_key_enc & webhook_secret_enc
  if to_regclass('public.workspaces') is not null then
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
      into ws_select_cols
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'workspaces'
       and column_name not in ('byo_llm_key_enc', 'webhook_secret_enc');

    select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
      into ws_update_cols
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'workspaces'
       and column_name not in ('id', 'slug', 'byo_llm_key_enc', 'webhook_secret_enc', 'byo_llm_provider', 'webhook_url', 'created_at');

    revoke all on table public.workspaces from authenticated, anon;
    if ws_select_cols is not null then
      execute format('grant select (%s) on table public.workspaces to authenticated', ws_select_cols);
    end if;
    if ws_update_cols is not null then
      execute format('grant update (%s) on table public.workspaces to authenticated', ws_update_cols);
    end if;
    grant all on table public.workspaces to service_role;
  end if;

  -- 2. public.social_accounts: hide access_token_enc; lock anti-ban counters to service_role
  if to_regclass('public.social_accounts') is not null then
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
      into sa_select_cols
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'social_accounts'
       and column_name not in ('access_token_enc');

    select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
      into sa_update_cols
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'social_accounts'
       and column_name in ('is_active', 'is_pinned', 'is_hidden', 'updated_at');

    revoke all on table public.social_accounts from authenticated, anon;
    if sa_select_cols is not null then
      execute format('grant select (%s) on table public.social_accounts to authenticated', sa_select_cols);
    end if;
    if sa_update_cols is not null then
      execute format('grant update (%s) on table public.social_accounts to authenticated', sa_update_cols);
    end if;
    grant all on table public.social_accounts to service_role;
  end if;

  -- 3. public.mcp_proxy_connections: hide api_key_enc from authenticated
  if to_regclass('public.mcp_proxy_connections') is not null then
    select string_agg(quote_ident(column_name), ', ' order by ordinal_position)
      into mp_select_cols
      from information_schema.columns
     where table_schema = 'public'
       and table_name = 'mcp_proxy_connections'
       and column_name not in ('api_key_enc');

    revoke all on table public.mcp_proxy_connections from authenticated, anon;
    if mp_select_cols is not null then
      execute format('grant select (%s) on table public.mcp_proxy_connections to authenticated', mp_select_cols);
    end if;
    grant all on table public.mcp_proxy_connections to service_role;
  end if;
end $$;
