-- ============================================================================
-- SOP Workspace - AI Guided SOP Studio (Visual Placeholders, Spotlight Boxes,
-- Voice-Over Scripts, Knowledge Check Quizzes, & Worker Draft Authoring RBAC)
-- Migration: 008_ai_guided_sop_studio.sql
-- ============================================================================

-- 1. Extend sop_steps with AI visual placeholders, narration scripts, & callout boxes
ALTER TABLE public.sop_steps
  ADD COLUMN IF NOT EXISTS image_hint text,
  ADD COLUMN IF NOT EXISTS narration_script text,
  ADD COLUMN IF NOT EXISTS callout_box jsonb;

-- 2. Quiz Questions per SOP
CREATE TABLE IF NOT EXISTS public.sop_quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sop_id uuid NOT NULL REFERENCES public.sops(id) ON DELETE CASCADE,
  question_order integer NOT NULL DEFAULT 0 CHECK (question_order >= 0),
  question text NOT NULL CHECK (btrim(question) <> ''),
  options jsonb NOT NULL,
  correct_index integer NOT NULL CHECK (correct_index >= 0),
  explanation text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sop_quiz_questions_sop_order
  ON public.sop_quiz_questions (sop_id, question_order);

-- 3. Quiz Attempts (tracks entered name, score, pass/fail, attempt_number for retakes)
CREATE TABLE IF NOT EXISTS public.sop_quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sop_id uuid NOT NULL REFERENCES public.sops(id) ON DELETE CASCADE,
  sop_version integer NOT NULL DEFAULT 1 CHECK (sop_version >= 1),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  entered_name text NOT NULL CHECK (btrim(entered_name) <> ''),
  score integer NOT NULL CHECK (score >= 0),
  total_questions integer NOT NULL CHECK (total_questions >= 1),
  passed boolean NOT NULL DEFAULT false,
  attempt_number integer NOT NULL DEFAULT 1 CHECK (attempt_number >= 1),
  answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sop_quiz_attempts_sop_user_ver
  ON public.sop_quiz_attempts (sop_id, user_id, sop_version, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_sop_quiz_attempts_user_id
  ON public.sop_quiz_attempts (user_id);

-- 4. Update RBAC RLS policies so Workers can author & manage their own Draft SOPs
-- while Managers & CEO retain full authoring, publishing, and review powers.

-- sops
DROP POLICY IF EXISTS sops_select_authenticated ON public.sops;
CREATE POLICY sops_select_authenticated
  ON public.sops
  FOR SELECT
  TO authenticated
  USING (
    status = 'published'
    OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR created_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS sops_insert_manager_ceo ON public.sops;
DROP POLICY IF EXISTS sops_insert_rbac ON public.sops;
CREATE POLICY sops_insert_rbac
  ON public.sops
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      (SELECT private.get_my_role()) IN ('manager', 'ceo')
      OR status = 'draft'
    )
    AND (created_by IS NULL OR created_by = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS sops_update_manager_ceo ON public.sops;
DROP POLICY IF EXISTS sops_update_rbac ON public.sops;
CREATE POLICY sops_update_rbac
  ON public.sops
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR (status = 'draft' AND created_by = (SELECT auth.uid()))
  )
  WITH CHECK (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR (status = 'draft' AND created_by = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS sops_delete_rbac ON public.sops;
CREATE POLICY sops_delete_rbac
  ON public.sops
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.get_my_role()) = 'ceo'
    OR ((SELECT private.get_my_role()) = 'manager' AND created_by = (SELECT auth.uid()))
    OR (status = 'draft' AND created_by = (SELECT auth.uid()))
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
          OR s.created_by = (SELECT auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS sop_steps_insert_manager_ceo ON public.sop_steps;
DROP POLICY IF EXISTS sop_steps_insert_rbac ON public.sop_steps;
CREATE POLICY sop_steps_insert_rbac
  ON public.sop_steps
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_steps.sop_id
        AND s.status = 'draft'
        AND s.created_by = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS sop_steps_update_manager_ceo ON public.sop_steps;
DROP POLICY IF EXISTS sop_steps_update_rbac ON public.sop_steps;
CREATE POLICY sop_steps_update_rbac
  ON public.sop_steps
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_steps.sop_id
        AND s.status = 'draft'
        AND s.created_by = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_steps.sop_id
        AND s.status = 'draft'
        AND s.created_by = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS sop_steps_delete_manager_ceo ON public.sop_steps;
DROP POLICY IF EXISTS sop_steps_delete_rbac ON public.sop_steps;
CREATE POLICY sop_steps_delete_rbac
  ON public.sop_steps
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_steps.sop_id
        AND s.status = 'draft'
        AND s.created_by = (SELECT auth.uid())
    )
  );

-- sop_versions
DROP POLICY IF EXISTS sop_versions_select_manager_ceo ON public.sop_versions;
DROP POLICY IF EXISTS sop_versions_select_rbac ON public.sop_versions;
CREATE POLICY sop_versions_select_rbac
  ON public.sop_versions
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_versions.sop_id
        AND s.status = 'draft'
        AND s.created_by = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS sop_versions_insert_manager_ceo ON public.sop_versions;
DROP POLICY IF EXISTS sop_versions_insert_rbac ON public.sop_versions;
CREATE POLICY sop_versions_insert_rbac
  ON public.sop_versions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_versions.sop_id
        AND s.status = 'draft'
        AND s.created_by = (SELECT auth.uid())
    )
  );

-- storage.objects (sop-images)
DROP POLICY IF EXISTS sop_images_insert_manager_ceo ON storage.objects;
DROP POLICY IF EXISTS sop_images_insert_authenticated ON storage.objects;
CREATE POLICY sop_images_insert_authenticated
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'sop-images'
    AND (SELECT auth.uid()) IS NOT NULL
  );

DROP POLICY IF EXISTS sop_images_update_manager_ceo ON storage.objects;
DROP POLICY IF EXISTS sop_images_update_rbac ON storage.objects;
CREATE POLICY sop_images_update_rbac
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'sop-images'
    AND (
      (SELECT private.get_my_role()) IN ('manager', 'ceo')
      OR owner = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    bucket_id = 'sop-images'
    AND (
      (SELECT private.get_my_role()) IN ('manager', 'ceo')
      OR owner = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS sop_images_delete_manager_ceo ON storage.objects;
DROP POLICY IF EXISTS sop_images_delete_rbac ON storage.objects;
CREATE POLICY sop_images_delete_rbac
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'sop-images'
    AND (
      (SELECT private.get_my_role()) IN ('manager', 'ceo')
      OR owner = (SELECT auth.uid())
    )
  );

-- 5. Enable RLS on sop_quiz_questions & sop_quiz_attempts
ALTER TABLE public.sop_quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sop_quiz_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sop_quiz_questions_select_authenticated ON public.sop_quiz_questions;
CREATE POLICY sop_quiz_questions_select_authenticated
  ON public.sop_quiz_questions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_quiz_questions.sop_id
        AND (
          s.status = 'published'
          OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
          OR s.created_by = (SELECT auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS sop_quiz_questions_insert_rbac ON public.sop_quiz_questions;
CREATE POLICY sop_quiz_questions_insert_rbac
  ON public.sop_quiz_questions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_quiz_questions.sop_id
        AND s.status = 'draft'
        AND s.created_by = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS sop_quiz_questions_update_rbac ON public.sop_quiz_questions;
CREATE POLICY sop_quiz_questions_update_rbac
  ON public.sop_quiz_questions
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_quiz_questions.sop_id
        AND s.status = 'draft'
        AND s.created_by = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_quiz_questions.sop_id
        AND s.status = 'draft'
        AND s.created_by = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS sop_quiz_questions_delete_rbac ON public.sop_quiz_questions;
CREATE POLICY sop_quiz_questions_delete_rbac
  ON public.sop_quiz_questions
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR EXISTS (
      SELECT 1
      FROM public.sops s
      WHERE s.id = sop_quiz_questions.sop_id
        AND s.status = 'draft'
        AND s.created_by = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS sop_quiz_attempts_select_rbac ON public.sop_quiz_attempts;
CREATE POLICY sop_quiz_attempts_select_rbac
  ON public.sop_quiz_attempts
  FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
  );

DROP POLICY IF EXISTS sop_quiz_attempts_insert_own ON public.sop_quiz_attempts;
CREATE POLICY sop_quiz_attempts_insert_own
  ON public.sop_quiz_attempts
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
