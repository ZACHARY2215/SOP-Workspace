-- ============================================================================
-- SOP Workspace - Performance Indexes, RLS InitPlan, FTS & Feature Schema
-- Migration: 003_perf_rls_and_workspace_features.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. PRIVATE SCHEMA ROLE HELPER (Resolves Security Advisor 0029 + RLS speed)
-- ----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.get_my_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = (SELECT auth.uid());
$$;

REVOKE ALL ON FUNCTION private.get_my_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_my_role() TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. EXTEND public.sops FOR PINNING, VERIFICATION & VERSIONING
-- ----------------------------------------------------------------------------
ALTER TABLE public.sops
  ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS current_version integer NOT NULL DEFAULT 1 CHECK (current_version >= 1);

-- ----------------------------------------------------------------------------
-- 3. NEW FEATURE TABLES: ACKNOWLEDGMENTS, STEP FLAGS & VERSION SNAPSHOTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sop_acknowledgments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sop_id uuid NOT NULL REFERENCES public.sops(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  acknowledged_version integer NOT NULL CHECK (acknowledged_version >= 1),
  acknowledged_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sop_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.sop_step_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sop_id uuid NOT NULL REFERENCES public.sops(id) ON DELETE CASCADE,
  step_id uuid REFERENCES public.sop_steps(id) ON DELETE SET NULL,
  step_title_snapshot text NOT NULL CHECK (btrim(step_title_snapshot) <> ''),
  reported_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  note text NOT NULL CHECK (btrim(note) <> ''),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sop_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sop_id uuid NOT NULL REFERENCES public.sops(id) ON DELETE CASCADE,
  version_number integer NOT NULL CHECK (version_number >= 1),
  title text NOT NULL CHECK (btrim(title) <> ''),
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  status public.sop_status NOT NULL,
  steps_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  change_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (sop_id, version_number)
);

-- ----------------------------------------------------------------------------
-- 4. REWRITE ALL RLS POLICIES USING (SELECT auth.uid()) & (SELECT private.get_my_role())
-- ----------------------------------------------------------------------------

-- profiles (merge duplicate UPDATE policies into single policy)
DROP POLICY IF EXISTS profiles_select_authenticated ON public.profiles;
CREATE POLICY profiles_select_authenticated
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
DROP POLICY IF EXISTS profiles_update_ceo ON public.profiles;
DROP POLICY IF EXISTS profiles_update_rbac ON public.profiles;
CREATE POLICY profiles_update_rbac
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.get_my_role()) = 'ceo'
    OR id = (SELECT auth.uid())
  )
  WITH CHECK (
    (SELECT private.get_my_role()) = 'ceo'
    OR (
      id = (SELECT auth.uid())
      AND role = (SELECT private.get_my_role())
    )
  );

-- categories
DROP POLICY IF EXISTS categories_select_authenticated ON public.categories;
CREATE POLICY categories_select_authenticated
  ON public.categories
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS categories_insert_manager_ceo ON public.categories;
CREATE POLICY categories_insert_manager_ceo
  ON public.categories
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS categories_update_manager_ceo ON public.categories;
CREATE POLICY categories_update_manager_ceo
  ON public.categories
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'))
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS categories_delete_manager_ceo ON public.categories;
CREATE POLICY categories_delete_manager_ceo
  ON public.categories
  FOR DELETE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

-- sops
DROP POLICY IF EXISTS sops_select_authenticated ON public.sops;
CREATE POLICY sops_select_authenticated
  ON public.sops
  FOR SELECT
  TO authenticated
  USING (
    status = 'published'
    OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
  );

DROP POLICY IF EXISTS sops_insert_manager_ceo ON public.sops;
CREATE POLICY sops_insert_manager_ceo
  ON public.sops
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    AND (created_by IS NULL OR created_by = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS sops_update_manager_ceo ON public.sops;
CREATE POLICY sops_update_manager_ceo
  ON public.sops
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'))
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS sops_delete_rbac ON public.sops;
CREATE POLICY sops_delete_rbac
  ON public.sops
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.get_my_role()) = 'ceo'
    OR (
      (SELECT private.get_my_role()) = 'manager'
      AND created_by = (SELECT auth.uid())
    )
  );

-- sop_steps
DROP POLICY IF EXISTS sop_steps_select_authenticated ON public.sop_steps;
CREATE POLICY sop_steps_select_authenticated
  ON public.sop_steps
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_steps.sop_id
        AND (
          s.status = 'published'
          OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
        )
    )
  );

DROP POLICY IF EXISTS sop_steps_insert_manager_ceo ON public.sop_steps;
CREATE POLICY sop_steps_insert_manager_ceo
  ON public.sop_steps
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS sop_steps_update_manager_ceo ON public.sop_steps;
CREATE POLICY sop_steps_update_manager_ceo
  ON public.sop_steps
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'))
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS sop_steps_delete_manager_ceo ON public.sop_steps;
CREATE POLICY sop_steps_delete_manager_ceo
  ON public.sop_steps
  FOR DELETE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

-- audit_logs
DROP POLICY IF EXISTS audit_logs_select_ceo ON public.audit_logs;
CREATE POLICY audit_logs_select_ceo
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING ((SELECT private.get_my_role()) = 'ceo');

DROP POLICY IF EXISTS audit_logs_insert_authenticated ON public.audit_logs;
CREATE POLICY audit_logs_insert_authenticated
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = (SELECT auth.uid()));

-- sop_acknowledgments
ALTER TABLE public.sop_acknowledgments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sop_ack_select_rbac ON public.sop_acknowledgments;
CREATE POLICY sop_ack_select_rbac
  ON public.sop_acknowledgments
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
  );

DROP POLICY IF EXISTS sop_ack_insert_own ON public.sop_acknowledgments;
CREATE POLICY sop_ack_insert_own
  ON public.sop_acknowledgments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_acknowledgments.sop_id
        AND (
          s.status = 'published'
          OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
        )
    )
  );

DROP POLICY IF EXISTS sop_ack_update_own ON public.sop_acknowledgments;
CREATE POLICY sop_ack_update_own
  ON public.sop_acknowledgments
  FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_acknowledgments.sop_id
        AND (
          s.status = 'published'
          OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
        )
    )
  );

-- sop_step_flags
ALTER TABLE public.sop_step_flags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sop_flags_select_rbac ON public.sop_step_flags;
CREATE POLICY sop_flags_select_rbac
  ON public.sop_step_flags
  FOR SELECT
  TO authenticated
  USING (
    reported_by = (SELECT auth.uid())
    OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
  );

DROP POLICY IF EXISTS sop_flags_insert_authenticated ON public.sop_step_flags;
CREATE POLICY sop_flags_insert_authenticated
  ON public.sop_step_flags
  FOR INSERT
  TO authenticated
  WITH CHECK (
    reported_by = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_step_flags.sop_id
        AND (
          s.status = 'published'
          OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
        )
    )
  );

DROP POLICY IF EXISTS sop_flags_update_manager_ceo ON public.sop_step_flags;
CREATE POLICY sop_flags_update_manager_ceo
  ON public.sop_step_flags
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'))
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

-- sop_versions (Manager & CEO only)
ALTER TABLE public.sop_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sop_versions_select_manager_ceo ON public.sop_versions;
CREATE POLICY sop_versions_select_manager_ceo
  ON public.sop_versions
  FOR SELECT
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS sop_versions_insert_manager_ceo ON public.sop_versions;
CREATE POLICY sop_versions_insert_manager_ceo
  ON public.sop_versions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    AND (created_by IS NULL OR created_by = (SELECT auth.uid()))
  );

-- storage.objects policies rewritten with initPlan wrappers
DROP POLICY IF EXISTS sop_images_select_authenticated ON storage.objects;
CREATE POLICY sop_images_select_authenticated
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'sop-images'
    AND (
      (SELECT private.get_my_role()) IN ('manager', 'ceo')
      OR EXISTS (
        SELECT 1
        FROM public.sops s
        WHERE s.id::text = (storage.foldername(name))[1]
          AND s.status = 'published'
      )
    )
  );

DROP POLICY IF EXISTS sop_images_insert_manager_ceo ON storage.objects;
CREATE POLICY sop_images_insert_manager_ceo
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'sop-images'
    AND (SELECT private.get_my_role()) IN ('manager', 'ceo')
  );

DROP POLICY IF EXISTS sop_images_update_manager_ceo ON storage.objects;
CREATE POLICY sop_images_update_manager_ceo
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'sop-images'
    AND (SELECT private.get_my_role()) IN ('manager', 'ceo')
  )
  WITH CHECK (
    bucket_id = 'sop-images'
    AND (SELECT private.get_my_role()) IN ('manager', 'ceo')
  );

DROP POLICY IF EXISTS sop_images_delete_manager_ceo ON storage.objects;
CREATE POLICY sop_images_delete_manager_ceo
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'sop-images'
    AND (SELECT private.get_my_role()) IN ('manager', 'ceo')
  );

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

-- Safe to remove old public.get_my_role() now that every policy uses private.get_my_role()
DROP FUNCTION IF EXISTS public.get_my_role();

-- ----------------------------------------------------------------------------
-- 5. TARGETED INDEXES: ALL FOREIGN KEYS, COMPOSITES & FULL-TEXT SEARCH (GIN)
-- ----------------------------------------------------------------------------

-- Drop redundant single-column indexes superseded by composites below
DROP INDEX IF EXISTS public.idx_sops_category_id;
DROP INDEX IF EXISTS public.idx_sops_status;

-- Unindexed FK coverage on existing & new tables
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id
  ON public.audit_logs (actor_id);
CREATE INDEX IF NOT EXISTS idx_categories_created_by
  ON public.categories (created_by);
CREATE INDEX IF NOT EXISTS idx_sops_verified_by
  ON public.sops (verified_by);
CREATE INDEX IF NOT EXISTS idx_sop_acknowledgments_user_id
  ON public.sop_acknowledgments (user_id);
CREATE INDEX IF NOT EXISTS idx_sop_step_flags_step_id
  ON public.sop_step_flags (step_id);
CREATE INDEX IF NOT EXISTS idx_sop_step_flags_reported_by
  ON public.sop_step_flags (reported_by);
CREATE INDEX IF NOT EXISTS idx_sop_step_flags_resolved_by
  ON public.sop_step_flags (resolved_by);
CREATE INDEX IF NOT EXISTS idx_sop_versions_created_by
  ON public.sop_versions (created_by);
CREATE INDEX IF NOT EXISTS idx_sop_versions_category_id
  ON public.sop_versions (category_id);

-- Composite indexes aligned with real filter/sort queries
CREATE INDEX IF NOT EXISTS idx_sops_pinned_status_updated
  ON public.sops (is_pinned DESC, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sops_category_status_updated
  ON public.sops (category_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sops_status_updated
  ON public.sops (status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_profiles_role_created_at
  ON public.profiles (role, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity_created
  ON public.audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sop_acknowledgments_sop_version
  ON public.sop_acknowledgments (sop_id, acknowledged_version);
CREATE INDEX IF NOT EXISTS idx_sop_step_flags_sop_status
  ON public.sop_step_flags (sop_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sop_versions_sop_version_desc
  ON public.sop_versions (sop_id, version_number DESC);

-- Generated tsvector columns + GIN indexes for instant full-text search
ALTER TABLE public.sops
  ADD COLUMN IF NOT EXISTS search_vector tsvector
  GENERATED ALWAYS AS (to_tsvector('english', coalesce(title, ''))) STORED;

ALTER TABLE public.sop_steps
  ADD COLUMN IF NOT EXISTS search_vector tsvector
  GENERATED ALWAYS AS (
    to_tsvector(
      'english',
      coalesce(title, '') || ' ' || regexp_replace(coalesce(description, ''), '<[^>]+>', ' ', 'g')
    )
  ) STORED;

CREATE INDEX IF NOT EXISTS idx_sops_search_vector
  ON public.sops USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_sop_steps_search_vector
  ON public.sop_steps USING GIN (search_vector);

-- ----------------------------------------------------------------------------
-- 6. BACKFILL INITIAL VERSION SNAPSHOTS FOR EXISTING SOPs
-- ----------------------------------------------------------------------------
INSERT INTO public.sop_versions (
  sop_id,
  version_number,
  title,
  category_id,
  status,
  steps_snapshot,
  created_by,
  change_note,
  created_at
)
SELECT
  s.id,
  s.current_version,
  s.title,
  s.category_id,
  s.status,
  COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', st.id,
          'step_order', st.step_order,
          'title', st.title,
          'description', st.description,
          'image_path', st.image_path
        )
        ORDER BY st.step_order ASC
      )
      FROM public.sop_steps st
      WHERE st.sop_id = s.id
    ),
    '[]'::jsonb
  ),
  s.created_by,
  'Initial baseline version',
  s.created_at
FROM public.sops s
WHERE NOT EXISTS (
  SELECT 1
  FROM public.sop_versions v
  WHERE v.sop_id = s.id AND v.version_number = s.current_version
)
ON CONFLICT (sop_id, version_number) DO NOTHING;
