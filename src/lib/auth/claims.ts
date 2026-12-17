import type { SupabaseClient } from "@supabase/supabase-js";

export interface VerifiedClaimsIdentity {
  userId: string;
  email: string | null;
  fullName: string | null;
  createdAt: string;
}

/**
 * Verifies the caller's Supabase JWT locally against cached JWKS keys via `getClaims()`
 * (~0ms vs ~200-400ms Auth server round trip for `getUser()`), keeping `getUser()` reserved
 * strictly for sensitive security mutations (password/email/account/team changes).
 */
export async function getVerifiedClaims(
  supabase: SupabaseClient
): Promise<VerifiedClaimsIdentity | null> {
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims || typeof claims.sub !== "string" || !claims.sub) {
    return null;
  }

  const metadata =
    claims.user_metadata && typeof claims.user_metadata === "object"
      ? (claims.user_metadata as Record<string, unknown>)
      : null;

  const fullName =
    metadata && typeof metadata.full_name === "string"
      ? metadata.full_name
      : null;

  const email = typeof claims.email === "string" ? claims.email : null;
  const createdAt =
    typeof claims.iat === "number"
      ? new Date(claims.iat * 1000).toISOString()
      : new Date().toISOString();

  return {
    userId: claims.sub,
    email,
    fullName,
    createdAt,
  };
}
