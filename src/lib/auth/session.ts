import { cache } from "react";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types/database";

export interface AuthenticatedProfile extends Profile {
  signedAvatarUrl: string | null;
}

export const requireAuthenticatedProfile = cache(async (): Promise<{
  userId: string;
  profile: AuthenticatedProfile;
}> => {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id, full_name, email, avatar_url, role, created_at")
    .eq("id", user.id)
    .maybeSingle();

  const profile: Profile = existingProfile ?? {
    id: user.id,
    full_name:
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null,
    email: user.email ?? null,
    avatar_url: null,
    role: "worker",
    created_at: user.created_at,
  };

  let signedAvatarUrl: string | null = null;
  if (profile.avatar_url) {
    if (profile.avatar_url.startsWith("http")) {
      signedAvatarUrl = profile.avatar_url;
    } else {
      try {
        const { data } = await supabase.storage
          .from("avatars")
          .createSignedUrl(profile.avatar_url, 3600);
        signedAvatarUrl = data?.signedUrl ?? null;
      } catch {
        signedAvatarUrl = null;
      }
    }
  }

  return {
    userId: user.id,
    profile: {
      ...profile,
      signedAvatarUrl,
    },
  };
});
