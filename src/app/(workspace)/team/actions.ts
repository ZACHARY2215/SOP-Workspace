"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import type { TeamMember } from "@/components/team/team-manager";
import { recordAuditEvent } from "@/lib/audit/log";
import { canManageTeam } from "@/lib/auth/permissions";
import {
  CACHE_TAGS,
  invalidateWorkspaceTags,
} from "@/lib/cache/workspace-cache";
import {
  createAdminClient,
  isServiceRoleConfigured,
} from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/types/database";
import {
  inviteUserSchema,
  updateUserRoleSchema,
  type InviteUserInput,
  type UpdateUserRoleInput,
} from "@/lib/validations/account";

async function requireCeoCaller(): Promise<
  { userId: string } | { error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Your session expired. Sign in again." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = (profile?.role ?? "worker") as UserRole;
  if (!canManageTeam(role)) {
    return { error: "Only the CEO can manage team members and roles." };
  }

  return { userId: user.id };
}

async function getOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  }
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  if (host) return `${proto}://${host}`;
  return "http://localhost:3000";
}

export async function inviteTeamMemberAction(
  values: InviteUserInput
): Promise<{ member?: TeamMember; error?: string }> {
  const caller = await requireCeoCaller();
  if ("error" in caller) {
    return { error: caller.error };
  }

  if (!isServiceRoleConfigured()) {
    return {
      error:
        "SUPABASE_SERVICE_ROLE_KEY is not configured. Add it to .env.local to invite teammates.",
    };
  }

  const parsed = inviteUserSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Check the invite details and try again.",
    };
  }

  const admin = createAdminClient();
  const origin = await getOrigin();
  const email = parsed.data.email.toLowerCase();

  const { data: inviteData, error: inviteError } =
    await admin.auth.admin.inviteUserByEmail(email, {
      data: {
        full_name: parsed.data.fullName,
      },
      redirectTo: `${origin}/auth/callback?type=invite`,
    });

  if (inviteError || !inviteData.user) {
    return {
      error: inviteError?.message ?? "Unable to send invitation email.",
    };
  }

  const { data: profileRow, error: upsertError } = await admin
    .from("profiles")
    .upsert(
      {
        id: inviteData.user.id,
        full_name: parsed.data.fullName,
        email,
        role: parsed.data.role,
      },
      { onConflict: "id" }
    )
    .select("id, full_name, email, role, created_at")
    .single();

  if (upsertError || !profileRow) {
    return {
      error:
        upsertError?.message ??
        "User invited, but failed to assign workspace role.",
    };
  }

  await recordAuditEvent({
    actorId: caller.userId,
    action: "team.invited",
    entityType: "team",
    entityId: profileRow.id,
    summary: `Invited ${email} as ${parsed.data.role.toUpperCase()}`,
    metadata: { email, role: parsed.data.role },
  });

  invalidateWorkspaceTags([CACHE_TAGS.teamCount]);
  revalidatePath("/team");
  return {
    member: {
      id: profileRow.id,
      full_name: profileRow.full_name,
      email: profileRow.email,
      role: profileRow.role as UserRole,
      created_at: profileRow.created_at,
      signed_avatar_url: null,
    },
  };
}

export async function updateTeamMemberRoleAction(
  values: UpdateUserRoleInput
): Promise<{ error?: string }> {
  const caller = await requireCeoCaller();
  if ("error" in caller) {
    return { error: caller.error };
  }

  if (!isServiceRoleConfigured()) {
    return {
      error:
        "SUPABASE_SERVICE_ROLE_KEY is not configured. Add it to .env.local to update roles.",
    };
  }

  const parsed = updateUserRoleSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid role update request.",
    };
  }

  const admin = createAdminClient();
  const { data: targetProfile } = await admin
    .from("profiles")
    .select("id, full_name, email, role")
    .eq("id", parsed.data.userId)
    .maybeSingle();

  if (!targetProfile) {
    return { error: "Team member not found." };
  }

  if (targetProfile.role === "ceo" && parsed.data.role !== "ceo") {
    const { count } = await admin
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "ceo");

    if ((count ?? 0) <= 1) {
      return {
        error:
          "Cannot demote the last remaining CEO. Promote another teammate to CEO first.",
      };
    }
  }

  const { error: updateError } = await admin
    .from("profiles")
    .update({ role: parsed.data.role })
    .eq("id", parsed.data.userId);

  if (updateError) {
    return { error: updateError.message };
  }

  await recordAuditEvent({
    actorId: caller.userId,
    action: "team.role_updated",
    entityType: "team",
    entityId: parsed.data.userId,
    summary: `Changed ${targetProfile.full_name || targetProfile.email || "member"} from ${String(targetProfile.role).toUpperCase()} to ${parsed.data.role.toUpperCase()}`,
    metadata: {
      previousRole: targetProfile.role,
      nextRole: parsed.data.role,
    },
  });

  invalidateWorkspaceTags([CACHE_TAGS.teamCount]);
  revalidatePath("/team");
  revalidatePath("/", "layout");
  return {};
}
