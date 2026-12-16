import { redirect } from "next/navigation";
import {
  TeamManager,
  type TeamMember,
} from "@/components/team/team-manager";
import { canManageTeam } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { isServiceRoleConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/types/database";

export default async function TeamPage() {
  const { userId, profile } = await requireAuthenticatedProfile();
  if (!canManageTeam(profile.role)) {
    redirect("/");
  }

  const supabase = await createClient();
  const { data: profilesData } = await supabase
    .from("profiles")
    .select("id, full_name, email, avatar_url, role, created_at")
    .order("created_at", { ascending: true });

  const profiles = profilesData ?? [];
  const storagePaths = profiles
    .map((p) => p.avatar_url)
    .filter((url): url is string => Boolean(url && !url.startsWith("http")));

  const signedAvatarMap = new Map<string, string>();
  if (storagePaths.length > 0) {
    try {
      const { data: signedEntries } = await supabase.storage
        .from("avatars")
        .createSignedUrls(storagePaths, 3600);

      for (const entry of signedEntries ?? []) {
        if (entry.path && entry.signedUrl) {
          signedAvatarMap.set(entry.path, entry.signedUrl);
        }
      }
    } catch {
      // Fallback gracefully to initials
    }
  }

  const initialMembers: TeamMember[] = profiles.map((member) => ({
    id: member.id,
    full_name: member.full_name,
    email: member.email,
    role: member.role as UserRole,
    created_at: member.created_at,
    signed_avatar_url: member.avatar_url
      ? member.avatar_url.startsWith("http")
        ? member.avatar_url
        : signedAvatarMap.get(member.avatar_url) ?? null
      : null,
  }));

  return (
    <TeamManager
      initialMembers={initialMembers}
      currentUserId={userId}
      serviceRoleConfigured={isServiceRoleConfigured()}
    />
  );
}
