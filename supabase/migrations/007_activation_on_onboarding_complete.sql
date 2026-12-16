-- ============================================================================
-- SOP Workspace - Activate Invited Accounts Only Upon Onboarding Completion
-- Migration: 007_activation_on_onboarding_complete.sql
-- ============================================================================

-- Stop auto-promoting invited profiles inside /auth/v1/verify before password
-- setup or app sign-in finishes. Activation is now driven explicitly by
-- setPasswordAction / signInAction / callback completion.
DROP TRIGGER IF EXISTS on_auth_user_confirmed ON auth.users;
DROP FUNCTION IF EXISTS public.sync_profile_auth_status();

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

  -- Invited users stay 'invited' until they actually finish onboarding.
  is_activated := (
    NEW.invited_at IS NULL
    AND NEW.email_confirmed_at IS NOT NULL
    AND NEW.last_sign_in_at IS NOT NULL
  );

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

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
