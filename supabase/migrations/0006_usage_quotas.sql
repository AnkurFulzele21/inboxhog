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
