import {
  createAdminClient,
  isServiceRoleConfigured,
} from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { WorkspaceNotificationType } from "@/lib/types/database";

if (typeof window !== "undefined") {
  throw new Error("notifications/emit must only be used on the server.");
}

export interface NotificationDraft {
  userId: string;
  actorId: string;
  type: WorkspaceNotificationType;
  title: string;
  body?: string | null;
  href: string;
}

export async function createWorkspaceNotifications(
  entries: NotificationDraft[]
): Promise<void> {
  const uniqueRows = new Map<string, NotificationDraft>();
  for (const entry of entries) {
    if (!entry.userId || entry.userId === entry.actorId) continue;
    uniqueRows.set(`${entry.userId}:${entry.type}:${entry.href}`, entry);
  }

  if (uniqueRows.size === 0) return;

  try {
    const client = isServiceRoleConfigured()
      ? createAdminClient()
      : await createClient();

    const rows = Array.from(uniqueRows.values()).map((entry) => ({
      user_id: entry.userId,
      actor_id: entry.actorId,
      type: entry.type,
      title: entry.title.slice(0, 140),
      body: entry.body ? entry.body.slice(0, 240) : null,
      href: entry.href,
    }));

    await client.from("notifications").insert(rows);
  } catch {
    // Notification delivery is best-effort and must not fail primary actions
  }
}
