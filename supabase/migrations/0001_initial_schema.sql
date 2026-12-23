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
