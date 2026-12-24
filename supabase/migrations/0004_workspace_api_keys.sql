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
