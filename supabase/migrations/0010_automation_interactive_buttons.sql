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
