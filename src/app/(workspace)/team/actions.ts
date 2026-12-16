"use server";

import { revalidatePath } from "next/cache";
import type { PendingInvite } from "@/components/team/team-manager";
import { recordAuditEvent } from "@/lib/audit/log";
import { getAppOrigin } from "@/lib/auth/origin";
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
import { uuidSchema } from "@/lib/validations/sop";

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

function isEmailRateLimitError(message: string | undefined): boolean {
  if (!message) return false;
  return /rate limit|too many|429|over_email_send_rate_limit/i.test(message);
}

async function createDirectInviteLinkUser(params: {
  admin: ReturnType<typeof createAdminClient>;
  callerId: string;
  email: string;
  fullName: string;
  role: UserRole;
  origin: string;
  auditAction: "team.invited" | "team.reinvited";
}): Promise<{
  pendingInvite?: PendingInvite;
  inviteUrl?: string;
  error?: string;
}> {
  const { admin, callerId, email, fullName, role, origin, auditAction } =
    params;
  const nowIso = new Date().toISOString();

  const { data: linkData, error: linkError } =
    await admin.auth.admin.generateLink({
      type: "invite",
      email,
      options: {
        data: { full_name: fullName },
        redirectTo: `${origin}/auth/accept?type=invite`,
      },
    });

  if (linkError || !linkData?.user || !linkData?.properties?.hashed_token) {
    return {
      error: linkError?.message ?? "Unable to create direct invite link.",
    };
  }

  const { data: profileRow, error: upsertError } = await admin
    .from("profiles")
    .upsert(
      {
        id: linkData.user.id,
        full_name: fullName,
        email,
        role,
        account_status: "invited",
        invited_at: nowIso,
        activated_at: null,
      },
      { onConflict: "id" }
    )
    .select("id, full_name, email, role, invited_at, created_at")
    .single();

  if (upsertError || !profileRow) {
    return {
      error:
        upsertError?.message ??
        "Invite link created, but failed to assign workspace role.",
    };
  }

  const inviteUrl = `${origin}/auth/accept?token_hash=${encodeURIComponent(
    linkData.properties.hashed_token
  )}&type=invite&next=${encodeURIComponent("/auth/set-password")}`;

  await recordAuditEvent({
    actorId: callerId,
    action: auditAction,
    entityType: "team",
    entityId: profileRow.id,
    summary:
      auditAction === "team.reinvited"
        ? `Generated direct invite link for ${email}`
        : `Created direct invite link for ${email} as ${role.toUpperCase()}`,
    metadata: { email, role, delivery: "link" },
  });

  invalidateWorkspaceTags([CACHE_TAGS.teamCount]);
  revalidatePath("/team");

  return {
    pendingInvite: {
      id: profileRow.id,
      full_name: profileRow.full_name,
      email: profileRow.email ?? email,
      role: profileRow.role as UserRole,
      invited_at: profileRow.invited_at ?? profileRow.created_at,
    },
    inviteUrl,
  };
}

export async function inviteTeamMemberAction(
  values: InviteUserInput & { delivery?: "email" | "link" }
): Promise<{
  pendingInvite?: PendingInvite;
  inviteUrl?: string;
  fallbackNotice?: string;
  error?: string;
}> {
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

  const parsed = inviteUserSchema.safeParse({
    fullName: values.fullName,
    email: values.email,
    role: values.role,
  });
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Check the invite details and try again.",
    };
  }

  const admin = createAdminClient();
  const origin = await getAppOrigin();
  const email = parsed.data.email.toLowerCase();
  const nowIso = new Date().toISOString();
  const delivery = values.delivery ?? "email";

  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id, account_status")
    .ilike("email", email)
    .maybeSingle();

  if (existingProfile?.account_status === "invited") {
    return {
      error:
        "An invitation is already pending for this email. Use Reinvite or Copy Link below.",
    };
  }

  if (existingProfile?.account_status === "active") {
    return {
      error: "This person is already an active member of your workspace.",
    };
  }

  if (delivery === "link") {
    return createDirectInviteLinkUser({
      admin,
      callerId: caller.userId,
      email,
      fullName: parsed.data.fullName,
      role: parsed.data.role,
      origin,
      auditAction: "team.invited",
    });
  }

  const { data: inviteData, error: inviteError } =
    await admin.auth.admin.inviteUserByEmail(email, {
      data: {
        full_name: parsed.data.fullName,
      },
      redirectTo: `${origin}/auth/accept?type=invite`,
    });

  if (inviteError && isEmailRateLimitError(inviteError.message)) {
    const fallback = await createDirectInviteLinkUser({
      admin,
      callerId: caller.userId,
      email,
      fullName: parsed.data.fullName,
      role: parsed.data.role,
      origin,
      auditAction: "team.invited",
    });

    if (fallback.error) {
      return { error: fallback.error };
    }

    return {
      ...fallback,
      fallbackNotice:
        "Email rate limit reached — created a direct invite link you can copy and share now.",
    };
  }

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
        account_status: "invited",
        invited_at: nowIso,
        activated_at: null,
      },
      { onConflict: "id" }
    )
    .select("id, full_name, email, role, invited_at, created_at")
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
    pendingInvite: {
      id: profileRow.id,
      full_name: profileRow.full_name,
      email: profileRow.email ?? email,
      role: profileRow.role as UserRole,
      invited_at: profileRow.invited_at ?? profileRow.created_at,
    },
  };
}

export async function reinviteTeamMemberAction(
  userId: string
): Promise<{
  pendingInvite?: PendingInvite;
  replacedUserId?: string;
  inviteUrl?: string;
  fallbackNotice?: string;
  error?: string;
}> {
  const caller = await requireCeoCaller();
  if ("error" in caller) {
    return { error: caller.error };
  }

  if (!isServiceRoleConfigured()) {
    return {
      error:
        "SUPABASE_SERVICE_ROLE_KEY is not configured. Add it to .env.local to resend invitations.",
    };
  }

  if (!uuidSchema.safeParse(userId).success) {
    return { error: "Invalid invitation ID." };
  }

  const admin = createAdminClient();
  const [{ data: targetProfile }, { data: authUserRes }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, email, role, account_status")
      .eq("id", userId)
      .maybeSingle(),
    admin.auth.admin.getUserById(userId),
  ]);

  if (!targetProfile || !authUserRes?.user) {
    return { error: "Pending invitation not found." };
  }

  if (targetProfile.account_status === "active") {
    return { error: "This teammate has already completed onboarding." };
  }

  const authUser = authUserRes.user;

  const email = (targetProfile.email ?? authUser.email ?? "").toLowerCase();
  if (!email) {
    return { error: "Invitation has no email address." };
  }

  const fullName =
    targetProfile.full_name?.trim() || email.split("@")[0] || "Team member";
  const role = targetProfile.role as UserRole;
  const origin = await getAppOrigin();
  const nowIso = new Date().toISOString();

  // Supabase inviteUserByEmail rejects already-created unconfirmed users; delete placeholder first if needed
  await admin.auth.admin.deleteUser(userId);

  const { data: inviteData, error: inviteError } =
    await admin.auth.admin.inviteUserByEmail(email, {
      data: {
        full_name: fullName,
      },
      redirectTo: `${origin}/auth/accept?type=invite`,
    });

  if (inviteError && isEmailRateLimitError(inviteError.message)) {
    const fallback = await createDirectInviteLinkUser({
      admin,
      callerId: caller.userId,
      email,
      fullName,
      role,
      origin,
      auditAction: "team.reinvited",
    });

    if (fallback.error || !fallback.pendingInvite) {
      return { error: fallback.error ?? "Unable to regenerate invite link." };
    }

    return {
      pendingInvite: fallback.pendingInvite,
      replacedUserId:
        userId !== fallback.pendingInvite.id ? userId : undefined,
      inviteUrl: fallback.inviteUrl,
      fallbackNotice:
        "Email rate limit reached — generated a direct invite link you can copy and share now.",
    };
  }

  if (inviteError || !inviteData.user) {
    return {
      error: inviteError?.message ?? "Unable to resend invitation email.",
    };
  }

  const { data: newProfile, error: upsertError } = await admin
    .from("profiles")
    .upsert(
      {
        id: inviteData.user.id,
        full_name: fullName,
        email,
        role,
        account_status: "invited",
        invited_at: nowIso,
        activated_at: null,
      },
      { onConflict: "id" }
    )
    .select("id, full_name, email, role, invited_at, created_at")
    .single();

  if (upsertError || !newProfile) {
    return {
      error: upsertError?.message ?? "Resent invite, but failed to update role.",
    };
  }

  await recordAuditEvent({
    actorId: caller.userId,
    action: "team.reinvited",
    entityType: "team",
    entityId: newProfile.id,
    summary: `Resent invitation to ${email}`,
    metadata: { email, role },
  });

  invalidateWorkspaceTags([CACHE_TAGS.teamCount]);
  revalidatePath("/team");

  return {
    pendingInvite: {
      id: newProfile.id,
      full_name: newProfile.full_name,
      email: newProfile.email ?? email,
      role: newProfile.role as UserRole,
      invited_at: newProfile.invited_at ?? newProfile.created_at,
    },
    replacedUserId: userId !== newProfile.id ? userId : undefined,
  };
}

export async function generateInviteLinkAction(
  userId: string
): Promise<{ inviteUrl?: string; error?: string }> {
  const caller = await requireCeoCaller();
  if ("error" in caller) {
    return { error: caller.error };
  }

  if (!isServiceRoleConfigured()) {
    return {
      error:
        "SUPABASE_SERVICE_ROLE_KEY is not configured. Add it to .env.local to generate invite links.",
    };
  }

  if (!uuidSchema.safeParse(userId).success) {
    return { error: "Invalid invitation ID." };
  }

  const admin = createAdminClient();
  const [{ data: targetProfile }, { data: authUserRes }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, email, account_status")
      .eq("id", userId)
      .maybeSingle(),
    admin.auth.admin.getUserById(userId),
  ]);

  if (!targetProfile || !authUserRes?.user) {
    return { error: "Pending invitation not found." };
  }

  if (targetProfile.account_status === "active") {
    return { error: "This teammate has already completed onboarding." };
  }

  const authUser = authUserRes.user;

  const email = (targetProfile.email ?? authUser.email ?? "").toLowerCase();
  if (!email) {
    return { error: "Invitation has no email address." };
  }

  const origin = await getAppOrigin();
  const { data: linkData, error: linkError } =
    await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
      options: {
        redirectTo: `${origin}/auth/accept?type=invite`,
      },
    });

  if (linkError || !linkData?.properties?.hashed_token) {
    return {
      error: linkError?.message ?? "Unable to generate invite link.",
    };
  }

  const hashedToken = linkData.properties.hashed_token;
  const inviteUrl = `${origin}/auth/accept?token_hash=${encodeURIComponent(
    hashedToken
  )}&type=magiclink&next=${encodeURIComponent("/auth/set-password")}`;

  await recordAuditEvent({
    actorId: caller.userId,
    action: "team.invite_link_copied",
    entityType: "team",
    entityId: userId,
    summary: `Generated direct invite link for ${email}`,
    metadata: { email },
  });

  return { inviteUrl };
}

export async function revokeInviteAction(
  userId: string
): Promise<{ error?: string }> {
  const caller = await requireCeoCaller();
  if ("error" in caller) {
    return { error: caller.error };
  }

  if (!isServiceRoleConfigured()) {
    return { error: "SUPABASE_SERVICE_ROLE_KEY is required." };
  }

  if (!uuidSchema.safeParse(userId).success) {
    return { error: "Invalid invitation ID." };
  }

  const admin = createAdminClient();
  const [{ data: targetProfile }, { data: authUserRes }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, email, account_status")
      .eq("id", userId)
      .maybeSingle(),
    admin.auth.admin.getUserById(userId),
  ]);

  if (targetProfile?.account_status === "active") {
    return {
      error: "This teammate is already active. Remove them from Team Members instead.",
    };
  }

  const { error: deleteErr } = await admin.auth.admin.deleteUser(userId);
  if (deleteErr) {
    return { error: deleteErr.message };
  }

  await recordAuditEvent({
    actorId: caller.userId,
    action: "team.invite_revoked",
    entityType: "team",
    entityId: userId,
    summary: `Revoked pending invitation for ${
      targetProfile?.email ?? authUserRes?.user?.email ?? "user"
    }`,
  });

  invalidateWorkspaceTags([CACHE_TAGS.teamCount]);
  revalidatePath("/team");
  return {};
}

export async function removeTeamMemberAction(
  userId: string
): Promise<{ error?: string }> {
  const caller = await requireCeoCaller();
  if ("error" in caller) {
    return { error: caller.error };
  }

  if (caller.userId === userId) {
    return { error: "You cannot remove your own account." };
  }

  if (!isServiceRoleConfigured()) {
    return { error: "SUPABASE_SERVICE_ROLE_KEY is required." };
  }

  if (!uuidSchema.safeParse(userId).success) {
    return { error: "Invalid member ID." };
  }

  const admin = createAdminClient();
  const { data: targetProfile } = await admin
    .from("profiles")
    .select("id, full_name, email, role")
    .eq("id", userId)
    .maybeSingle();

  if (!targetProfile) {
    return { error: "Team member not found." };
  }

  if (targetProfile.role === "ceo") {
    const { count } = await admin
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("role", "ceo")
      .eq("account_status", "active");

    if ((count ?? 0) <= 1) {
      return { error: "Cannot remove the last active CEO." };
    }
  }

  const { error: deleteErr } = await admin.auth.admin.deleteUser(userId);
  if (deleteErr) {
    return { error: deleteErr.message };
  }

  await recordAuditEvent({
    actorId: caller.userId,
    action: "team.member_removed",
    entityType: "team",
    entityId: userId,
    summary: `Removed ${
      targetProfile.full_name || targetProfile.email || "member"
    } from the workspace`,
  });

  invalidateWorkspaceTags([CACHE_TAGS.teamCount]);
  revalidatePath("/team");
  revalidatePath("/", "layout");
  return {};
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
      .eq("role", "ceo")
      .eq("account_status", "active");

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
