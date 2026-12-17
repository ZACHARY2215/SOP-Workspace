-- 009_ops_tracks_runs.sql
-- Adds Onboarding Training Tracks, Track Assignments, and Repeatable SOP Runs (Execution Logs).

-- ----------------------------------------------------------------------------
-- 1. TRAINING TRACKS & ASSIGNMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.training_tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.training_track_sops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  track_id uuid NOT NULL REFERENCES public.training_tracks(id) ON DELETE CASCADE,
  sop_id uuid NOT NULL REFERENCES public.sops(id) ON DELETE CASCADE,
  item_order integer NOT NULL CHECK (item_order >= 0),
  UNIQUE (track_id, sop_id)
);

CREATE TABLE IF NOT EXISTS public.training_track_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  track_id uuid NOT NULL REFERENCES public.training_tracks(id) ON DELETE CASCADE,
  target_role public.user_role,
  target_user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  due_date date,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT training_track_assignments_target_chk
    CHECK ((target_role IS NOT NULL) <> (target_user_id IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_track_assign_role_uniq
  ON public.training_track_assignments (track_id, target_role)
  WHERE target_role IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_track_assign_user_uniq
  ON public.training_track_assignments (track_id, target_user_id)
  WHERE target_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_training_tracks_created_by
  ON public.training_tracks (created_by);

CREATE INDEX IF NOT EXISTS idx_training_track_sops_track_order
  ON public.training_track_sops (track_id, item_order);

CREATE INDEX IF NOT EXISTS idx_training_track_sops_sop_id
  ON public.training_track_sops (sop_id);

CREATE INDEX IF NOT EXISTS idx_training_track_assignments_track_id
  ON public.training_track_assignments (track_id);

CREATE INDEX IF NOT EXISTS idx_training_track_assignments_target_user_id
  ON public.training_track_assignments (target_user_id);

CREATE INDEX IF NOT EXISTS idx_training_track_assignments_target_role
  ON public.training_track_assignments (target_role);

CREATE INDEX IF NOT EXISTS idx_training_track_assignments_assigned_by
  ON public.training_track_assignments (assigned_by);

-- ----------------------------------------------------------------------------
-- 2. REPEATABLE SOP RUNS (EXECUTION LOGS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sop_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sop_id uuid REFERENCES public.sops(id) ON DELETE SET NULL,
  sop_version integer NOT NULL DEFAULT 1,
  sop_title_snapshot text NOT NULL,
  run_label text NOT NULL,
  started_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  total_steps integer NOT NULL DEFAULT 0 CHECK (total_steps >= 0),
  completed_steps integer NOT NULL DEFAULT 0 CHECK (completed_steps >= 0),
  signoff_name text,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sop_run_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.sop_runs(id) ON DELETE CASCADE,
  step_id uuid REFERENCES public.sop_steps(id) ON DELETE SET NULL,
  step_order integer NOT NULL CHECK (step_order >= 0),
  step_title_snapshot text NOT NULL,
  is_completed boolean NOT NULL DEFAULT false,
  note text,
  completed_at timestamptz,
  UNIQUE (run_id, step_order)
);

CREATE INDEX IF NOT EXISTS idx_sop_runs_sop_id
  ON public.sop_runs (sop_id);

CREATE INDEX IF NOT EXISTS idx_sop_runs_started_by
  ON public.sop_runs (started_by);

CREATE INDEX IF NOT EXISTS idx_sop_runs_status_started_at
  ON public.sop_runs (status, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_sop_run_steps_run_order
  ON public.sop_run_steps (run_id, step_order);

CREATE INDEX IF NOT EXISTS idx_sop_run_steps_step_id
  ON public.sop_run_steps (step_id);

-- ----------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (initplan-safe, single policy per action)
-- ----------------------------------------------------------------------------
ALTER TABLE public.training_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_track_sops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_track_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sop_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sop_run_steps ENABLE ROW LEVEL SECURITY;

-- training_tracks
DROP POLICY IF EXISTS training_tracks_select_authenticated ON public.training_tracks;
CREATE POLICY training_tracks_select_authenticated
  ON public.training_tracks
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS training_tracks_insert_manager_ceo ON public.training_tracks;
CREATE POLICY training_tracks_insert_manager_ceo
  ON public.training_tracks
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS training_tracks_update_manager_ceo ON public.training_tracks;
CREATE POLICY training_tracks_update_manager_ceo
  ON public.training_tracks
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'))
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS training_tracks_delete_manager_ceo ON public.training_tracks;
CREATE POLICY training_tracks_delete_manager_ceo
  ON public.training_tracks
  FOR DELETE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

-- training_track_sops
DROP POLICY IF EXISTS training_track_sops_select_authenticated ON public.training_track_sops;
CREATE POLICY training_track_sops_select_authenticated
  ON public.training_track_sops
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS training_track_sops_insert_manager_ceo ON public.training_track_sops;
CREATE POLICY training_track_sops_insert_manager_ceo
  ON public.training_track_sops
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS training_track_sops_update_manager_ceo ON public.training_track_sops;
CREATE POLICY training_track_sops_update_manager_ceo
  ON public.training_track_sops
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'))
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS training_track_sops_delete_manager_ceo ON public.training_track_sops;
CREATE POLICY training_track_sops_delete_manager_ceo
  ON public.training_track_sops
  FOR DELETE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

-- training_track_assignments
DROP POLICY IF EXISTS training_track_assignments_select_rbac ON public.training_track_assignments;
CREATE POLICY training_track_assignments_select_rbac
  ON public.training_track_assignments
  FOR SELECT
  TO authenticated
  USING (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR target_user_id = (SELECT auth.uid())
    OR target_role = (SELECT private.get_my_role())
  );

DROP POLICY IF EXISTS training_track_assignments_insert_manager_ceo ON public.training_track_assignments;
CREATE POLICY training_track_assignments_insert_manager_ceo
  ON public.training_track_assignments
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS training_track_assignments_update_manager_ceo ON public.training_track_assignments;
CREATE POLICY training_track_assignments_update_manager_ceo
  ON public.training_track_assignments
  FOR UPDATE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'))
  WITH CHECK ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

DROP POLICY IF EXISTS training_track_assignments_delete_manager_ceo ON public.training_track_assignments;
CREATE POLICY training_track_assignments_delete_manager_ceo
  ON public.training_track_assignments
  FOR DELETE
  TO authenticated
  USING ((SELECT private.get_my_role()) IN ('manager', 'ceo'));

-- sop_runs
DROP POLICY IF EXISTS sop_runs_select_rbac ON public.sop_runs;
CREATE POLICY sop_runs_select_rbac
  ON public.sop_runs
  FOR SELECT
  TO authenticated
  USING (
    started_by = (SELECT auth.uid())
    OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
  );

DROP POLICY IF EXISTS sop_runs_insert_own ON public.sop_runs;
CREATE POLICY sop_runs_insert_own
  ON public.sop_runs
  FOR INSERT
  TO authenticated
  WITH CHECK (started_by = (SELECT auth.uid()));

DROP POLICY IF EXISTS sop_runs_update_rbac ON public.sop_runs;
CREATE POLICY sop_runs_update_rbac
  ON public.sop_runs
  FOR UPDATE
  TO authenticated
  USING (
    started_by = (SELECT auth.uid())
    OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
  )
  WITH CHECK (
    started_by = (SELECT auth.uid())
    OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
  );

DROP POLICY IF EXISTS sop_runs_delete_rbac ON public.sop_runs;
CREATE POLICY sop_runs_delete_rbac
  ON public.sop_runs
  FOR DELETE
  TO authenticated
  USING (
    (SELECT private.get_my_role()) IN ('manager', 'ceo')
    OR (started_by = (SELECT auth.uid()) AND status = 'in_progress')
  );

-- sop_run_steps
DROP POLICY IF EXISTS sop_run_steps_select_rbac ON public.sop_run_steps;
CREATE POLICY sop_run_steps_select_rbac
  ON public.sop_run_steps
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.sop_runs r
      WHERE r.id = sop_run_steps.run_id
        AND (
          r.started_by = (SELECT auth.uid())
          OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
        )
    )
  );

DROP POLICY IF EXISTS sop_run_steps_insert_rbac ON public.sop_run_steps;
CREATE POLICY sop_run_steps_insert_rbac
  ON public.sop_run_steps
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.sop_runs r
      WHERE r.id = sop_run_steps.run_id
        AND (
          r.started_by = (SELECT auth.uid())
          OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
        )
    )
  );

DROP POLICY IF EXISTS sop_run_steps_update_rbac ON public.sop_run_steps;
CREATE POLICY sop_run_steps_update_rbac
  ON public.sop_run_steps
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.sop_runs r
      WHERE r.id = sop_run_steps.run_id
        AND (
          r.started_by = (SELECT auth.uid())
          OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.sop_runs r
      WHERE r.id = sop_run_steps.run_id
        AND (
          r.started_by = (SELECT auth.uid())
          OR (SELECT private.get_my_role()) IN ('manager', 'ceo')
        )
    )
  );

DROP POLICY IF EXISTS sop_run_steps_delete_rbac ON public.sop_run_steps;
CREATE POLICY sop_run_steps_delete_rbac
  ON public.sop_run_steps
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.sop_runs r
      WHERE r.id = sop_run_steps.run_id
        AND (
          (SELECT private.get_my_role()) IN ('manager', 'ceo')
          OR (r.started_by = (SELECT auth.uid()) AND r.status = 'in_progress')
        )
    )
  );
