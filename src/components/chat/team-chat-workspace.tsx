"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AtSign,
  Check,
  CornerUpLeft,
  FileText,
  Hash,
  ImagePlus,
  Loader2,
  Lock,
  Megaphone,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  SendHorizontal,
  SmilePlus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteChatMessageAction,
  editChatMessageAction,
  markChannelReadAction,
  sendChatMessageAction,
  startOrGetDmAction,
  toggleReactionAction,
} from "@/app/(workspace)/chat/actions";
import { CreateChannelDialog } from "@/components/chat/create-channel-dialog";
import { ImageLightbox } from "@/components/sops/image-lightbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StorageImage } from "@/components/ui/storage-image";
import { Tooltip } from "@/components/ui/tooltip";
import {
  canCreateOrEditSop,
  canManageTeam,
  formatRelativeDate,
  getInitials,
  ROLE_META,
} from "@/lib/auth/permissions";
import type {
  ChatChannelItem,
  ChatMessageItem,
  ChatReactionItem,
  ChatSopRef,
  ChatTeammate,
  InitialChatWorkspaceData,
} from "@/lib/chat/queries";
import { createClient } from "@/lib/supabase/client";
import type { ChatChannel, ChatReactionEmoji } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import { ALLOWED_REACTION_EMOJIS } from "@/lib/validations/chat";
import {
  getExtensionForMimeType,
  isAllowedImageType,
  MAX_IMAGE_BYTES,
} from "@/lib/validations/sop";

interface TeamChatWorkspaceProps {
  initialData: InitialChatWorkspaceData;
}

interface PresencePayload {
  user_id: string;
  typing_channel_id: string | null;
}

export function TeamChatWorkspace({ initialData }: TeamChatWorkspaceProps) {
  const router = useRouter();
  const { currentUserId, currentUserRole, teammates, sopRefs } = initialData;

  const canCreateChannels = canCreateOrEditSop(currentUserRole);
  const canModerateAny = canManageTeam(currentUserRole);

  const [channels, setChannels] = useState<ChatChannelItem[]>(
    initialData.channels
  );
  const [activeChannelId, setActiveChannelId] = useState<string | null>(
    initialData.initialChannelId
  );
  const [messagesByChannel, setMessagesByChannel] = useState<
    Record<string, ChatMessageItem[]>
  >(() =>
    initialData.initialChannelId
      ? { [initialData.initialChannelId]: initialData.initialMessages }
      : {}
  );
  const [loadingChannelId, setLoadingChannelId] = useState<string | null>(null);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(
    () => new Set([currentUserId])
  );
  const [typingByChannel, setTypingByChannel] = useState<
    Record<string, string[]>
  >({});

  // Composer state
  const [composerText, setComposerText] = useState("");
  const [replyTarget, setReplyTarget] = useState<ChatMessageItem | null>(null);
  const [attachedSop, setAttachedSop] = useState<ChatSopRef | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  // Pickers & inline editors
  const [sopPickerOpen, setSopPickerOpen] = useState(false);
  const [sopPickerQuery, setSopPickerQuery] = useState("");
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [reactionMenuMessageId, setReactionMenuMessageId] = useState<
    string | null
  >(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [messageSearchQuery, setMessageSearchQuery] = useState("");
  const [lightboxData, setLightboxData] = useState<{
    url: string;
    caption?: string;
  } | null>(null);
  const [, startDmTransition] = useTransition();

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const presenceChannelRef = useRef<ReturnType<
    ReturnType<typeof createClient>["channel"]
  > | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefetchedSopsRef = useRef<Set<string>>(new Set());
  const activeChannelIdRef = useRef<string | null>(activeChannelId);

  useEffect(() => {
    activeChannelIdRef.current = activeChannelId;
  }, [activeChannelId]);

  const teammateMap = useMemo(
    () => new Map(teammates.map((t) => [t.id, t])),
    [teammates]
  );
  const sopRefMap = useMemo(
    () => new Map(sopRefs.map((s) => [s.id, s])),
    [sopRefs]
  );

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) ?? null,
    [activeChannelId, channels]
  );

  const activeMessages = useMemo(
    () => (activeChannelId ? messagesByChannel[activeChannelId] ?? [] : []),
    [activeChannelId, messagesByChannel]
  );

  const messageMap = useMemo(
    () => new Map(activeMessages.map((m) => [m.id, m])),
    [activeMessages]
  );

  const canPostInActiveChannel = Boolean(
    activeChannel && (!activeChannel.is_announcement || canCreateChannels)
  );

  const prefetchSop = (sopId: string) => {
    if (prefetchedSopsRef.current.has(sopId)) return;
    prefetchedSopsRef.current.add(sopId);
    router.prefetch(`/sops/${sopId}`);
  };

  // Scroll to bottom when switching channels or receiving new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeChannelId, activeMessages.length]);

  useEffect(() => {
    return () => {
      if (pendingPreviewUrl) {
        URL.revokeObjectURL(pendingPreviewUrl);
      }
    };
  }, [pendingPreviewUrl]);

  const fetchChannelMessages = useCallback(async (channelId: string) => {
    const supabase = createClient();
    const { data: msgRows } = await supabase
      .from("chat_messages")
      .select(
        "id, channel_id, sender_id, body, reply_to_id, referenced_sop_id, attachment_path, edited_at, created_at"
      )
      .eq("channel_id", channelId)
      .order("created_at", { ascending: false })
      .limit(60);

    const ordered = (msgRows ?? []).slice().reverse();
    const ids = ordered.map((m) => m.id);
    const paths = ordered
      .map((m) => m.attachment_path)
      .filter((p): p is string => Boolean(p));

    const [{ data: reactRows }, signedEntries] = await Promise.all([
      ids.length > 0
        ? supabase
            .from("chat_message_reactions")
            .select("id, message_id, user_id, emoji")
            .in("message_id", ids)
        : Promise.resolve({ data: [] }),
      paths.length > 0
        ? supabase.storage
            .from("chat-attachments")
            .createSignedUrls(paths, 3600)
            .then((res) => res.data ?? [])
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const signedMap = new Map<string, string>();
    for (const entry of signedEntries) {
      if (entry.path && entry.signedUrl) {
        signedMap.set(entry.path, entry.signedUrl);
      }
    }

    const reactionsByMsg = new Map<string, ChatReactionItem[]>();
    for (const r of reactRows ?? []) {
      const list = reactionsByMsg.get(r.message_id) ?? [];
      list.push({
        id: r.id,
        message_id: r.message_id,
        user_id: r.user_id,
        emoji: r.emoji as ChatReactionEmoji,
      });
      reactionsByMsg.set(r.message_id, list);
    }

    const formatted: ChatMessageItem[] = ordered.map((m) => ({
      id: m.id,
      channel_id: m.channel_id,
      sender_id: m.sender_id,
      body: m.body,
      reply_to_id: m.reply_to_id,
      referenced_sop_id: m.referenced_sop_id,
      attachment_path: m.attachment_path,
      signed_attachment_url: m.attachment_path
        ? signedMap.get(m.attachment_path) ?? null
        : null,
      edited_at: m.edited_at,
      created_at: m.created_at,
      reactions: reactionsByMsg.get(m.id) ?? [],
    }));

    setMessagesByChannel((prev) => ({ ...prev, [channelId]: formatted }));
  }, []);

  // 0ms Channel Switching: show cached array right away, silently refresh in background
  const handleSelectChannel = useCallback(
    async (channelId: string) => {
      setActiveChannelId(channelId);
      setMobileRailOpen(false);
      setReplyTarget(null);
      setEditingMessageId(null);
      setMessageSearchQuery("");

      setChannels((prev) =>
        prev.map((c) => (c.id === channelId ? { ...c, unread_count: 0 } : c))
      );

      void markChannelReadAction(channelId);

      if (!messagesByChannel[channelId]) {
        setLoadingChannelId(channelId);
        await fetchChannelMessages(channelId);
        setLoadingChannelId(null);
      } else {
        void fetchChannelMessages(channelId);
      }
    },
    [fetchChannelMessages, messagesByChannel]
  );

  // Realtime subscriptions: postgres_changes (messages + reactions) + minimal Presence/Typing
  useEffect(() => {
    const supabase = createClient();

    const dbChannel = supabase
      .channel(`workspace-chat-db-${currentUserId}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        async (payload) => {
          const row = payload.new as {
            id: string;
            channel_id: string;
            sender_id: string | null;
            body: string;
            reply_to_id: string | null;
            referenced_sop_id: string | null;
            attachment_path: string | null;
            edited_at: string | null;
            created_at: string;
          };

          let signedAttachmentUrl: string | null = null;
          if (row.attachment_path) {
            try {
              const { data } = await supabase.storage
                .from("chat-attachments")
                .createSignedUrl(row.attachment_path, 3600);
              signedAttachmentUrl = data?.signedUrl ?? null;
            } catch {
              signedAttachmentUrl = null;
            }
          }

          setMessagesByChannel((prev) => {
            const existingList = prev[row.channel_id] ?? [];
            if (existingList.some((m) => m.id === row.id)) {
              return prev;
            }
            const nextMsg: ChatMessageItem = {
              id: row.id,
              channel_id: row.channel_id,
              sender_id: row.sender_id,
              body: row.body,
              reply_to_id: row.reply_to_id,
              referenced_sop_id: row.referenced_sop_id,
              attachment_path: row.attachment_path,
              signed_attachment_url: signedAttachmentUrl,
              edited_at: row.edited_at,
              created_at: row.created_at,
              reactions: [],
            };
            return {
              ...prev,
              [row.channel_id]: [...existingList, nextMsg],
            };
          });

          setChannels((prev) =>
            prev.map((ch) => {
              if (ch.id !== row.channel_id) return ch;
              const isOtherSender =
                Boolean(row.sender_id) && row.sender_id !== currentUserId;
              const isInactive = row.channel_id !== activeChannelIdRef.current;
              return {
                ...ch,
                last_message_at: row.created_at,
                unread_count:
                  isOtherSender && isInactive
                    ? ch.unread_count + 1
                    : ch.unread_count,
              };
            })
          );

          if (
            row.channel_id === activeChannelIdRef.current &&
            row.sender_id !== currentUserId
          ) {
            void markChannelReadAction(row.channel_id);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "chat_messages" },
        (payload) => {
          const row = payload.new as {
            id: string;
            channel_id: string;
            body: string;
            edited_at: string | null;
          };
          setMessagesByChannel((prev) => {
            const list = prev[row.channel_id];
            if (!list) return prev;
            return {
              ...prev,
              [row.channel_id]: list.map((m) =>
                m.id === row.id
                  ? { ...m, body: row.body, edited_at: row.edited_at }
                  : m
              ),
            };
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "chat_messages" },
        (payload) => {
          const oldRow = payload.old as { id?: string; channel_id?: string };
          if (!oldRow.id) return;
          setMessagesByChannel((prev) => {
            const next: Record<string, ChatMessageItem[]> = {};
            for (const [cid, list] of Object.entries(prev)) {
              next[cid] = list.filter((m) => m.id !== oldRow.id);
            }
            return next;
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_message_reactions" },
        (payload) => {
          const r = payload.new as {
            id: string;
            message_id: string;
            user_id: string;
            emoji: ChatReactionEmoji;
          };
          setMessagesByChannel((prev) => {
            const next: Record<string, ChatMessageItem[]> = {};
            for (const [cid, list] of Object.entries(prev)) {
              next[cid] = list.map((m) => {
                if (m.id !== r.message_id) return m;
                if (
                  m.reactions.some(
                    (ex) =>
                      ex.id === r.id ||
                      (ex.user_id === r.user_id && ex.emoji === r.emoji)
                  )
                ) {
                  return m;
                }
                return {
                  ...m,
                  reactions: [
                    ...m.reactions,
                    {
                      id: r.id,
                      message_id: r.message_id,
                      user_id: r.user_id,
                      emoji: r.emoji,
                    },
                  ],
                };
              });
            }
            return next;
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "chat_message_reactions" },
        (payload) => {
          const oldR = payload.old as {
            id?: string;
            message_id?: string;
            user_id?: string;
            emoji?: string;
          };
          if (!oldR.id) return;
          setMessagesByChannel((prev) => {
            const next: Record<string, ChatMessageItem[]> = {};
            for (const [cid, list] of Object.entries(prev)) {
              next[cid] = list.map((m) => ({
                ...m,
                reactions: m.reactions.filter((r) => r.id !== oldR.id),
              }));
            }
            return next;
          });
        }
      )
      .subscribe();

    const presence = supabase.channel("workspace-presence", {
      config: { presence: { key: currentUserId } },
    });

    presence
      .on("presence", { event: "sync" }, () => {
        const state = presence.presenceState<PresencePayload>();
        const online = new Set<string>([currentUserId]);
        const typingMap: Record<string, string[]> = {};

        for (const [uid, entries] of Object.entries(state)) {
          online.add(uid);
          const latest = entries[entries.length - 1];
          if (
            latest?.typing_channel_id &&
            uid !== currentUserId
          ) {
            const arr = typingMap[latest.typing_channel_id] ?? [];
            arr.push(uid);
            typingMap[latest.typing_channel_id] = arr;
          }
        }
        setOnlineUserIds(online);
        setTypingByChannel(typingMap);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await presence.track({
            user_id: currentUserId,
            typing_channel_id: null,
          });
        }
      });

    presenceChannelRef.current = presence;

    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      void supabase.removeChannel(dbChannel);
      void supabase.removeChannel(presence);
    };
  }, [currentUserId]);

  const broadcastTyping = (channelId: string | null) => {
    const channel = presenceChannelRef.current;
    if (!channel) return;
    void channel.track({
      user_id: currentUserId,
      typing_channel_id: channelId,
    });
  };

  const handleComposerChange = (value: string) => {
    setComposerText(value);

    // Detect active @mention query near cursor
    const mentionMatch = value.match(/(?:^|\s)@([^\s@]*)$/);
    setMentionQuery(mentionMatch ? mentionMatch[1].toLowerCase() : null);

    if (activeChannelId) {
      broadcastTyping(activeChannelId);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        broadcastTyping(null);
      }, 2400);
    }
  };

  const insertMention = (teammate: ChatTeammate) => {
    const nextValue = composerText.replace(
      /(?:^|\s)@([^\s@]*)$/,
      (full) => (full.startsWith(" ") ? ` @${teammate.name} ` : `@${teammate.name} `)
    );
    setComposerText(nextValue);
    setMentionQuery(null);
    composerRef.current?.focus();
  };

  const handleSelectAttachment = (file: File) => {
    if (!isAllowedImageType(file.type)) {
      toast.error("Unsupported file format. Use PNG, JPEG, WebP, or GIF.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Attachment exceeds 10 MB limit.");
      return;
    }
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    setPendingFile(file);
    setPendingPreviewUrl(URL.createObjectURL(file));
  };

  const clearPendingAttachment = () => {
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    setPendingFile(null);
    setPendingPreviewUrl(null);
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (!canPostInActiveChannel) return;
    const items = event.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (file) {
          event.preventDefault();
          handleSelectAttachment(file);
          toast.success("Screenshot attached");
        }
        break;
      }
    }
  };

  const handleSendMessage = async () => {
    if (!activeChannelId || !canPostInActiveChannel || isSending) return;

    const trimmedBody = composerText.trim();
    if (!trimmedBody && !attachedSop && !pendingFile) return;

    const messageId = crypto.randomUUID();
    const replySnapshot = replyTarget;
    const sopSnapshot = attachedSop;
    const fileSnapshot = pendingFile;
    const localPreviewSnapshot = pendingPreviewUrl;

    // Reset composer immediately (0ms optimistic feel)
    setComposerText("");
    setMentionQuery(null);
    setReplyTarget(null);
    setAttachedSop(null);
    setPendingFile(null);
    setPendingPreviewUrl(null);
    broadcastTyping(null);

    const optimisticMsg: ChatMessageItem = {
      id: messageId,
      channel_id: activeChannelId,
      sender_id: currentUserId,
      body: trimmedBody,
      reply_to_id: replySnapshot?.id ?? null,
      referenced_sop_id: sopSnapshot?.id ?? null,
      attachment_path: null,
      signed_attachment_url: localPreviewSnapshot,
      edited_at: null,
      created_at: new Date().toISOString(),
      reactions: [],
    };

    setMessagesByChannel((prev) => ({
      ...prev,
      [activeChannelId]: [...(prev[activeChannelId] ?? []), optimisticMsg],
    }));

    setIsSending(true);
    let uploadedPath: string | null = null;

    if (fileSnapshot) {
      const supabase = createClient();
      const ext = getExtensionForMimeType(fileSnapshot.type);
      const objectPath = `${activeChannelId}/${messageId}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("chat-attachments")
        .upload(objectPath, fileSnapshot, {
          upsert: true,
          cacheControl: "31536000",
          contentType: fileSnapshot.type,
        });

      if (uploadErr) {
        setIsSending(false);
        setMessagesByChannel((prev) => ({
          ...prev,
          [activeChannelId]: (prev[activeChannelId] ?? []).filter(
            (m) => m.id !== messageId
          ),
        }));
        toast.error(`Screenshot upload failed: ${uploadErr.message}`);
        return;
      }
      uploadedPath = objectPath;
    }

    const result = await sendChatMessageAction({
      id: messageId,
      channelId: activeChannelId,
      body: trimmedBody,
      replyToId: replySnapshot?.id ?? null,
      referencedSopId: sopSnapshot?.id ?? null,
      attachmentPath: uploadedPath,
    });

    setIsSending(false);

    if (result.error) {
      setMessagesByChannel((prev) => ({
        ...prev,
        [activeChannelId]: (prev[activeChannelId] ?? []).filter(
          (m) => m.id !== messageId
        ),
      }));
      toast.error(result.error);
    }
  };

  const handleToggleReaction = async (
    message: ChatMessageItem,
    emoji: ChatReactionEmoji
  ) => {
    setReactionMenuMessageId(null);

    const existingOwn = message.reactions.find(
      (r) => r.user_id === currentUserId && r.emoji === emoji
    );

    // 0ms optimistic reaction update
    setMessagesByChannel((prev) => ({
      ...prev,
      [message.channel_id]: (prev[message.channel_id] ?? []).map((m) => {
        if (m.id !== message.id) return m;
        return {
          ...m,
          reactions: existingOwn
            ? m.reactions.filter((r) => r.id !== existingOwn.id)
            : [
                ...m.reactions,
                {
                  id: `temp-${crypto.randomUUID()}`,
                  message_id: m.id,
                  user_id: currentUserId,
                  emoji,
                },
              ],
        };
      }),
    }));

    const result = await toggleReactionAction(message.id, emoji);
    if (result.error) {
      toast.error(result.error);
      void fetchChannelMessages(message.channel_id);
    }
  };

  const handleSaveEdit = async (message: ChatMessageItem) => {
    const trimmed = editingBody.trim();
    if (!trimmed) return;
    if (trimmed === message.body) {
      setEditingMessageId(null);
      return;
    }

    const prevBody = message.body;
    setEditingMessageId(null);

    setMessagesByChannel((prev) => ({
      ...prev,
      [message.channel_id]: (prev[message.channel_id] ?? []).map((m) =>
        m.id === message.id
          ? { ...m, body: trimmed, edited_at: new Date().toISOString() }
          : m
      ),
    }));

    const result = await editChatMessageAction(message.id, trimmed);
    if (result.error) {
      setMessagesByChannel((prev) => ({
        ...prev,
        [message.channel_id]: (prev[message.channel_id] ?? []).map((m) =>
          m.id === message.id ? { ...m, body: prevBody } : m
        ),
      }));
      toast.error(result.error);
    }
  };

  const handleDeleteMessage = async (message: ChatMessageItem) => {
    const snapshot = activeMessages;
    setMessagesByChannel((prev) => ({
      ...prev,
      [message.channel_id]: (prev[message.channel_id] ?? []).filter(
        (m) => m.id !== message.id
      ),
    }));

    const result = await deleteChatMessageAction(message.id);
    if (result.error) {
      setMessagesByChannel((prev) => ({
        ...prev,
        [message.channel_id]: snapshot,
      }));
      toast.error(result.error);
    }
  };

  const handleOpenDm = (teammate: ChatTeammate) => {
    const existingDm = channels.find(
      (c) => c.type === "dm" && c.dm_partner_id === teammate.id
    );
    if (existingDm) {
      void handleSelectChannel(existingDm.id);
      return;
    }

    startDmTransition(async () => {
      const result = await startOrGetDmAction(teammate.id);
      if (result.error || !result.channel) {
        toast.error(result.error ?? "Unable to open direct message.");
        return;
      }

      const dmChannel: ChatChannelItem = {
        id: result.channel.id,
        slug: null,
        name: teammate.name,
        description: null,
        type: "dm",
        is_announcement: false,
        dm_partner_id: teammate.id,
        last_message_at: result.channel.last_message_at,
        unread_count: 0,
      };

      setChannels((prev) =>
        prev.some((c) => c.id === dmChannel.id) ? prev : [dmChannel, ...prev]
      );
      void handleSelectChannel(dmChannel.id);
    });
  };

  const groupChannels = useMemo(
    () => channels.filter((c) => c.type !== "dm"),
    [channels]
  );

  const dmByPartner = useMemo(() => {
    const map = new Map<string, ChatChannelItem>();
    for (const c of channels) {
      if (c.type === "dm" && c.dm_partner_id) {
        map.set(c.dm_partner_id, c);
      }
    }
    return map;
  }, [channels]);

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];
    return teammates
      .filter(
        (t) =>
          t.id !== currentUserId &&
          (t.name.toLowerCase().includes(mentionQuery) ||
            t.handle.includes(mentionQuery))
      )
      .slice(0, 6);
  }, [currentUserId, mentionQuery, teammates]);

  const filteredSopRefs = useMemo(() => {
    const q = sopPickerQuery.trim().toLowerCase();
    if (!q) return sopRefs.slice(0, 8);
    return sopRefs
      .filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.category_name.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [sopPickerQuery, sopRefs]);

  const activeTypingUsers = useMemo(() => {
    if (!activeChannelId) return [];
    const uids = typingByChannel[activeChannelId] ?? [];
    return uids
      .map((uid) => teammateMap.get(uid)?.name)
      .filter((name): name is string => Boolean(name));
  }, [activeChannelId, teammateMap, typingByChannel]);

  const otherChannelsUnreadCount = useMemo(
    () =>
      channels
        .filter((c) => c.id !== activeChannelId)
        .reduce((sum, c) => sum + c.unread_count, 0),
    [activeChannelId, channels]
  );

  const trimmedSearch = messageSearchQuery.trim().toLowerCase();
  const visibleMessages = useMemo(() => {
    if (!trimmedSearch) return activeMessages;
    return activeMessages.filter((msg) => {
      if (msg.body.toLowerCase().includes(trimmedSearch)) return true;
      const senderName = msg.sender_id
        ? teammateMap.get(msg.sender_id)?.name.toLowerCase() ?? ""
        : "";
      if (senderName.includes(trimmedSearch)) return true;
      const sopTitle = msg.referenced_sop_id
        ? sopRefMap.get(msg.referenced_sop_id)?.title.toLowerCase() ?? ""
        : "";
      return sopTitle.includes(trimmedSearch);
    });
  }, [activeMessages, sopRefMap, teammateMap, trimmedSearch]);

  const railContent = (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare
            className="h-4 w-4 text-accent-indigo"
            aria-hidden="true"
          />
          <span className="text-sm font-semibold text-foreground">
            Team Chat
          </span>
        </div>
        {canCreateChannels && (
          <Tooltip content="Create channel" side="bottom">
            <button
              type="button"
              onClick={() => setCreateChannelOpen(true)}
              aria-label="Create new channel"
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>
        )}
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto px-2.5 py-4">
        {/* Channels Section */}
        <div className="space-y-1">
          <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            Channels
          </p>
          {groupChannels.map((channel) => {
            const isActive = channel.id === activeChannelId;
            return (
              <button
                key={channel.id}
                type="button"
                onClick={() => handleSelectChannel(channel.id)}
                className={cn(
                  "relative flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                  isActive
                    ? "bg-surface-hover text-foreground before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                    : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  {channel.type === "leadership" ? (
                    <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : channel.is_announcement ? (
                    <Megaphone
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Hash className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{channel.name}</span>
                </span>
                {channel.unread_count > 0 && (
                  <span className="shrink-0 rounded-md bg-accent-indigo px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                    {channel.unread_count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Direct Messages Section */}
        <div className="space-y-1">
          <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            Direct Messages
          </p>
          {teammates
            .filter((t) => t.id !== currentUserId)
            .map((teammate) => {
              const dm = dmByPartner.get(teammate.id);
              const isActive = Boolean(dm && dm.id === activeChannelId);
              const isOnline = onlineUserIds.has(teammate.id);

              return (
                <button
                  key={teammate.id}
                  type="button"
                  onClick={() => handleOpenDm(teammate)}
                  className={cn(
                    "relative flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                    isActive
                      ? "bg-surface-hover text-foreground before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                      : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="relative shrink-0">
                      {teammate.signed_avatar_url ? (
                        <StorageImage
                          src={teammate.signed_avatar_url}
                          alt={teammate.name}
                          width={20}
                          height={20}
                          sizes="20px"
                          className="h-5 w-5 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-elevated text-[11px] font-semibold text-foreground">
                          {getInitials(teammate.name)}
                        </span>
                      )}
                      <span
                        aria-label={isOnline ? "Online" : "Offline"}
                        className={cn(
                          "absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-2 ring-surface",
                          isOnline ? "bg-[#10B981]" : "bg-muted-foreground/40"
                        )}
                      />
                    </span>
                    <span className="truncate">{teammate.name}</span>
                  </span>

                  {dm && dm.unread_count > 0 && (
                    <span className="shrink-0 rounded-md bg-accent-indigo px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                      {dm.unread_count}
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      </div>
    </div>
  );

  return (
    <div
      onPaste={handlePaste}
      className="flex h-[calc(100svh-3.5rem-3.25rem-env(safe-area-inset-bottom))] min-h-0 bg-background md:h-svh"
    >
      {/* Mobile Channel Drawer */}
      {mobileRailOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileRailOpen(false)}
          className="fixed inset-0 z-40 bg-[#080A12]/70 lg:hidden"
        />
      )}
      <aside
        aria-label="Chat channels and direct messages"
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 shrink-0 border-r border-border transition-transform duration-200 ease-out lg:static lg:translate-x-0",
          mobileRailOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {railContent}
      </aside>

      {/* Main Conversation Pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Channel Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileRailOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-foreground lg:hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Hash className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Channels</span>
              {otherChannelsUnreadCount > 0 && (
                <span className="rounded bg-accent-indigo px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none text-white">
                  {otherChannelsUnreadCount > 9 ? "9+" : otherChannelsUnreadCount}
                </span>
              )}
            </button>

            {activeChannel && (
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {activeChannel.type === "leadership" ? (
                    <Lock
                      className="h-4 w-4 shrink-0 text-accent-indigo"
                      aria-hidden="true"
                    />
                  ) : activeChannel.is_announcement ? (
                    <Megaphone
                      className="h-4 w-4 shrink-0 text-accent-indigo"
                      aria-hidden="true"
                    />
                  ) : activeChannel.type === "dm" ? null : (
                    <Hash
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                  <h1 className="truncate text-base font-semibold text-foreground">
                    {activeChannel.name}
                  </h1>
                  {activeChannel.type === "leadership" && (
                    <Badge variant="indigo">Managers &amp; CEO</Badge>
                  )}
                  {activeChannel.is_announcement && (
                    <Badge variant="draft">Announcements</Badge>
                  )}
                </div>
                {activeChannel.description && (
                  <p className="truncate text-xs text-muted-foreground">
                    {activeChannel.description}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Tooltip
              content={searchOpen ? "Close search" : "Search messages"}
              side="bottom"
            >
              <button
                type="button"
                aria-pressed={searchOpen}
                aria-label="Search channel messages"
                onClick={() => {
                  const next = !searchOpen;
                  setSearchOpen(next);
                  if (!next) {
                    setMessageSearchQuery("");
                  } else {
                    window.setTimeout(() => searchInputRef.current?.focus(), 0);
                  }
                }}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                  searchOpen
                    ? "bg-surface-elevated text-accent-indigo"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>

            <span className="whitespace-nowrap rounded-md bg-surface-elevated px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground">
              {onlineUserIds.size} online
            </span>
          </div>
        </header>

        {/* Inline Message Search Bar */}
        {searchOpen && (
          <div className="flex shrink-0 items-center gap-2 border-b border-border bg-surface/70 px-4 py-2 sm:px-6">
            <Search
              className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={messageSearchQuery}
              onChange={(event) => setMessageSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setMessageSearchQuery("");
                  setSearchOpen(false);
                }
              }}
              aria-label="Filter messages in this conversation"
              placeholder="Filter messages by text, teammate, or referenced SOP..."
              className="min-w-0 flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            {trimmedSearch && (
              <span className="shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground">
                {visibleMessages.length}{" "}
                {visibleMessages.length === 1 ? "match" : "matches"}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setMessageSearchQuery("");
                setSearchOpen(false);
              }}
              aria-label="Close message search"
              className="rounded p-1 text-muted-foreground hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Scrollable Message Stream */}
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 space-y-3">
          {activeChannelId && loadingChannelId === activeChannelId ? (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Loading messages...</span>
            </div>
          ) : activeMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center space-y-3 py-12">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-surface-elevated">
                <MessageSquare
                  className="h-5 w-5 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  No messages yet in{" "}
                  {activeChannel?.type === "dm"
                    ? activeChannel.name
                    : `#${activeChannel?.name ?? "general"}`}
                </p>
                <p className="max-w-xs text-xs text-muted-foreground">
                  Start the conversation, reference an SOP, or paste a
                  screenshot below.
                </p>
              </div>
              {canPostInActiveChannel && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setSopPickerOpen(true)}
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reference an SOP</span>
                  </Button>
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={() => composerRef.current?.focus()}
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Write a message</span>
                  </Button>
                </div>
              )}
            </div>
          ) : visibleMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center space-y-2.5 py-12">
              <p className="text-sm font-medium text-foreground">
                No messages matched &ldquo;{messageSearchQuery.trim()}&rdquo;
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setMessageSearchQuery("")}
              >
                Clear search
              </Button>
            </div>
          ) : (
            visibleMessages.map((msg, idx) => {
              const sender = msg.sender_id
                ? teammateMap.get(msg.sender_id)
                : undefined;
              const senderName = sender?.name ?? "Team member";
              const senderRole = sender?.role ?? "worker";
              const prevMsg = idx > 0 ? visibleMessages[idx - 1] : null;
              const isGrouped =
                Boolean(prevMsg) &&
                prevMsg!.sender_id === msg.sender_id &&
                new Date(msg.created_at).getTime() -
                  new Date(prevMsg!.created_at).getTime() <
                  5 * 60_000;

              const replyMsg = msg.reply_to_id
                ? messageMap.get(msg.reply_to_id)
                : undefined;
              const replyAuthor = replyMsg?.sender_id
                ? teammateMap.get(replyMsg.sender_id)?.name ?? "Teammate"
                : "Teammate";

              const referencedSop = msg.referenced_sop_id
                ? sopRefMap.get(msg.referenced_sop_id)
                : undefined;

              const canEditMsg = msg.sender_id === currentUserId;
              const canDeleteMsg = canEditMsg || canModerateAny;

              // Aggregate reactions by emoji
              const reactionGroups = ALLOWED_REACTION_EMOJIS.map((emoji) => {
                const matching = msg.reactions.filter((r) => r.emoji === emoji);
                return {
                  emoji,
                  count: matching.length,
                  reactedByMe: matching.some(
                    (r) => r.user_id === currentUserId
                  ),
                };
              }).filter((g) => g.count > 0);

              return (
                <div
                  key={msg.id}
                  className={cn(
                    "group relative rounded-lg px-3 py-1.5 transition-colors hover:bg-surface",
                    !isGrouped && "pt-3"
                  )}
                >
                  {/* Quote Reply Preview */}
                  {replyMsg && (
                    <div className="mb-1.5 ml-10 flex items-center gap-2 rounded border border-border bg-surface-elevated px-2.5 py-1 text-xs text-muted-foreground">
                      <CornerUpLeft
                        className="h-3 w-3 shrink-0 text-accent-indigo"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-foreground">
                        {replyAuthor}:
                      </span>
                      <span className="truncate">
                        {replyMsg.body || "Shared an attachment / SOP"}
                      </span>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    {isGrouped ? (
                      <span className="w-8 shrink-0 text-right font-mono text-[11px] font-medium text-muted-foreground/0 group-hover:text-muted-foreground">
                        {new Date(msg.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    ) : sender?.signed_avatar_url ? (
                      <StorageImage
                        src={sender.signed_avatar_url}
                        alt={senderName}
                        width={32}
                        height={32}
                        sizes="32px"
                        className="mt-0.5 h-8 w-8 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-xs font-semibold text-foreground">
                        {getInitials(senderName)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1.5">
                      {!isGrouped && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            {senderName}
                          </span>
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[11px] font-medium",
                              ROLE_META[senderRole].badgeClass
                            )}
                          >
                            {ROLE_META[senderRole].label}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {formatRelativeDate(msg.created_at)}
                          </span>
                          {msg.edited_at && (
                            <span className="text-xs text-muted-foreground">
                              (edited)
                            </span>
                          )}
                        </div>
                      )}

                      {editingMessageId === msg.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            autoFocus
                            value={editingBody}
                            onChange={(e) => setEditingBody(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void handleSaveEdit(msg);
                              } else if (e.key === "Escape") {
                                setEditingMessageId(null);
                              }
                            }}
                            className="h-9 flex-1 rounded-md bg-surface-elevated px-3 text-sm text-foreground ring-1 ring-inset ring-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleSaveEdit(msg)}
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Save</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => setEditingMessageId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        msg.body && (
                          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--foreground-body)]">
                            {msg.body}
                          </p>
                        )
                      )}

                      {/* Referenced SOP Card */}
                      {referencedSop && (
                        <Link
                          href={`/sops/${referencedSop.id}`}
                          onMouseEnter={() => prefetchSop(referencedSop.id)}
                          onFocus={() => prefetchSop(referencedSop.id)}
                          className="inline-flex max-w-md items-center gap-3 rounded-lg bg-surface-elevated px-3.5 py-2.5 text-left shadow-[0_1px_2px_var(--shadow-color-soft)] transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <FileText
                            className="h-4 w-4 shrink-0 text-accent-indigo"
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {referencedSop.title}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {referencedSop.category_name} · v
                              {referencedSop.current_version}
                            </p>
                          </div>
                        </Link>
                      )}

                      {/* Screenshot Attachment */}
                      {msg.signed_attachment_url && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxData({
                              url: msg.signed_attachment_url!,
                              caption: `${senderName} · ${formatRelativeDate(msg.created_at)}`,
                            })
                          }
                          className="block overflow-hidden rounded-lg bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-zoom-in"
                        >
                          <StorageImage
                            src={msg.signed_attachment_url}
                            alt="Chat screenshot attachment"
                            width={800}
                            height={600}
                            sizes="(max-width: 640px) 100vw, 384px"
                            className="h-auto w-auto max-h-64 max-w-sm object-contain"
                          />
                        </button>
                      )}

                      {/* Reaction Chips */}
                      {reactionGroups.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {reactionGroups.map((group) => (
                            <button
                              key={group.emoji}
                              type="button"
                              onClick={() =>
                                handleToggleReaction(msg, group.emoji)
                              }
                              className={cn(
                                "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                                group.reactedByMe
                                  ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)] ring-1 ring-accent-indigo/40"
                                  : "bg-surface-elevated text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                              )}
                            >
                              <span>{group.emoji}</span>
                              <span className="tabular-nums">
                                {group.count}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Hover Message Actions */}
                  <div className="fade-group absolute right-2 top-1.5 flex items-center gap-0.5 rounded-md bg-surface-elevated p-0.5 shadow-[0_2px_8px_var(--shadow-color-strong)] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
                    <div className="relative">
                      <button
                        type="button"
                        aria-label="Add reaction"
                        onClick={() =>
                          setReactionMenuMessageId((prev) =>
                            prev === msg.id ? null : msg.id
                          )
                        }
                        className="rounded p-1.5 text-muted-foreground hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                      >
                        <SmilePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      {reactionMenuMessageId === msg.id && (
                        <div className="absolute right-0 bottom-full z-20 mb-1 flex items-center gap-1 rounded-md bg-surface p-1 shadow-[0_6px_18px_var(--shadow-color-strong)] ring-1 ring-border">
                          {ALLOWED_REACTION_EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => handleToggleReaction(msg, emoji)}
                              className="rounded p-1 text-sm hover:bg-surface-hover cursor-pointer"
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label="Reply"
                      onClick={() => {
                        setReplyTarget(msg);
                        composerRef.current?.focus();
                      }}
                      className="rounded p-1.5 text-muted-foreground hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                    >
                      <CornerUpLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    {canEditMsg && (
                      <button
                        type="button"
                        aria-label="Edit message"
                        onClick={() => {
                          setEditingMessageId(msg.id);
                          setEditingBody(msg.body);
                        }}
                        className="rounded p-1.5 text-muted-foreground hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}

                    {canDeleteMsg && (
                      <button
                        type="button"
                        aria-label="Delete message"
                        onClick={() => handleDeleteMessage(msg)}
                        className="rounded p-1.5 text-muted-foreground hover:bg-[var(--destructive-bg)] hover:text-[var(--destructive-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Typing Indicator */}
        {activeTypingUsers.length > 0 && (
          <div className="px-6 pb-1 text-xs font-medium text-muted-foreground">
            {activeTypingUsers.slice(0, 2).join(", ")}{" "}
            {activeTypingUsers.length === 1 ? "is" : "are"} typing...
          </div>
        )}

        {/* Message Composer */}
        <div className="relative shrink-0 border-t border-border bg-surface p-3 sm:px-6 sm:py-4">
          {!canPostInActiveChannel ? (
            <p className="rounded-md bg-surface-elevated px-4 py-2.5 text-center text-xs font-medium text-muted-foreground">
              Only Managers and CEO can post in #announcements.
            </p>
          ) : (
            <div className="space-y-2.5">
              {/* Reply / SOP / Screenshot Attachment Previews */}
              {(replyTarget || attachedSop || pendingPreviewUrl) && (
                <div className="flex flex-wrap items-center gap-2">
                  {replyTarget && (
                    <span className="inline-flex items-center gap-2 rounded-md bg-surface-elevated px-2.5 py-1 text-xs text-foreground">
                      <CornerUpLeft className="h-3 w-3 text-accent-indigo" />
                      <span className="max-w-[200px] truncate">
                        Replying to{" "}
                        {replyTarget.sender_id
                          ? teammateMap.get(replyTarget.sender_id)?.name ??
                            "teammate"
                          : "teammate"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReplyTarget(null)}
                        aria-label="Cancel reply"
                        className="rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  )}

                  {attachedSop && (
                    <span className="inline-flex items-center gap-2 rounded-md bg-[var(--indigo-badge-bg)] px-2.5 py-1 text-xs font-medium text-[var(--indigo-badge-text)]">
                      <FileText className="h-3 w-3" />
                      <span className="max-w-[220px] truncate">
                        SOP: {attachedSop.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => setAttachedSop(null)}
                        aria-label="Remove SOP reference"
                        className="rounded p-0.5 hover:opacity-80 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  )}

                  {pendingPreviewUrl && (
                    <span className="inline-flex items-center gap-2 rounded-md bg-surface-elevated px-2 py-1 text-xs text-foreground">
                      <StorageImage
                        src={pendingPreviewUrl}
                        alt="Pending screenshot"
                        width={24}
                        height={24}
                        sizes="24px"
                        className="h-6 w-6 rounded object-cover"
                      />
                      <span>Screenshot attached</span>
                      <button
                        type="button"
                        onClick={clearPendingAttachment}
                        aria-label="Remove screenshot"
                        className="rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  )}
                </div>
              )}

              {/* @Mention Popover */}
              {mentionCandidates.length > 0 && (
                <div className="absolute bottom-full left-4 z-30 mb-2 w-64 rounded-lg bg-surface p-1.5 shadow-[0_8px_24px_var(--shadow-color-strong)] ring-1 ring-border">
                  {mentionCandidates.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => insertMention(person)}
                      className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-foreground hover:bg-surface-hover cursor-pointer"
                    >
                      <span className="truncate">{person.name}</span>
                      <span className="text-muted-foreground">
                        {ROLE_META[person.role].label}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* SOP Picker Popover */}
              {sopPickerOpen && (
                <div className="absolute bottom-full left-4 right-4 z-30 mb-2 max-w-md rounded-lg bg-surface p-3 shadow-[0_10px_28px_var(--shadow-color-strong)] ring-1 ring-border space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      Reference an SOP
                    </span>
                    <button
                      type="button"
                      onClick={() => setSopPickerOpen(false)}
                      aria-label="Close SOP picker"
                      className="rounded p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    autoFocus
                    value={sopPickerQuery}
                    onChange={(e) => setSopPickerQuery(e.target.value)}
                    placeholder="Filter SOPs by title or category..."
                    className="h-8 w-full rounded-md bg-surface-elevated px-2.5 text-xs text-foreground ring-1 ring-inset ring-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {filteredSopRefs.length === 0 ? (
                      <p className="py-3 text-center text-xs text-muted-foreground">
                        No matching SOPs.
                      </p>
                    ) : (
                      filteredSopRefs.map((sop) => (
                        <button
                          key={sop.id}
                          type="button"
                          onClick={() => {
                            setAttachedSop(sop);
                            setSopPickerOpen(false);
                            setSopPickerQuery("");
                            composerRef.current?.focus();
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-surface-hover cursor-pointer"
                        >
                          <span className="truncate font-medium text-foreground">
                            {sop.title}
                          </span>
                          <span className="shrink-0 text-muted-foreground">
                            {sop.category_name}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) handleSelectAttachment(file);
                  event.target.value = "";
                }}
              />

              <div className="flex items-end gap-2 rounded-lg bg-surface-elevated p-2 ring-1 ring-inset ring-border focus-within:ring-2 focus-within:ring-ring">
                <div className="flex shrink-0 items-center gap-0.5">
                  <Tooltip content="Attach screenshot (or Ctrl+V)" side="top">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Attach screenshot"
                      className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                    >
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </Tooltip>

                  <Tooltip content="Reference an SOP" side="top">
                    <button
                      type="button"
                      onClick={() => setSopPickerOpen((prev) => !prev)}
                      aria-label="Reference an SOP"
                      className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                    >
                      <FileText className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </Tooltip>

                  <Tooltip content="Mention teammate" side="top">
                    <button
                      type="button"
                      onClick={() => {
                        setComposerText((prev) => `${prev}@`);
                        setMentionQuery("");
                        composerRef.current?.focus();
                      }}
                      aria-label="Mention teammate"
                      className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                    >
                      <AtSign className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </Tooltip>
                </div>

                <textarea
                  ref={composerRef}
                  rows={1}
                  value={composerText}
                  onChange={(event) => handleComposerChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  placeholder={`Message ${
                    activeChannel?.type === "dm"
                      ? activeChannel.name
                      : `#${activeChannel?.name ?? "general"}`
                  } (Enter to send, Shift+Enter for newline)...`}
                  aria-label="Chat message"
                  className="max-h-32 min-h-[36px] flex-1 resize-none bg-transparent py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none"
                />

                <Button
                  type="button"
                  size="sm"
                  disabled={
                    isSending ||
                    (!composerText.trim() && !attachedSop && !pendingFile)
                  }
                  onClick={() => void handleSendMessage()}
                  aria-label="Send message"
                >
                  {isSending ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <SendHorizontal className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">Send</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <CreateChannelDialog
        open={createChannelOpen}
        onClose={() => setCreateChannelOpen(false)}
        onCreated={(channel: ChatChannel) => {
          const item: ChatChannelItem = {
            id: channel.id,
            slug: channel.slug,
            name: channel.name,
            description: channel.description,
            type: channel.type,
            is_announcement: channel.is_announcement,
            dm_partner_id: null,
            last_message_at: channel.last_message_at,
            unread_count: 0,
          };
          setChannels((prev) => [...prev, item]);
          void handleSelectChannel(channel.id);
        }}
      />

      <ImageLightbox
        imageUrl={lightboxData?.url ?? null}
        caption={lightboxData?.caption}
        onClose={() => setLightboxData(null)}
      />
    </div>
  );
}
