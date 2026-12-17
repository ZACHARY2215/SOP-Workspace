"use server";

import { revalidatePath } from "next/cache";
import { recordAuditEvent } from "@/lib/audit/log";
import { getVerifiedClaims } from "@/lib/auth/claims";
import { canCreateOrEditSop, canManageTeam } from "@/lib/auth/permissions";
import { createWorkspaceNotifications } from "@/lib/notifications/emit";
import {
  createAdminClient,
  isServiceRoleConfigured,
} from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type {
  ChatChannel,
  ChatReactionEmoji,
  UserRole,
} from "@/lib/types/database";
import {
  createChannelSchema,
  deleteMessageSchema,
  editMessageSchema,
  sendMessageSchema,
  startDmSchema,
  toggleReactionSchema,
  type CreateChannelInput,
  type SendMessageInput,
} from "@/lib/validations/chat";
import { uuidSchema } from "@/lib/validations/sop";

const CHAT_CHANNEL_COLUMNS =
  "id, slug, name, description, type, is_announcement, dm_key, created_by, created_at, last_message_at";

async function getAuthorizedChatSession() {
  const supabase = await createClient();
  const claimsUser = await getVerifiedClaims(supabase);

  if (!claimsUser) {
    return { error: "Your session expired. Sign in again." as const };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name, email")
    .eq("id", claimsUser.userId)
    .maybeSingle();

  return {
    supabase,
    userId: claimsUser.userId,
    displayName:
      profile?.full_name?.trim() || profile?.email?.trim() || "Teammate",
    role: (profile?.role ?? "worker") as UserRole,
  };
}

function toKebabSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return base || `channel-${crypto.randomUUID().slice(0, 6)}`;
}

export async function createChannelAction(
  input: CreateChannelInput
): Promise<{ channel?: ChatChannel; error?: string }> {
  const parsed = createChannelSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the channel name.",
    };
  }

  const auth = await getAuthorizedChatSession();
  if ("error" in auth) return { error: auth.error };

  if (!canCreateOrEditSop(auth.role)) {
    return { error: "Only Managers and CEOs can create channels." };
  }

  const cleanName = parsed.data.name.replace(/^#+/, "").trim();
  const slugBase = toKebabSlug(cleanName);
  const { supabase, userId } = auth;

  // Ensure slug uniqueness safely
  const { data: existingSlug } = await supabase
    .from("chat_channels")
    .select("id")
    .eq("slug", slugBase)
    .maybeSingle();

  const finalSlug = existingSlug
    ? `${slugBase}-${crypto.randomUUID().slice(0, 4)}`
    : slugBase;

  const { data: channel, error: insertError } = await supabase
    .from("chat_channels")
    .insert({
      slug: finalSlug,
      name: cleanName,
      description: parsed.data.description || null,
      type: parsed.data.type,
      is_announcement: parsed.data.isAnnouncement,
      created_by: userId,
    })
    .select(CHAT_CHANNEL_COLUMNS)
    .single();

  if (insertError || !channel) {
    return { error: insertError?.message ?? "Unable to create channel." };
  }

  await Promise.all([
    supabase
      .from("chat_channel_members")
      .upsert(
        { channel_id: channel.id, user_id: userId },
        { onConflict: "channel_id,user_id" }
      ),
    recordAuditEvent({
      actorId: userId,
      action: "chat.channel_created",
      entityType: "team",
      entityId: channel.id,
      summary: `Created #${finalSlug} (${parsed.data.type})`,
    }),
  ]);

  revalidatePath("/chat");
  return { channel: channel as ChatChannel };
}

export async function startOrGetDmAction(
  targetUserId: string
): Promise<{ channel?: ChatChannel; error?: string }> {
  const parsed = startDmSchema.safeParse({ targetUserId });
  if (!parsed.success) {
    return { error: "Invalid teammate selected." };
  }

  const auth = await getAuthorizedChatSession();
  if ("error" in auth) return { error: auth.error };

  const { userId, supabase } = auth;
  if (parsed.data.targetUserId === userId) {
    return { error: "Select another teammate to start a direct message." };
  }

  const dmKey = [userId, parsed.data.targetUserId].sort().join(":");

  const db = isServiceRoleConfigured() ? createAdminClient() : supabase;

  const [{ data: existing }, { data: targetProfile }] = await Promise.all([
    db
      .from("chat_channels")
      .select(CHAT_CHANNEL_COLUMNS)
      .eq("dm_key", dmKey)
      .maybeSingle(),
    db
      .from("profiles")
      .select("id, full_name, email")
      .eq("id", parsed.data.targetUserId)
      .maybeSingle(),
  ]);

  if (!targetProfile) {
    return { error: "Teammate account not found." };
  }

  if (existing) {
    if (isServiceRoleConfigured()) {
      await db.from("chat_channel_members").upsert(
        [
          { channel_id: existing.id, user_id: userId },
          { channel_id: existing.id, user_id: parsed.data.targetUserId },
        ],
        { onConflict: "channel_id,user_id" }
      );
    }
    return { channel: existing as ChatChannel };
  }

  const { data: created, error: createError } = await db
    .from("chat_channels")
    .insert({
      slug: null,
      name:
        targetProfile.full_name?.trim() ||
        targetProfile.email?.trim() ||
        "Direct Message",
      type: "dm",
      is_announcement: false,
      dm_key: dmKey,
      created_by: userId,
    })
    .select(CHAT_CHANNEL_COLUMNS)
    .single();

  if (createError || !created) {
    // Handle concurrent DM creation race cleanly
    const { data: retryExisting } = await db
      .from("chat_channels")
      .select(CHAT_CHANNEL_COLUMNS)
      .eq("dm_key", dmKey)
      .maybeSingle();

    if (retryExisting) {
      return { channel: retryExisting as ChatChannel };
    }
    return { error: createError?.message ?? "Unable to open direct message." };
  }

  const memberRows = isServiceRoleConfigured()
    ? [
        { channel_id: created.id, user_id: userId },
        { channel_id: created.id, user_id: parsed.data.targetUserId },
      ]
    : [{ channel_id: created.id, user_id: userId }];

  await db
    .from("chat_channel_members")
    .upsert(memberRows, { onConflict: "channel_id,user_id" });

  revalidatePath("/chat");
  return { channel: created as ChatChannel };
}

export async function sendChatMessageAction(
  input: SendMessageInput
): Promise<{ createdAt?: string; error?: string }> {
  const parsed = sendMessageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Unable to send message.",
    };
  }

  const auth = await getAuthorizedChatSession();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId, role, displayName } = auth;
  const { id, channelId, body, replyToId, referencedSopId, attachmentPath } =
    parsed.data;

  if (
    attachmentPath &&
    (!attachmentPath.startsWith(`${channelId}/`) || attachmentPath.includes(".."))
  ) {
    return { error: "Invalid attachment path." };
  }

  const { data: channel } = await supabase
    .from("chat_channels")
    .select("id, slug, name, type, is_announcement")
    .eq("id", channelId)
    .maybeSingle();

  if (!channel) {
    return { error: "Channel not found or you do not have access." };
  }

  if (channel.is_announcement && !canCreateOrEditSop(role)) {
    return { error: "Only Managers and CEOs can post in announcement channels." };
  }

  const nowIso = new Date().toISOString();
  const { error: insertError } = await supabase.from("chat_messages").insert({
    id,
    channel_id: channelId,
    sender_id: userId,
    body,
    reply_to_id: replyToId,
    referenced_sop_id: referencedSopId,
    attachment_path: attachmentPath,
    created_at: nowIso,
  });

  if (insertError) {
    return { error: insertError.message };
  }

  // Update read cursor and emit notifications for @mentions & DMs concurrently
  const notificationTargets: {
    userId: string;
    actorId: string;
    type: "chat_mention" | "chat_dm";
    title: string;
    body?: string | null;
    href: string;
  }[] = [];

  const lowerBody = body.toLowerCase();
  const hasAtMention = lowerBody.includes("@");

  const [{ data: dmMembers }, { data: allProfiles }] = await Promise.all([
    channel.type === "dm"
      ? supabase
          .from("chat_channel_members")
          .select("user_id")
          .eq("channel_id", channelId)
          .neq("user_id", userId)
      : Promise.resolve({ data: null }),
    hasAtMention
      ? supabase.from("profiles").select("id, full_name, email")
      : Promise.resolve({ data: null }),
    supabase
      .from("chat_channel_members")
      .upsert(
        {
          channel_id: channelId,
          user_id: userId,
          last_read_at: nowIso,
        },
        { onConflict: "channel_id,user_id" }
      ),
  ]);

  if (dmMembers && dmMembers.length > 0) {
    for (const m of dmMembers) {
      notificationTargets.push({
        userId: m.user_id,
        actorId: userId,
        type: "chat_dm",
        title: `Direct message from ${displayName}`,
        body: body || "Sent a screenshot or SOP reference",
        href: `/chat?channel=${channelId}`,
      });
    }
  } else if (hasAtMention && allProfiles) {
    for (const person of allProfiles) {
      if (person.id === userId) continue;
      const fullName = person.full_name?.trim().toLowerCase();
      const handle = person.email?.split("@")[0]?.toLowerCase();
      const firstName = fullName?.split(/\s+/)[0];
      if (
        (fullName && lowerBody.includes(`@${fullName}`)) ||
        (firstName && firstName.length >= 2 && lowerBody.includes(`@${firstName}`)) ||
        (handle && lowerBody.includes(`@${handle}`))
      ) {
        notificationTargets.push({
          userId: person.id,
          actorId: userId,
          type: "chat_mention",
          title: `${displayName} mentioned you in #${channel.name}`,
          body: body || "Referenced an SOP",
          href: `/chat?channel=${channelId}`,
        });
      }
    }
  }

  if (notificationTargets.length > 0) {
    await createWorkspaceNotifications(notificationTargets);
  }

  return { createdAt: nowIso };
}

export async function editChatMessageAction(
  messageId: string,
  body: string
): Promise<{ editedAt?: string; error?: string }> {
  const parsed = editMessageSchema.safeParse({ messageId, body });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Message cannot be empty.",
    };
  }

  const auth = await getAuthorizedChatSession();
  if ("error" in auth) return { error: auth.error };

  const editedAt = new Date().toISOString();
  const { data: updated, error } = await auth.supabase
    .from("chat_messages")
    .update({ body: parsed.data.body, edited_at: editedAt })
    .eq("id", parsed.data.messageId)
    .eq("sender_id", auth.userId)
    .select("id")
    .maybeSingle();

  if (error) return { error: error.message };
  if (!updated) return { error: "Message not found or you cannot edit it." };
  return { editedAt };
}

export async function deleteChatMessageAction(
  messageId: string
): Promise<{ error?: string }> {
  const parsed = deleteMessageSchema.safeParse({ messageId });
  if (!parsed.success) {
    return { error: "Invalid message identifier." };
  }

  const auth = await getAuthorizedChatSession();
  if ("error" in auth) return { error: auth.error };

  const { data: msg } = await auth.supabase
    .from("chat_messages")
    .select("id, sender_id, attachment_path")
    .eq("id", parsed.data.messageId)
    .maybeSingle();

  if (!msg) {
    return { error: "Message not found." };
  }

  if (msg.sender_id !== auth.userId && !canManageTeam(auth.role)) {
    return { error: "You can only delete your own messages." };
  }

  const { error: deleteError } = await auth.supabase
    .from("chat_messages")
    .delete()
    .eq("id", msg.id);

  if (deleteError) return { error: deleteError.message };

  if (msg.attachment_path) {
    await auth.supabase.storage
      .from("chat-attachments")
      .remove([msg.attachment_path]);
  }

  return {};
}

export async function toggleReactionAction(
  messageId: string,
  emoji: ChatReactionEmoji
): Promise<{ added?: boolean; error?: string }> {
  const parsed = toggleReactionSchema.safeParse({ messageId, emoji });
  if (!parsed.success) {
    return { error: "Invalid reaction." };
  }

  const auth = await getAuthorizedChatSession();
  if ("error" in auth) return { error: auth.error };

  const { supabase, userId } = auth;
  const { data: existing } = await supabase
    .from("chat_message_reactions")
    .select("id")
    .eq("message_id", parsed.data.messageId)
    .eq("user_id", userId)
    .eq("emoji", parsed.data.emoji)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("chat_message_reactions")
      .delete()
      .eq("id", existing.id);
    if (error) return { error: error.message };
    return { added: false };
  }

  const { error } = await supabase.from("chat_message_reactions").insert({
    message_id: parsed.data.messageId,
    user_id: userId,
    emoji: parsed.data.emoji,
  });

  if (error) return { error: error.message };
  return { added: true };
}

export async function markChannelReadAction(
  channelId: string
): Promise<{ error?: string }> {
  if (!uuidSchema.safeParse(channelId).success) {
    return { error: "Invalid channel." };
  }

  const auth = await getAuthorizedChatSession();
  if ("error" in auth) return { error: auth.error };

  const { error } = await auth.supabase
    .from("chat_channel_members")
    .upsert(
      {
        channel_id: channelId,
        user_id: auth.userId,
        last_read_at: new Date().toISOString(),
      },
      { onConflict: "channel_id,user_id" }
    );

  if (error) return { error: error.message };
  return {};
}
