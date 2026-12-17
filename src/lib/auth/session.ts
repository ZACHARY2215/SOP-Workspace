import { cache } from "react";
import { redirect } from "next/navigation";
import { getVerifiedClaims } from "@/lib/auth/claims";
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
  const claimsUser = await getVerifiedClaims(supabase);

  if (!claimsUser) {
    redirect("/login");
  }

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id, full_name, email, avatar_url, role, created_at")
    .eq("id", claimsUser.userId)
    .maybeSingle();

  const profile: Profile = existingProfile ?? {
    id: claimsUser.userId,
    full_name: claimsUser.fullName,
    email: claimsUser.email,
    avatar_url: null,
    role: "worker",
    created_at: claimsUser.createdAt,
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
    userId: claimsUser.userId,
    profile: {
      ...profile,
      signedAvatarUrl,
    },
  };
});
