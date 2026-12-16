-- ============================================================================
-- SOP Workspace - Lock down SECURITY DEFINER trigger functions from RPC calls
-- Migration: 006_revoke_trigger_fn_rpc.sql
-- ============================================================================

REVOKE ALL ON FUNCTION public.sync_profile_auth_status() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
