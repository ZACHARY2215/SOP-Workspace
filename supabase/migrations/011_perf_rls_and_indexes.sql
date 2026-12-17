-- ============================================================================
-- SOP Workspace - Performance Hardening: Scalar RLS InitPlans & Composite Indexes
-- Migration: 011_perf_rls_and_indexes.sql
-- Safe & idempotent: re-runnable in Supabase SQL Editor on eu-west-2.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Evaluate auth.uid() once per statement inside get_my_role()
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = (SELECT auth.uid());
$$;

REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Wrap remaining raw auth.uid() calls in (SELECT auth.uid()) InitPlans
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()) AND role = public.get_my_role());

DROP POLICY IF EXISTS audit_logs_insert_authenticated ON public.audit_logs;
CREATE POLICY audit_logs_insert_authenticated
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS avatars_insert_own ON storage.objects;
CREATE POLICY avatars_insert_own
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS avatars_update_own ON storage.objects;
CREATE POLICY avatars_update_own
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

DROP POLICY IF EXISTS avatars_delete_own ON storage.objects;
CREATE POLICY avatars_delete_own
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

-- ----------------------------------------------------------------------------
-- 3. Composite & FK B-Tree Indexes for Hot Read Paths (Dashboard, Reader, Chat)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_sops_status_pinned_updated
  ON public.sops (status, is_pinned DESC, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_sops_created_by_status
  ON public.sops (created_by, status);

CREATE INDEX IF NOT EXISTS idx_sop_bookmarks_user_sop
  ON public.sop_bookmarks (user_id, sop_id);

CREATE INDEX IF NOT EXISTS idx_sop_step_flags_sop_status
  ON public.sop_step_flags (sop_id, status);

CREATE INDEX IF NOT EXISTS idx_sop_acknowledgments_sop_user
  ON public.sop_acknowledgments (sop_id, user_id);

CREATE INDEX IF NOT EXISTS idx_sop_versions_sop_ver
  ON public.sop_versions (sop_id, version_number DESC);

CREATE INDEX IF NOT EXISTS idx_chat_messages_channel_created
  ON public.chat_messages (channel_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_chat_channel_members_user_channel
  ON public.chat_channel_members (user_id, channel_id);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread_created
  ON public.notifications (user_id, is_read, created_at DESC);
