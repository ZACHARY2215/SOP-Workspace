-- ============================================================================
-- SOP Workspace - Security Hardening & Audit Logs
-- Migration: 002_security_hardening.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. LOCK DOWN SECURITY DEFINER FUNCTION GRANTS (Advisors 0028 / 0029)
-- ----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_my_role() FROM anon;

-- ----------------------------------------------------------------------------
-- 2. TIGHTEN sop-images STORAGE RLS (Workers only read images of published SOPs)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS sop_images_select_authenticated ON storage.objects;
CREATE POLICY sop_images_select_authenticated
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'sop-images'
    AND (
      public.get_my_role() IN ('manager', 'ceo')
      OR EXISTS (
        SELECT 1
        FROM public.sops s
        WHERE s.id::text = (storage.foldername(name))[1]
          AND s.status = 'published'
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 3. IMMUTABLE AUDIT LOGS TABLE (CEO read-only, authenticated append-only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (btrim(action) <> ''),
  entity_type text NOT NULL CHECK (btrim(entity_type) <> ''),
  entity_id text,
  summary text NOT NULL CHECK (btrim(summary) <> ''),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_logs_select_ceo ON public.audit_logs;
CREATE POLICY audit_logs_select_ceo
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (public.get_my_role() = 'ceo');

DROP POLICY IF EXISTS audit_logs_insert_authenticated ON public.audit_logs;
CREATE POLICY audit_logs_insert_authenticated
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = auth.uid());
