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
