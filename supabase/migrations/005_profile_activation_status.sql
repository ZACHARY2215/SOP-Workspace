-- ============================================================================
-- SOP Workspace - Profile Activation Status & Invite Confirmation Tracking
-- Migration: 005_profile_activation_status.sql
-- ============================================================================

-- 1. Add account_status, invited_at, and activated_at columns to public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_status text NOT NULL DEFAULT 'active'
    CHECK (account_status IN ('invited', 'active')),
  ADD COLUMN IF NOT EXISTS invited_at timestamptz,
  ADD COLUMN IF NOT EXISTS activated_at timestamptz;

-- 2. Backfill existing profiles accurately against auth.users confirmation & sign-in state
UPDATE public.profiles AS p
SET
  account_status = CASE
    WHEN u.email_confirmed_at IS NOT NULL AND u.last_sign_in_at IS NOT NULL
      THEN 'active'
    ELSE 'invited'
  END,
  invited_at = COALESCE(p.invited_at, u.invited_at, u.created_at),
  activated_at = CASE
    WHEN u.email_confirmed_at IS NOT NULL AND u.last_sign_in_at IS NOT NULL
      THEN COALESCE(p.activated_at, u.last_sign_in_at, u.email_confirmed_at, u.created_at)
    ELSE NULL
  END
FROM auth.users AS u
WHERE u.id = p.id;

CREATE INDEX IF NOT EXISTS idx_profiles_account_status
  ON public.profiles (account_status);

-- 3. Keep handle_new_user() aware of invited vs confirmed/signed-in status
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  assigned_role public.user_role;
  derived_name text;
  is_activated boolean;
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

  is_activated := (NEW.email_confirmed_at IS NOT NULL AND NEW.last_sign_in_at IS NOT NULL);

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    avatar_url,
    role,
    account_status,
    invited_at,
    activated_at
  )
  VALUES (
    NEW.id,
    derived_name,
    NEW.email,
    NULLIF(btrim(COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', '')), ''),
    assigned_role,
    CASE WHEN is_activated THEN 'active' ELSE 'invited' END,
    COALESCE(NEW.invited_at, NEW.created_at),
    CASE WHEN is_activated THEN COALESCE(NEW.last_sign_in_at, NEW.email_confirmed_at) ELSE NULL END
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- 4. Automatically promote invited profiles to 'active' only after both
--    email confirmation and initial sign-in have completed on auth.users.
CREATE OR REPLACE FUNCTION public.sync_profile_auth_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND NEW.last_sign_in_at IS NOT NULL THEN
    UPDATE public.profiles
    SET
      account_status = 'active',
      activated_at = COALESCE(activated_at, NEW.last_sign_in_at, NEW.email_confirmed_at, now())
    WHERE id = NEW.id
      AND account_status <> 'active';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
CREATE TRIGGER on_auth_user_confirmed
  AFTER UPDATE OF email_confirmed_at, last_sign_in_at ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_profile_auth_status();
