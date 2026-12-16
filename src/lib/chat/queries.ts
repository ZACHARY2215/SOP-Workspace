import { canCreateOrEditSop } from "@/lib/auth/permissions";
import { getCachedDashboardData } from "@/lib/cache/workspace-cache";
import { createClient } from "@/lib/supabase/server";
import type {
  ChatChannelType,
  ChatReactionEmoji,
  SopStatus,
  UserRole,
} from "@/lib/types/database";

export interface ChatTeammate {
  id: string;
  name: string;
  handle: string;
  role: UserRole;
  signed_avatar_url: string | null;
}

export interface ChatSopRef {
  id: string;
  title: string;
  category_name: string;
  status: SopStatus;
  current_version: number;
}

export interface ChatChannelItem {
  id: string;
  slug: string | null;
  name: string;
  description: string | null;
  type: ChatChannelType;
  is_announcement: boolean;
  dm_partner_id: string | null;
  last_message_at: string;
  unread_count: number;
}

export interface ChatReactionItem {
  id: string;
  message_id: string;
  user_id: string;
  emoji: ChatReactionEmoji;
}

export interface ChatMessageItem {
  id: string;
  channel_id: string;
  sender_id: string | null;
  body: string;
  reply_to_id: string | null;
  referenced_sop_id: string | null;
  attachment_path: string | null;
  signed_attachment_url: string | null;
  edited_at: string | null;
  created_at: string;
  reactions: ChatReactionItem[];
}

export interface InitialChatWorkspaceData {
  currentUserId: string;
  currentUserRole: UserRole;
  channels: ChatChannelItem[];
  teammates: ChatTeammate[];
  sopRefs: ChatSopRef[];
  initialChannelId: string | null;
  initialMessages: ChatMessageItem[];
}

export async function getInitialChatWorkspaceData(
  userId: string,
  role: UserRole,
  requestedChannelId?: string | null
): Promise<InitialChatWorkspaceData> {
  const supabase = await createClient();

  const [
    { data: channelsData },
    { data: allMembersData },
    { data: profilesData },
    dashboardPayload,
  ] = await Promise.all([
    supabase
      .from("chat_channels")
      .select(
        "id, slug, name, description, type, is_announcement, dm_key, created_at, last_message_at"
      )
      .order("last_message_at", { ascending: false }),
    supabase
      .from("chat_channel_members")
      .select("channel_id, user_id, last_read_at"),
    supabase
      .from("profiles")
      .select("id, full_name, email, avatar_url, role")
      .eq("account_status", "active")
      .order("full_name", { ascending: true }),
    getCachedDashboardData(canCreateOrEditSop(role)),
  ]);

  const rawProfiles = profilesData ?? [];
  const avatarPaths = rawProfiles
    .map((p) => p.avatar_url)
    .filter((url): url is string => Boolean(url && !url.startsWith("http")));

  const signedAvatarMap = new Map<string, string>();
  if (avatarPaths.length > 0) {
    try {
      const { data: signedEntries } = await supabase.storage
        .from("avatars")
        .createSignedUrls(avatarPaths, 3600);
      for (const entry of signedEntries ?? []) {
        if (entry.path && entry.signedUrl) {
          signedAvatarMap.set(entry.path, entry.signedUrl);
        }
      }
    } catch {
      // Fallback cleanly to initials
    }
  }

  const teammates: ChatTeammate[] = rawProfiles.map((p) => {
    const name = p.full_name?.trim() || p.email?.trim() || "Teammate";
    const handle =
      p.email?.split("@")[0]?.toLowerCase() ||
      name.toLowerCase().replace(/\s+/g, "");
    return {
      id: p.id,
      name,
      handle,
      role: p.role as UserRole,
      signed_avatar_url: p.avatar_url
        ? p.avatar_url.startsWith("http")
          ? p.avatar_url
          : signedAvatarMap.get(p.avatar_url) ?? null
        : null,
    };
  });

  const teammateById = new Map(teammates.map((t) => [t.id, t]));
  const myLastReadByChannel = new Map<string, string>();
  const dmMembersByChannel = new Map<string, string[]>();

  for (const row of allMembersData ?? []) {
    if (row.user_id === userId) {
      myLastReadByChannel.set(row.channel_id, row.last_read_at);
    }
    const arr = dmMembersByChannel.get(row.channel_id) ?? [];
    arr.push(row.user_id);
    dmMembersByChannel.set(row.channel_id, arr);
  }

  const rawChannels = channelsData ?? [];
  const generalChannel = rawChannels.find((c) => c.slug === "general");
  const initialChannelId =
    (requestedChannelId &&
      rawChannels.some((c) => c.id === requestedChannelId) &&
      requestedChannelId) ||
    generalChannel?.id ||
    rawChannels[0]?.id ||
    null;

  // Fetch initial channel messages + lightweight recent timestamps for unread counts
  const [{ data: messagesData }, { data: recentActivityData }] =
    await Promise.all([
      initialChannelId
        ? supabase
            .from("chat_messages")
            .select(
              "id, channel_id, sender_id, body, reply_to_id, referenced_sop_id, attachment_path, edited_at, created_at"
            )
            .eq("channel_id", initialChannelId)
            .order("created_at", { ascending: false })
            .limit(60)
        : Promise.resolve({ data: [] }),
      supabase
        .from("chat_messages")
        .select("channel_id, sender_id, created_at")
        .neq("sender_id", userId)
        .order("created_at", { ascending: false })
        .limit(250),
    ]);

  const orderedRawMessages = (messagesData ?? []).slice().reverse();
  const messageIds = orderedRawMessages.map((m) => m.id);
  const attachmentPaths = orderedRawMessages
    .map((m) => m.attachment_path)
    .filter((p): p is string => Boolean(p));

  const [{ data: reactionsData }, signedAttachmentEntries] = await Promise.all([
    messageIds.length > 0
      ? supabase
          .from("chat_message_reactions")
          .select("id, message_id, user_id, emoji")
          .in("message_id", messageIds)
      : Promise.resolve({ data: [] }),
    attachmentPaths.length > 0
      ? supabase.storage
          .from("chat-attachments")
          .createSignedUrls(attachmentPaths, 3600)
          .then((res) => res.data ?? [])
          .catch(() => [])
      : Promise.resolve([]),
  ]);

  const signedAttachmentMap = new Map<string, string>();
  for (const entry of signedAttachmentEntries) {
    if (entry.path && entry.signedUrl) {
      signedAttachmentMap.set(entry.path, entry.signedUrl);
    }
  }

  const reactionsByMessage = new Map<string, ChatReactionItem[]>();
  for (const r of reactionsData ?? []) {
    const list = reactionsByMessage.get(r.message_id) ?? [];
    list.push({
      id: r.id,
      message_id: r.message_id,
      user_id: r.user_id,
      emoji: r.emoji as ChatReactionEmoji,
    });
    reactionsByMessage.set(r.message_id, list);
  }

  const initialMessages: ChatMessageItem[] = orderedRawMessages.map((m) => ({
    id: m.id,
    channel_id: m.channel_id,
    sender_id: m.sender_id,
    body: m.body,
    reply_to_id: m.reply_to_id,
    referenced_sop_id: m.referenced_sop_id,
    attachment_path: m.attachment_path,
    signed_attachment_url: m.attachment_path
      ? signedAttachmentMap.get(m.attachment_path) ?? null
      : null,
    edited_at: m.edited_at,
    created_at: m.created_at,
    reactions: reactionsByMessage.get(m.id) ?? [],
  }));

  // Compute unread counts per channel (messages newer than user's last_read_at)
  const unreadByChannel = new Map<string, number>();
  for (const row of recentActivityData ?? []) {
    if (row.channel_id === initialChannelId) continue;
    const lastRead = myLastReadByChannel.get(row.channel_id);
    if (!lastRead || row.created_at > lastRead) {
      unreadByChannel.set(
        row.channel_id,
        (unreadByChannel.get(row.channel_id) ?? 0) + 1
      );
    }
  }

  // Mark initial active channel as read cleanly
  if (initialChannelId) {
    await supabase.from("chat_channel_members").upsert(
      {
        channel_id: initialChannelId,
        user_id: userId,
        last_read_at: new Date().toISOString(),
      },
      { onConflict: "channel_id,user_id" }
    );
  }

  const channels: ChatChannelItem[] = rawChannels.map((c) => {
    let dmPartnerId: string | null = null;
    let displayName = c.name;

    if (c.type === "dm") {
      const members = dmMembersByChannel.get(c.id) ?? [];
      dmPartnerId = members.find((id) => id !== userId) ?? null;
      if (dmPartnerId) {
        displayName = teammateById.get(dmPartnerId)?.name ?? c.name;
      }
    }

    return {
      id: c.id,
      slug: c.slug,
      name: displayName,
      description: c.description,
      type: c.type as ChatChannelType,
      is_announcement: Boolean(c.is_announcement),
      dm_partner_id: dmPartnerId,
      last_message_at: c.last_message_at,
      unread_count: unreadByChannel.get(c.id) ?? 0,
    };
  });

  const catNameById = new Map(
    dashboardPayload.categories.map((cat) => [cat.id, cat.name])
  );
  const sopRefs: ChatSopRef[] = dashboardPayload.sops.map((sop) => ({
    id: sop.id,
    title: sop.title,
    category_name: catNameById.get(sop.category_id) ?? "General",
    status: sop.status,
    current_version: sop.current_version,
  }));

  return {
    currentUserId: userId,
    currentUserRole: role,
    channels,
    teammates,
    sopRefs,
    initialChannelId,
    initialMessages,
  };
}
