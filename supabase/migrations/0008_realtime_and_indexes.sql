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
