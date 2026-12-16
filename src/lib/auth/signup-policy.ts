import { createAdminClient, isServiceRoleConfigured } from "@/lib/supabase/admin";

export type SignupPolicy =
  | { allowed: true; mode: "bootstrap_ceo" }
  | { allowed: true; mode: "open" }
  | { allowed: true; mode: "domain_restricted"; domains: string[] }
  | { allowed: false; mode: "invite_only" };

function parseAllowedDomains(): string[] {
  const raw = process.env.ALLOWED_SIGNUP_DOMAINS;
  if (!raw) return [];
  return raw
    .split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

export async function getSignupPolicy(): Promise<SignupPolicy> {
  if (!isServiceRoleConfigured()) {
    const domains = parseAllowedDomains();
    if (domains.length > 0) {
      return { allowed: true, mode: "domain_restricted", domains };
    }
    return { allowed: true, mode: "open" };
  }

  try {
    const admin = createAdminClient();
    const { count, error } = await admin
      .from("profiles")
      .select("*", { count: "exact", head: true });

    if (error) {
      return { allowed: true, mode: "open" };
    }

    if ((count ?? 0) === 0) {
      return { allowed: true, mode: "bootstrap_ceo" };
    }

    const domains = parseAllowedDomains();
    if (domains.length > 0) {
      return { allowed: true, mode: "domain_restricted", domains };
    }

    return { allowed: false, mode: "invite_only" };
  } catch {
    return { allowed: true, mode: "open" };
  }
}

export function isEmailAllowedForSignup(
  email: string,
  policy: SignupPolicy
): boolean {
  if (!policy.allowed) return false;
  if (policy.mode !== "domain_restricted") return true;

  const domain = email.trim().toLowerCase().split("@")[1] ?? "";
  return policy.domains.includes(domain);
}
