import { createClient } from "@supabase/supabase-js";

export function isServiceRoleConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) return false;
  if (
    url.includes("your-project-ref") ||
    serviceKey.includes("your-supabase-service-role-key")
  ) {
    return false;
  }

  return url.startsWith("http://") || url.startsWith("https://");
}

export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("Admin client must only be used on the server.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL environment variable."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
