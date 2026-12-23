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
