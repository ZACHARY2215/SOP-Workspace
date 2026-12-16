"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, X } from "lucide-react";
import { toast } from "sonner";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/(workspace)/notifications/actions";
import { formatRelativeDate } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/client";
import type { WorkspaceNotification } from "@/lib/types/database";
import { cn } from "@/lib/utils";

export function useWorkspaceNotifications(userId: string) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>(
    []
  );

  useEffect(() => {
    const supabase = createClient();

    supabase
      .from("notifications")
      .select(
        "id, user_id, actor_id, type, title, body, href, is_read, created_at"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(25)
      .then(({ data }) => {
        if (data) {
          setNotifications(data as WorkspaceNotification[]);
        }
      });

    const channelName = `user-notifications-${userId}-${crypto.randomUUID()}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const item = payload.new as WorkspaceNotification;
          setNotifications((prev) =>
            prev.some((n) => n.id === item.id)
              ? prev
              : [item, ...prev].slice(0, 25)
          );
          toast(item.title, {
            description: item.body ?? undefined,
          });
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const handleOpenItem = useCallback(
    (item: WorkspaceNotification, onClose: () => void) => {
      if (!item.is_read) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
        );
        void markNotificationReadAction(item.id);
      }
      onClose();
      router.push(item.href);
    },
    [router]
  );

  const handleMarkAllRead = useCallback(() => {
    if (unreadCount === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    void markAllNotificationsReadAction();
  }, [unreadCount]);

  return {
    notifications,
    unreadCount,
    handleOpenItem,
    handleMarkAllRead,
  };
}

interface NotificationBellButtonProps {
  unreadCount: number;
  onClick: () => void;
}

export function NotificationBellButton({
  unreadCount,
  onClick,
}: NotificationBellButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={
        unreadCount > 0
          ? `Notifications (${unreadCount} unread)`
          : "Notifications"
      }
      title="Notifications"
      className="relative flex h-8 w-8 shrink-0 select-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
    >
      <Bell className="h-4 w-4" aria-hidden="true" />
      {unreadCount > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent-indigo px-1 text-[11px] font-semibold tabular-nums leading-none text-white">
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      )}
    </button>
  );
}

interface NotificationInboxDialogProps {
  open: boolean;
  onClose: () => void;
  notifications: WorkspaceNotification[];
  unreadCount: number;
  onOpenItem: (item: WorkspaceNotification, onClose: () => void) => void;
  onMarkAllRead: () => void;
}

export function NotificationInboxDialog({
  open,
  onClose,
  notifications,
  unreadCount,
  onOpenItem,
  onMarkAllRead,
}: NotificationInboxDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event)) {
        onClose();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: "any" } as Record<string, string>)}
      className="mt-16 mx-auto w-[calc(100%-2rem)] max-w-md rounded-[10px] bg-surface p-0 text-foreground shadow-[0_18px_48px_var(--shadow-color-strong)] ring-1 ring-border"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-accent-indigo" aria-hidden="true" />
          <h1 id={titleId} className="text-sm font-semibold text-foreground">
            Inbox
          </h1>
          {unreadCount > 0 && (
            <span className="rounded bg-[var(--indigo-badge-bg)] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--indigo-badge-text)]">
              {unreadCount} unread
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mark all read</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="rounded-md p-1 text-muted-foreground hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="max-h-[400px] overflow-y-auto p-2">
        {notifications.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            You&apos;re all caught up. Mentions, DMs, flagged steps, and SOP
            updates will appear here.
          </p>
        ) : (
          <ul className="space-y-1">
            {notifications.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onOpenItem(item, onClose)}
                  className={cn(
                    "flex w-full items-start gap-2.5 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                    !item.is_read && "bg-surface-elevated/70"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                      item.is_read ? "bg-transparent" : "bg-accent-indigo"
                    )}
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-medium text-foreground">
                      {item.title}
                    </p>
                    {item.body && (
                      <p className="truncate text-xs text-muted-foreground">
                        {item.body}
                      </p>
                    )}
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {formatRelativeDate(item.created_at)}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}
