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
