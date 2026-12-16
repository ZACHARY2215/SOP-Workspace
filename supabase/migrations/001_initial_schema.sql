-- ============================================================================
-- SOP Workspace - Initial Database Schema, RBAC Triggers, RLS & Storage
-- Migration: 001_initial_schema.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ENUMS
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('ceo', 'manager', 'worker');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'sop_status') THEN
    CREATE TYPE public.sop_status AS ENUM ('draft', 'published');
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 2. TABLES & CONSTRAINTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  email text,
  avatar_url text,
  role public.user_role NOT NULL DEFAULT 'worker',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (btrim(name) <> ''),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS categories_name_lower_idx
  ON public.categories (lower(btrim(name)));

CREATE TABLE IF NOT EXISTS public.sops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (btrim(title) <> ''),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  status public.sop_status NOT NULL DEFAULT 'published',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sops_category_id ON public.sops (category_id);
CREATE INDEX IF NOT EXISTS idx_sops_status ON public.sops (status);
CREATE INDEX IF NOT EXISTS idx_sops_created_by ON public.sops (created_by);
CREATE INDEX IF NOT EXISTS idx_sops_updated_at ON public.sops (updated_at DESC);

CREATE TABLE IF NOT EXISTS public.sop_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sop_id uuid NOT NULL REFERENCES public.sops(id) ON DELETE CASCADE,
  step_order integer NOT NULL CHECK (step_order >= 0),
  title text NOT NULL CHECK (btrim(title) <> ''),
  description text,
  image_path text
);

CREATE INDEX IF NOT EXISTS idx_sop_steps_sop_id_order
  ON public.sop_steps (sop_id, step_order);

-- ----------------------------------------------------------------------------
-- 3. FUNCTIONS & TRIGGERS
-- ----------------------------------------------------------------------------

-- Helper used by RLS policies to check the current user's role without
-- triggering recursive RLS evaluation on public.profiles.
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, service_role;

-- Auto-create profile row on auth.users insert.
-- Uses a transaction advisory lock to safely promote the very first user to 'ceo';
-- all subsequent signups default to 'worker'. Never trusts client-writable metadata for role.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  assigned_role public.user_role;
  derived_name text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('public.profiles.initial_ceo_bootstrap'));

  IF NOT EXISTS (SELECT 1 FROM public.profiles) THEN
    assigned_role := 'ceo';
  ELSE
    assigned_role := 'worker';
  END IF;

  derived_name := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), '');
  IF derived_name IS NULL AND NEW.email IS NOT NULL THEN
    derived_name := split_part(NEW.email, '@', 1);
  END IF;

  INSERT INTO public.profiles (id, full_name, email, avatar_url, role)
  VALUES (
    NEW.id,
    derived_name,
    NEW.email,
    NULLIF(btrim(COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', '')), ''),
    assigned_role
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Keep sops.updated_at current on every row update.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sops_set_updated_at ON public.sops;
CREATE TRIGGER trg_sops_set_updated_at
  BEFORE UPDATE ON public.sops
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sop_steps ENABLE ROW LEVEL SECURITY;

-- profiles
DROP POLICY IF EXISTS profiles_select_authenticated ON public.profiles;
CREATE POLICY profiles_select_authenticated
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = public.get_my_role());

DROP POLICY IF EXISTS profiles_update_ceo ON public.profiles;
CREATE POLICY profiles_update_ceo
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.get_my_role() = 'ceo')
  WITH CHECK (public.get_my_role() = 'ceo');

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
  WITH CHECK (public.get_my_role() IN ('manager', 'ceo'));

DROP POLICY IF EXISTS categories_update_manager_ceo ON public.categories;
CREATE POLICY categories_update_manager_ceo
  ON public.categories
  FOR UPDATE
  TO authenticated
  USING (public.get_my_role() IN ('manager', 'ceo'))
  WITH CHECK (public.get_my_role() IN ('manager', 'ceo'));

DROP POLICY IF EXISTS categories_delete_manager_ceo ON public.categories;
CREATE POLICY categories_delete_manager_ceo
  ON public.categories
  FOR DELETE
  TO authenticated
  USING (public.get_my_role() IN ('manager', 'ceo'));

-- sops
DROP POLICY IF EXISTS sops_select_authenticated ON public.sops;
CREATE POLICY sops_select_authenticated
  ON public.sops
  FOR SELECT
  TO authenticated
  USING (
    status = 'published'
    OR public.get_my_role() IN ('manager', 'ceo')
  );

DROP POLICY IF EXISTS sops_insert_manager_ceo ON public.sops;
CREATE POLICY sops_insert_manager_ceo
  ON public.sops
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_my_role() IN ('manager', 'ceo')
    AND (created_by IS NULL OR created_by = auth.uid())
  );

DROP POLICY IF EXISTS sops_update_manager_ceo ON public.sops;
CREATE POLICY sops_update_manager_ceo
  ON public.sops
  FOR UPDATE
  TO authenticated
  USING (public.get_my_role() IN ('manager', 'ceo'))
  WITH CHECK (public.get_my_role() IN ('manager', 'ceo'));

DROP POLICY IF EXISTS sops_delete_rbac ON public.sops;
CREATE POLICY sops_delete_rbac
  ON public.sops
  FOR DELETE
  TO authenticated
  USING (
    public.get_my_role() = 'ceo'
    OR (public.get_my_role() = 'manager' AND created_by = auth.uid())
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
        AND (s.status = 'published' OR public.get_my_role() IN ('manager', 'ceo'))
    )
  );

DROP POLICY IF EXISTS sop_steps_insert_manager_ceo ON public.sop_steps;
CREATE POLICY sop_steps_insert_manager_ceo
  ON public.sop_steps
  FOR INSERT
  TO authenticated
  WITH CHECK (public.get_my_role() IN ('manager', 'ceo'));

DROP POLICY IF EXISTS sop_steps_update_manager_ceo ON public.sop_steps;
CREATE POLICY sop_steps_update_manager_ceo
  ON public.sop_steps
  FOR UPDATE
  TO authenticated
  USING (public.get_my_role() IN ('manager', 'ceo'))
  WITH CHECK (public.get_my_role() IN ('manager', 'ceo'));

DROP POLICY IF EXISTS sop_steps_delete_manager_ceo ON public.sop_steps;
CREATE POLICY sop_steps_delete_manager_ceo
  ON public.sop_steps
  FOR DELETE
  TO authenticated
  USING (public.get_my_role() IN ('manager', 'ceo'));

-- ----------------------------------------------------------------------------
-- 5. SUPABASE STORAGE BUCKETS & POLICIES
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'sop-images',
  'sop-images',
  false,
  10485760, -- 10 MB
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  false,
  5242880, -- 5 MB
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- sop-images policies (path convention: {sop_id}/{step_id}.{ext})
DROP POLICY IF EXISTS sop_images_select_authenticated ON storage.objects;
CREATE POLICY sop_images_select_authenticated
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'sop-images');

DROP POLICY IF EXISTS sop_images_insert_manager_ceo ON storage.objects;
CREATE POLICY sop_images_insert_manager_ceo
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'sop-images'
    AND public.get_my_role() IN ('manager', 'ceo')
  );

DROP POLICY IF EXISTS sop_images_update_manager_ceo ON storage.objects;
CREATE POLICY sop_images_update_manager_ceo
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'sop-images'
    AND public.get_my_role() IN ('manager', 'ceo')
  )
  WITH CHECK (
    bucket_id = 'sop-images'
    AND public.get_my_role() IN ('manager', 'ceo')
  );

DROP POLICY IF EXISTS sop_images_delete_manager_ceo ON storage.objects;
CREATE POLICY sop_images_delete_manager_ceo
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'sop-images'
    AND public.get_my_role() IN ('manager', 'ceo')
  );

-- avatars policies (path convention: {user_id}/{filename})
DROP POLICY IF EXISTS avatars_select_authenticated ON storage.objects;
CREATE POLICY avatars_select_authenticated
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS avatars_insert_own ON storage.objects;
CREATE POLICY avatars_insert_own
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS avatars_update_own ON storage.objects;
CREATE POLICY avatars_update_own
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS avatars_delete_own ON storage.objects;
CREATE POLICY avatars_delete_own
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
