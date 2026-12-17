import {
  createAdminClient,
  isServiceRoleConfigured,
} from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/types/database";

if (typeof window !== "undefined") {
  throw new Error("tracks/queries must only be used on the server.");
}

export interface TrackSopItemStatus {
  sopId: string;
  title: string;
  categoryName: string;
  currentVersion: number;
  hasQuiz: boolean;
  isCompleted: boolean;
  completionLabel: "Passed Quiz" | "Acknowledged" | "Pending";
}

export interface MyAssignedTrackRow {
  trackId: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  isOverdue: boolean;
  assignmentSource: string;
  items: TrackSopItemStatus[];
  completedCount: number;
  totalCount: number;
}

export interface TrackAssignmentRow {
  id: string;
  targetRole: UserRole | null;
  targetUserId: string | null;
  targetLabel: string;
  dueDate: string | null;
}

export interface TrackLearnerProgressRow {
  userId: string;
  name: string;
  role: UserRole;
  completedCount: number;
  totalCount: number;
}

export interface ManagedTrackRow {
  id: string;
  title: string;
  description: string | null;
  createdAt: string;
  sops: { sopId: string; title: string; hasQuiz: boolean }[];
  assignments: TrackAssignmentRow[];
  learnerProgress: TrackLearnerProgressRow[];
}

export interface SelectablePublishedSop {
  id: string;
  title: string;
  categoryName: string;
  hasQuiz: boolean;
}

export interface SelectableTeamMember {
  id: string;
  name: string;
  role: UserRole;
}

export interface TracksPagePayload {
  myAssignedTracks: MyAssignedTrackRow[];
  managedTracks: ManagedTrackRow[];
  publishedSops: SelectablePublishedSop[];
  teamMembers: SelectableTeamMember[];
}

interface RelCategory {
  name: string;
}

function firstRel<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

export async function fetchTracksPayload(params: {
  viewerId: string;
  viewerRole: UserRole;
  isManagerOrCeo: boolean;
}): Promise<TracksPagePayload> {
  const client = isServiceRoleConfigured()
    ? createAdminClient()
    : await createClient();

  const [
    { data: tracksData },
    { data: trackSopsData },
    { data: assignmentsData },
    { data: sopsData },
    { data: quizQuestionsData },
    { data: passedAttemptsData },
    { data: acksData },
    { data: profilesData },
  ] = await Promise.all([
    client
      .from("training_tracks")
      .select("id, title, description, created_at")
      .order("created_at", { ascending: false }),
    client
      .from("training_track_sops")
      .select("track_id, sop_id, item_order")
      .order("item_order", { ascending: true }),
    client
      .from("training_track_assignments")
      .select("id, track_id, target_role, target_user_id, due_date")
      .order("created_at", { ascending: false }),
    client
      .from("sops")
      .select("id, title, current_version, categories(name)")
      .eq("status", "published")
      .order("title", { ascending: true }),
    client.from("sop_quiz_questions").select("sop_id"),
    client
      .from("sop_quiz_attempts")
      .select("sop_id, sop_version, user_id")
      .eq("passed", true),
    client
      .from("sop_acknowledgments")
      .select("sop_id, user_id, acknowledged_version"),
    client
      .from("profiles")
      .select("id, full_name, email, role")
      .order("full_name", { ascending: true }),
  ]);

  const sopsWithQuiz = new Set((quizQuestionsData ?? []).map((q) => q.sop_id));

  const publishedSopMap = new Map<
    string,
    {
      id: string;
      title: string;
      categoryName: string;
      currentVersion: number;
      hasQuiz: boolean;
    }
  >();

  for (const sop of sopsData ?? []) {
    const cat = firstRel(sop.categories as RelCategory | RelCategory[] | null);
    publishedSopMap.set(sop.id, {
      id: sop.id,
      title: sop.title,
      categoryName: cat?.name ?? "Uncategorized",
      currentVersion: sop.current_version ?? 1,
      hasQuiz: sopsWithQuiz.has(sop.id),
    });
  }

  // Build O(1) completion lookup per user: `${userId}:${sopId}`
  const passedByUserSop = new Set<string>();
  for (const attempt of passedAttemptsData ?? []) {
    const sopMeta = publishedSopMap.get(attempt.sop_id);
    if (sopMeta && attempt.sop_version === sopMeta.currentVersion) {
      passedByUserSop.add(`${attempt.user_id}:${attempt.sop_id}`);
    }
  }

  const ackedByUserSop = new Set<string>();
  for (const ack of acksData ?? []) {
    const sopMeta = publishedSopMap.get(ack.sop_id);
    if (sopMeta && ack.acknowledged_version === sopMeta.currentVersion) {
      ackedByUserSop.add(`${ack.user_id}:${ack.sop_id}`);
    }
  }

  const isSopDoneForUser = (userId: string, sopId: string): boolean => {
    const sopMeta = publishedSopMap.get(sopId);
    if (!sopMeta) return false;
    if (sopMeta.hasQuiz) {
      return passedByUserSop.has(`${userId}:${sopId}`);
    }
    return ackedByUserSop.has(`${userId}:${sopId}`);
  };

  const trackSopsByTrack = new Map<string, string[]>();
  for (const row of trackSopsData ?? []) {
    const arr = trackSopsByTrack.get(row.track_id) ?? [];
    arr.push(row.sop_id);
    trackSopsByTrack.set(row.track_id, arr);
  }

  const teamMembers: SelectableTeamMember[] = (profilesData ?? []).map((p) => ({
    id: p.id,
    name: p.full_name?.trim() || p.email || "Team member",
    role: p.role as UserRole,
  }));
  const profileMap = new Map(teamMembers.map((m) => [m.id, m]));

  const assignmentsByTrack = new Map<
    string,
    {
      id: string;
      targetRole: UserRole | null;
      targetUserId: string | null;
      dueDate: string | null;
    }[]
  >();

  for (const row of assignmentsData ?? []) {
    const arr = assignmentsByTrack.get(row.track_id) ?? [];
    arr.push({
      id: row.id,
      targetRole: (row.target_role as UserRole | null) ?? null,
      targetUserId: row.target_user_id ?? null,
      dueDate: row.due_date ?? null,
    });
    assignmentsByTrack.set(row.track_id, arr);
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const myAssignedTracks: MyAssignedTrackRow[] = [];
  const managedTracks: ManagedTrackRow[] = [];

  for (const track of tracksData ?? []) {
    const orderedSopIds = (trackSopsByTrack.get(track.id) ?? []).filter((id) =>
      publishedSopMap.has(id)
    );
    const trackAssignments = assignmentsByTrack.get(track.id) ?? [];

    // Check if track is assigned to viewer directly or via viewer's role
    const viewerMatches = trackAssignments.filter(
      (a) =>
        a.targetUserId === params.viewerId ||
        a.targetRole === params.viewerRole
    );

    if (viewerMatches.length > 0) {
      // Earliest due date if assigned multiple ways
      const dueDates = viewerMatches
        .map((m) => m.dueDate)
        .filter((d): d is string => Boolean(d))
        .sort();
      const earliestDue = dueDates[0] ?? null;

      const items: TrackSopItemStatus[] = orderedSopIds.map((sopId) => {
        const meta = publishedSopMap.get(sopId)!;
        const done = isSopDoneForUser(params.viewerId, sopId);
        return {
          sopId: meta.id,
          title: meta.title,
          categoryName: meta.categoryName,
          currentVersion: meta.currentVersion,
          hasQuiz: meta.hasQuiz,
          isCompleted: done,
          completionLabel: done
            ? meta.hasQuiz
              ? "Passed Quiz"
              : "Acknowledged"
            : "Pending",
        };
      });

      const completedCount = items.filter((item) => item.isCompleted).length;
      const directMatch = viewerMatches.some(
        (m) => m.targetUserId === params.viewerId
      );

      myAssignedTracks.push({
        trackId: track.id,
        title: track.title,
        description: track.description ?? null,
        dueDate: earliestDue,
        isOverdue:
          Boolean(earliestDue) &&
          earliestDue! < todayStr &&
          completedCount < items.length,
        assignmentSource: directMatch
          ? "Assigned to you"
          : `Assigned to ${params.viewerRole}s`,
        items,
        completedCount,
        totalCount: items.length,
      });
    }

    if (params.isManagerOrCeo) {
      const assignedUserIds = new Set<string>();
      const assignmentRows: TrackAssignmentRow[] = trackAssignments.map((a) => {
        let targetLabel = "Unknown target";
        if (a.targetUserId) {
          assignedUserIds.add(a.targetUserId);
          targetLabel = profileMap.get(a.targetUserId)?.name ?? "Team member";
        } else if (a.targetRole) {
          targetLabel =
            a.targetRole === "ceo"
              ? "CEOs"
              : a.targetRole === "manager"
                ? "Managers"
                : "All Workers";
          for (const member of teamMembers) {
            if (member.role === a.targetRole) {
              assignedUserIds.add(member.id);
            }
          }
        }

        return {
          id: a.id,
          targetRole: a.targetRole,
          targetUserId: a.targetUserId,
          targetLabel,
          dueDate: a.dueDate,
        };
      });

      const learnerProgress: TrackLearnerProgressRow[] = Array.from(
        assignedUserIds
      )
        .map((uid) => {
          const member = profileMap.get(uid);
          if (!member) return null;
          const completedCount = orderedSopIds.filter((sopId) =>
            isSopDoneForUser(uid, sopId)
          ).length;
          return {
            userId: uid,
            name: member.name,
            role: member.role,
            completedCount,
            totalCount: orderedSopIds.length,
          };
        })
        .filter((row): row is TrackLearnerProgressRow => Boolean(row))
        .sort((a, b) => a.completedCount - b.completedCount);

      managedTracks.push({
        id: track.id,
        title: track.title,
        description: track.description ?? null,
        createdAt: track.created_at,
        sops: orderedSopIds.map((id) => {
          const meta = publishedSopMap.get(id)!;
          return { sopId: id, title: meta.title, hasQuiz: meta.hasQuiz };
        }),
        assignments: assignmentRows,
        learnerProgress,
      });
    }
  }

  return {
    myAssignedTracks,
    managedTracks,
    publishedSops: Array.from(publishedSopMap.values()).map((s) => ({
      id: s.id,
      title: s.title,
      categoryName: s.categoryName,
      hasQuiz: s.hasQuiz,
    })),
    teamMembers,
  };
}
