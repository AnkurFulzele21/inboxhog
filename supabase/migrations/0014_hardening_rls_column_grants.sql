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
