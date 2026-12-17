import type { SopStatus, UserRole } from "@/lib/types/database";

export function canCreateOrEditSop(role: UserRole): boolean {
  return role === "ceo" || role === "manager";
}

export function canAuthorDraftSop(role: UserRole): boolean {
  return role === "ceo" || role === "manager" || role === "worker";
}

export function canPublishSop(role: UserRole): boolean {
  return role === "ceo" || role === "manager";
}

export function canEditSopRecord(
  role: UserRole,
  status: SopStatus,
  createdBy: string | null,
  userId: string
): boolean {
  if (role === "ceo" || role === "manager") return true;
  return status === "draft" && createdBy === userId;
}

export function canManageCategories(role: UserRole): boolean {
  return role === "ceo" || role === "manager";
}

export function canDeleteSop(
  role: UserRole,
  createdBy: string | null,
  userId: string,
  status?: SopStatus
): boolean {
  if (role === "ceo") return true;
  if (role === "manager" && createdBy === userId) return true;
  if (role === "worker" && status === "draft" && createdBy === userId) {
    return true;
  }
  return false;
}

export function canManageTeam(role: UserRole): boolean {
  return role === "ceo";
}

export const ROLE_META: Record<
  UserRole,
  { label: string; badgeClass: string }
> = {
  ceo: {
    label: "CEO",
    badgeClass:
      "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)]",
  },
  manager: {
    label: "Manager",
    badgeClass:
      "bg-[var(--emerald-badge-bg)] text-[var(--emerald-badge-text)]",
  },
  worker: {
    label: "Worker",
    badgeClass: "bg-surface-elevated text-muted-foreground",
  },
};

export function getInitials(
  fullName?: string | null,
  email?: string | null
): string {
  const source = (fullName ?? "").trim() || (email ?? "").trim();
  if (!source) return "U";

  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Recently";

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60_000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}
