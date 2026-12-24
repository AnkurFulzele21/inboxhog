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
