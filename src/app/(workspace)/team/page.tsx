import { redirect } from "next/navigation";
import {
  TeamManager,
  type AuditLogEntry,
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
  const [{ data: profilesData }, { data: auditData }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, avatar_url, role, created_at")
      .order("created_at", { ascending: true }),
    supabase
      .from("audit_logs")
      .select("id, actor_id, action, summary, created_at")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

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

  const nameById = new Map<string, string>();
  for (const member of profiles) {
    nameById.set(
      member.id,
      member.full_name?.trim() || member.email?.trim() || "Team member"
    );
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

  const auditLogs: AuditLogEntry[] = (auditData ?? []).map((entry) => ({
    id: entry.id,
    actor_name: entry.actor_id
      ? nameById.get(entry.actor_id) ?? "Team member"
      : "System",
    action: entry.action,
    summary: entry.summary,
    created_at: entry.created_at,
  }));

  return (
    <TeamManager
      initialMembers={initialMembers}
      auditLogs={auditLogs}
      currentUserId={userId}
      serviceRoleConfigured={isServiceRoleConfigured()}
    />
  );
}
