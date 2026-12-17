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
  Bookmark,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Flag,
  History,
  Link2,
  Loader2,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { deleteSopAction } from "@/app/(workspace)/actions";
import {
  duplicateSopAction,
  toggleSopBookmarkAction,
  toggleSopPinAction,
  toggleSopStatusAction,
} from "@/app/(workspace)/sops/actions";
import { SopCoachmark } from "@/components/sops/sop-coachmark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  type ContextMenuEntry,
  useContextMenu,
} from "@/components/ui/context-menu";
import {
  EmptyStateGuide,
  ExpandableSearchInput,
  SlidingPillTabs,
} from "@/components/ui/interaction-kit";
import { Tooltip } from "@/components/ui/tooltip";
import {
  canAuthorDraftSop,
  canCreateOrEditSop,
  canDeleteSop,
  canEditSopRecord,
  formatRelativeDate,
} from "@/lib/auth/permissions";
import { useScrollRestoration } from "@/lib/hooks/use-scroll-restoration";
import type { SopStatus, UserRole } from "@/lib/types/database";
import { cn } from "@/lib/utils";

const NEW_SOP_COACHMARK_KEY = "sop_coachmark_new_sop_dismissed";
const RECENTLY_VIEWED_KEY = "sop_recently_viewed";
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

export interface DashboardCategory {
  id: string;
  name: string;
}

export interface DashboardSop {
  id: string;
  title: string;
  category_id: string;
  status: SopStatus;
  created_by: string | null;
  author_name: string;
  is_pinned: boolean;
  verified_at: string | null;
  current_version: number;
  open_flag_count: number;
  ack_count: number;
  updated_at: string;
  step_count: number;
  searchable_step_text: string;
}

interface DashboardFeedProps {
  categories: DashboardCategory[];
  initialSops: DashboardSop[];
  initialBookmarkedIds: string[];
  totalTeamCount: number;
  currentUserId: string;
  userRole: UserRole;
}

function getFreshnessState(verifiedAt: string | null): "fresh" | "stale" | "none" {
  if (!verifiedAt) return "none";
  const ts = new Date(verifiedAt).getTime();
  if (Number.isNaN(ts)) return "none";
  return Date.now() - ts <= NINETY_DAYS_MS ? "fresh" : "stale";
}

export function DashboardFeed({
  categories,
  initialSops,
  initialBookmarkedIds,
  totalTeamCount,
  currentUserId,
  userRole,
}: DashboardFeedProps) {
  const router = useRouter();
  const { openContextMenu } = useContextMenu();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const rowRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const prefetchedSopsRef = useRef<Set<string>>(new Set());

  const [sops, setSops] = useState<DashboardSop[]>(initialSops);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(
    initialBookmarkedIds
  );
  const [recentSopIds, setRecentSopIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | SopStatus>("all");
  const [focusedSopId, setFocusedSopId] = useState<string | null>(null);
  const [sopToDelete, setSopToDelete] = useState<DashboardSop | null>(null);
  const [duplicatingSopId, setDuplicatingSopId] = useState<string | null>(null);
  const [togglingSopId, setTogglingSopId] = useState<string | null>(null);
  const [pinningSopId, setPinningSopId] = useState<string | null>(null);
  const [pulsedSopId, setPulsedSopId] = useState<string | null>(null);
  const [openMenuSopId, setOpenMenuSopId] = useState<string | null>(null);
  const [showNewSopCoachmark, setShowNewSopCoachmark] = useState(false);
  const [isDeleting, startDeleteTransition] = useTransition();

  useScrollRestoration("dashboard-feed");

  const triggerRowPulse = useCallback((sopId: string) => {
    setPulsedSopId(sopId);
    window.setTimeout(() => {
      setPulsedSopId((prev) => (prev === sopId ? null : prev));
    }, 620);
  }, []);

  useEffect(() => {
    if (!openMenuSopId) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest("[data-sop-row-menu]")) {
        setOpenMenuSopId(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenuSopId(null);
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenuSopId]);

  const canCreateOrEdit = canCreateOrEditSop(userRole);
  const canAuthor = canAuthorDraftSop(userRole);

  const prefetchSop = useCallback(
    (sopId: string) => {
      if (prefetchedSopsRef.current.has(sopId)) return;
      prefetchedSopsRef.current.add(sopId);
      router.prefetch(`/sops/${sopId}`);
    },
    [router]
  );

  useEffect(() => {
    setBookmarkedIds(initialBookmarkedIds);
  }, [initialBookmarkedIds]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setRecentSopIds(
            parsed.filter((id): id is string => typeof id === "string")
          );
        }
      }
    } catch {
      // Ignore unavailable storage
    }
  }, []);

  useEffect(() => {
    setSops(initialSops);
  }, [initialSops]);

  useEffect(() => {
    if (!canCreateOrEdit || initialSops.length > 0) {
      setShowNewSopCoachmark(false);
      return;
    }
    try {
      const dismissed = localStorage.getItem(NEW_SOP_COACHMARK_KEY);
      if (!dismissed) {
        setShowNewSopCoachmark(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, [canCreateOrEdit, initialSops.length]);

  const dismissNewSopCoachmark = () => {
    setShowNewSopCoachmark(false);
    try {
      localStorage.setItem(NEW_SOP_COACHMARK_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  };

  const filteredSops = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return sops.filter((sop) => {
      if (
        selectedCategoryId !== "all" &&
        sop.category_id !== selectedCategoryId
      ) {
        return false;
      }
      if (statusFilter !== "all" && sop.status !== statusFilter) {
        return false;
      }
      if (!query) return true;
      return (
        sop.title.toLowerCase().includes(query) ||
        sop.searchable_step_text.toLowerCase().includes(query)
      );
    });
  }, [sops, searchQuery, selectedCategoryId, statusFilter]);

  // Show Pinned SOPs once at top when viewing All categories; otherwise show inside selected category
  const pinnedSops = useMemo(() => {
    if (selectedCategoryId !== "all") return [];
    return filteredSops.filter((sop) => sop.is_pinned);
  }, [filteredSops, selectedCategoryId]);

  const pinnedIdSet = useMemo(
    () => new Set(pinnedSops.map((s) => s.id)),
    [pinnedSops]
  );

  const groupedSections = useMemo(() => {
    const hasQueryOrStatus =
      searchQuery.trim().length > 0 || statusFilter !== "all";
    return categories
      .map((category) => ({
        category,
        items: filteredSops.filter(
          (sop) =>
            sop.category_id === category.id &&
            (selectedCategoryId !== "all" || !pinnedIdSet.has(sop.id))
        ),
      }))
      .filter((section) => {
        if (selectedCategoryId !== "all") {
          return section.category.id === selectedCategoryId;
        }
        if (hasQueryOrStatus) {
          return section.items.length > 0;
        }
        return section.items.length > 0 || pinnedSops.length === 0;
      });
  }, [
    categories,
    filteredSops,
    pinnedIdSet,
    pinnedSops.length,
    searchQuery,
    selectedCategoryId,
    statusFilter,
  ]);

  const flatVisibleSops = useMemo(
    () => [
      ...pinnedSops,
      ...groupedSections.flatMap((section) => section.items),
    ],
    [groupedSections, pinnedSops]
  );

  useEffect(() => {
    if (
      focusedSopId &&
      !flatVisibleSops.some((sop) => sop.id === focusedSopId)
    ) {
      setFocusedSopId(null);
    }
  }, [flatVisibleSops, focusedSopId]);

  // Keyboard-first Dashboard navigation: / search, J/K or Arrows move, Enter opens, Esc clears
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (sopToDelete) return;
      if (document.querySelector("dialog[open]")) return;

      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName;
      const isInputFocused =
        tagName === "INPUT" ||
        tagName === "TEXTAREA" ||
        tagName === "SELECT" ||
        Boolean(target?.isContentEditable);

      if (event.key === "Escape") {
        if (target === searchInputRef.current) {
          searchInputRef.current?.blur();
          return;
        }
        if (focusedSopId) {
          setFocusedSopId(null);
        }
        return;
      }

      if (isInputFocused) return;

      if (event.key === "/") {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (flatVisibleSops.length === 0) return;

      if (event.key === "j" || event.key === "ArrowDown") {
        event.preventDefault();
        const currentIndex = focusedSopId
          ? flatVisibleSops.findIndex((s) => s.id === focusedSopId)
          : -1;
        const nextIndex =
          currentIndex < flatVisibleSops.length - 1 ? currentIndex + 1 : 0;
        const nextSop = flatVisibleSops[nextIndex];
        if (nextSop) {
          setFocusedSopId(nextSop.id);
          prefetchSop(nextSop.id);
          rowRefs.current[nextSop.id]?.scrollIntoView({
            block: "nearest",
          });
        }
      } else if (event.key === "k" || event.key === "ArrowUp") {
        event.preventDefault();
        const currentIndex = focusedSopId
          ? flatVisibleSops.findIndex((s) => s.id === focusedSopId)
          : flatVisibleSops.length;
        const prevIndex =
          currentIndex > 0 ? currentIndex - 1 : flatVisibleSops.length - 1;
        const prevSop = flatVisibleSops[prevIndex];
        if (prevSop) {
          setFocusedSopId(prevSop.id);
          prefetchSop(prevSop.id);
          rowRefs.current[prevSop.id]?.scrollIntoView({
            block: "nearest",
          });
        }
      } else if (event.key === "Enter" && focusedSopId) {
        const isButtonOrLink =
          target?.tagName === "BUTTON" || target?.tagName === "A";
        if (!isButtonOrLink) {
          event.preventDefault();
          router.push(`/sops/${focusedSopId}`);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [flatVisibleSops, focusedSopId, prefetchSop, router, sopToDelete]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedCategoryId !== "all" ||
    statusFilter !== "all";

  const draftCount = useMemo(
    () => sops.filter((s) => s.status === "draft").length,
    [sops]
  );

  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const bookmarkedIdSet = useMemo(
    () => new Set(bookmarkedIds),
    [bookmarkedIds]
  );

  const quickAccessItems = useMemo(() => {
    const sopById = new Map(sops.map((s) => [s.id, s]));
    const items: { sop: DashboardSop; kind: "saved" | "recent" }[] = [];
    const seen = new Set<string>();

    for (const id of bookmarkedIds) {
      const sop = sopById.get(id);
      if (sop && !seen.has(id)) {
        seen.add(id);
        items.push({ sop, kind: "saved" });
      }
    }

    for (const id of recentSopIds) {
      const sop = sopById.get(id);
      if (sop && !seen.has(id)) {
        seen.add(id);
        items.push({ sop, kind: "recent" });
      }
    }

    return items.slice(0, 6);
  }, [bookmarkedIds, recentSopIds, sops]);

  const handleToggleBookmark = async (sop: DashboardSop) => {
    const currentlySaved = bookmarkedIdSet.has(sop.id);
    const nextSaved = !currentlySaved;

    // 0ms optimistic bookmark toggle
    setBookmarkedIds((prev) =>
      nextSaved ? [...prev, sop.id] : prev.filter((id) => id !== sop.id)
    );

    const result = await toggleSopBookmarkAction(sop.id, nextSaved);
    if (result.error) {
      setBookmarkedIds((prev) =>
        currentlySaved
          ? [...prev, sop.id]
          : prev.filter((id) => id !== sop.id)
      );
      toast.error(result.error);
      return;
    }

    toast.success(
      nextSaved ? `Bookmarked "${sop.title}"` : `Removed "${sop.title}" bookmark`
    );
    triggerRowPulse(sop.id);
  };

  const handleToggleStatus = async (sop: DashboardSop) => {
    if (!canCreateOrEdit || togglingSopId === sop.id) return;
    const nextStatus: SopStatus =
      sop.status === "published" ? "draft" : "published";

    setTogglingSopId(sop.id);
    setSops((prev) =>
      prev.map((item) =>
        item.id === sop.id ? { ...item, status: nextStatus } : item
      )
    );

    const result = await toggleSopStatusAction(sop.id, nextStatus);
    setTogglingSopId(null);

    if (result.error) {
      setSops((prev) =>
        prev.map((item) =>
          item.id === sop.id ? { ...item, status: sop.status } : item
        )
      );
      toast.error(result.error);
      return;
    }

    toast.success(
      nextStatus === "published"
        ? `Published "${sop.title}"`
        : `Moved "${sop.title}" to drafts`
    );
    triggerRowPulse(sop.id);
    router.refresh();
  };

  const handleTogglePin = async (sop: DashboardSop) => {
    if (!canCreateOrEdit || pinningSopId === sop.id) return;
    const nextPinned = !sop.is_pinned;

    setPinningSopId(sop.id);
    setSops((prev) =>
      prev.map((item) =>
        item.id === sop.id ? { ...item, is_pinned: nextPinned } : item
      )
    );

    const result = await toggleSopPinAction(sop.id, nextPinned);
    setPinningSopId(null);

    if (result.error) {
      setSops((prev) =>
        prev.map((item) =>
          item.id === sop.id ? { ...item, is_pinned: sop.is_pinned } : item
        )
      );
      toast.error(result.error);
      return;
    }

    toast.success(
      nextPinned ? `Pinned "${sop.title}"` : `Unpinned "${sop.title}"`
    );
    triggerRowPulse(sop.id);
    router.refresh();
  };

  const handleDuplicate = async (sop: DashboardSop) => {
    setDuplicatingSopId(sop.id);
    const result = await duplicateSopAction(sop.id);
    setDuplicatingSopId(null);

    if (result.error || !result.sopId) {
      toast.error(result.error ?? "Unable to duplicate SOP.");
      return;
    }

    toast.success(`Duplicated "${sop.title}" as draft`);
    router.push(`/sops/${result.sopId}/edit`);
    router.refresh();
  };

  const handleConfirmDelete = () => {
    if (!sopToDelete) return;
    const target = sopToDelete;

    startDeleteTransition(async () => {
      const result = await deleteSopAction(target.id);
      if (result.error) {
        toast.error(result.error);
        setSopToDelete(null);
        return;
      }

      setSops((prev) => prev.filter((item) => item.id !== target.id));
      setSopToDelete(null);
      toast.success(`Deleted "${target.title}"`);
      router.refresh();
    });
  };

  const renderSopRow = (sop: DashboardSop, showCategoryBadge: boolean) => {
    const showDelete = canDeleteSop(
      userRole,
      sop.created_by,
      currentUserId,
      sop.status
    );
    const canEditRow = canEditSopRecord(
      userRole,
      sop.status,
      sop.created_by,
      currentUserId
    );
    const isBookmarked = bookmarkedIdSet.has(sop.id);
    const isMenuOpen = openMenuSopId === sop.id;
    const isDuplicatingThis = duplicatingSopId === sop.id;
    const isTogglingThis = togglingSopId === sop.id;
    const isPinningThis = pinningSopId === sop.id;
    const isKeyboardFocused = focusedSopId === sop.id;
    const freshness = getFreshnessState(sop.verified_at);

    return (
      <li
        key={sop.id}
        ref={(el) => {
          rowRefs.current[sop.id] = el;
        }}
        onMouseEnter={() => prefetchSop(sop.id)}
        onFocus={() => prefetchSop(sop.id)}
        onContextMenu={(event) => {
          if (event.shiftKey) return;
          const sopUrl = `${window.location.origin}/sops/${sop.id}`;
          const entries: ContextMenuEntry[] = [
            {
              type: "item",
              id: `row-open-${sop.id}`,
              label: "Open SOP",
              icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" />,
              onSelect: () => router.push(`/sops/${sop.id}`),
            },
            {
              type: "item",
              id: `row-newtab-${sop.id}`,
              label: "Open in new tab",
              icon: <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />,
              onSelect: () =>
                window.open(`/sops/${sop.id}`, "_blank", "noopener,noreferrer"),
            },
            {
              type: "item",
              id: `row-copy-${sop.id}`,
              label: "Copy SOP link",
              icon: <Link2 className="h-3.5 w-3.5" aria-hidden="true" />,
              onSelect: () => {
                void navigator.clipboard
                  .writeText(sopUrl)
                  .then(() => toast.success("Copied SOP link"))
                  .catch(() =>
                    toast.error("Unable to access clipboard from your browser.")
                  );
              },
            },
            { type: "separator", id: `row-sep-1-${sop.id}` },
            {
              type: "item",
              id: `row-bookmark-${sop.id}`,
              label: isBookmarked ? "Remove bookmark" : "Bookmark SOP",
              icon: <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />,
              checked: isBookmarked,
              onSelect: () => void handleToggleBookmark(sop),
            },
          ];

          if (canEditRow) {
            entries.push(
              {
                type: "item",
                id: `row-edit-${sop.id}`,
                label: "Edit SOP",
                icon: <Pencil className="h-3.5 w-3.5" aria-hidden="true" />,
                onSelect: () => router.push(`/sops/${sop.id}/edit`),
              },
              {
                type: "item",
                id: `row-status-${sop.id}`,
                label:
                  sop.status === "published" ? "Move to drafts" : "Publish",
                disabled: isTogglingThis,
                icon: <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />,
                onSelect: () => void handleToggleStatus(sop),
              },
              {
                type: "item",
                id: `row-pin-${sop.id}`,
                label: sop.is_pinned ? "Unpin" : "Pin to Dashboard",
                disabled: isPinningThis,
                icon: <Pin className="h-3.5 w-3.5" aria-hidden="true" />,
                checked: sop.is_pinned,
                onSelect: () => void handleTogglePin(sop),
              },
              {
                type: "item",
                id: `row-dup-${sop.id}`,
                label: "Duplicate as draft",
                disabled: isDuplicatingThis,
                icon: <Copy className="h-3.5 w-3.5" aria-hidden="true" />,
                onSelect: () => void handleDuplicate(sop),
              }
            );
          }

          if (showDelete) {
            entries.push(
              { type: "separator", id: `row-sep-del-${sop.id}` },
              {
                type: "item",
                id: `row-del-${sop.id}`,
                label: "Delete SOP",
                destructive: true,
                icon: <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />,
                onSelect: () => setSopToDelete(sop),
              }
            );
          }

          openContextMenu(event, entries, sop.title);
        }}
        className={cn(
          "group relative flex flex-col justify-between gap-3 rounded-lg bg-surface px-5 py-3.5 shadow-[0_1px_2px_var(--shadow-color-soft)] ring-1 ring-inset ring-border/70 transition-colors duration-150 hover:bg-surface-elevated sm:flex-row sm:items-center",
          isMenuOpen && "z-20",
          pulsedSopId === sop.id && "animate-success-pulse ring-1 ring-[var(--emerald-badge-border)]",
          isKeyboardFocused &&
            "bg-surface-elevated ring-1 ring-inset ring-border-strong"
        )}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/sops/${sop.id}`}
              className="truncate text-[15px] font-medium text-foreground focus-visible:outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {sop.title}
            </Link>

            {showCategoryBadge && (
              <Badge variant="indigo">
                {categoryNameById.get(sop.category_id) ?? "Category"}
              </Badge>
            )}

            {sop.status === "draft" && <Badge variant="draft">Draft</Badge>}

            {freshness === "fresh" && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-[var(--emerald-badge-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--emerald-badge-text)]">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                <span>Verified</span>
              </span>
            )}

            {freshness === "stale" && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-[var(--draft-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--draft-text)]">
                <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                <span>Review due</span>
              </span>
            )}

            {canCreateOrEdit && sop.open_flag_count > 0 && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-[var(--destructive-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--destructive-text)]">
                <Flag className="h-3 w-3" aria-hidden="true" />
                <span>
                  {sop.open_flag_count}{" "}
                  {sop.open_flag_count === 1 ? "flag" : "flags"}
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono text-[11px] font-medium">
              v{sop.current_version}
            </span>
            <span aria-hidden="true">·</span>
            <span>By {sop.author_name}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden="true" />
              Updated {formatRelativeDate(sop.updated_at)}
            </span>
            {canCreateOrEdit && totalTeamCount > 0 && sop.status === "published" && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {sop.ack_count}/{totalTeamCount} read
                </span>
              </>
            )}
          </div>
        </div>

        <div className="relative z-10 flex shrink-0 items-center justify-between gap-2.5 sm:justify-end">
          {canCreateOrEdit && (
            <Tooltip
              content={
                sop.status === "published"
                  ? "Click to move to drafts"
                  : "Click to publish"
              }
            >
              <button
                type="button"
                disabled={isTogglingThis}
                onClick={() => handleToggleStatus(sop)}
                aria-label={
                  sop.status === "published"
                    ? `Move ${sop.title} to drafts`
                    : `Publish ${sop.title}`
                }
                className={cn(
                  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:opacity-50",
                  sop.status === "published"
                    ? "bg-[var(--emerald-badge-bg)] text-[var(--emerald-badge-text)] hover:opacity-85"
                    : "bg-[var(--draft-bg)] text-[var(--draft-text)] hover:opacity-85"
                )}
              >
                {isTogglingThis ? (
                  <Loader2
                    className="h-3 w-3 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      sop.status === "published"
                        ? "bg-[var(--emerald-badge-text)]"
                        : "bg-[var(--draft-text)]"
                    )}
                  />
                )}
                <span>
                  {sop.status === "published" ? "Published" : "Draft"}
                </span>
              </button>
            </Tooltip>
          )}

          <span className="whitespace-nowrap rounded-md bg-surface-elevated px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground">
            {sop.step_count} {sop.step_count === 1 ? "step" : "steps"}
          </span>

          <Tooltip
            content={isBookmarked ? "Remove bookmark" : "Bookmark SOP"}
          >
            <button
              type="button"
              onClick={() => handleToggleBookmark(sop)}
              aria-pressed={isBookmarked}
              aria-label={
                isBookmarked
                  ? `Remove ${sop.title} bookmark`
                  : `Bookmark ${sop.title}`
              }
              className={cn(
                "rounded-md p-2 transition-[color,opacity,background-color] duration-150 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                isBookmarked
                  ? "text-accent-indigo"
                  : "text-muted-foreground hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
              )}
            >
              <Bookmark
                className={cn("h-4 w-4", isBookmarked && "fill-current")}
                aria-hidden="true"
              />
            </button>
          </Tooltip>

          {canEditRow && (
            <div className="relative flex items-center gap-1" data-sop-row-menu>
              <Tooltip content="Edit SOP">
                <Link
                  href={`/sops/${sop.id}/edit`}
                  aria-label={`Edit ${sop.title}`}
                  className="rounded-md p-2 text-muted-foreground transition-[color,opacity,background-color] duration-150 hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Tooltip>

              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={isMenuOpen}
                aria-label={`More actions for ${sop.title}`}
                onClick={() =>
                  setOpenMenuSopId((prev) => (prev === sop.id ? null : sop.id))
                }
                className={cn(
                  "rounded-md p-2 text-muted-foreground transition-[color,opacity,background-color] duration-150 hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                  !isMenuOpen &&
                    "sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100",
                  isMenuOpen && "bg-surface-hover text-foreground opacity-100"
                )}
              >
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              </button>

              {isMenuOpen && (
                <div
                  role="menu"
                  aria-label={`Actions for ${sop.title}`}
                  className="origin-menu-tr absolute right-0 top-full z-30 mt-1.5 min-w-[184px] rounded-lg bg-surface-elevated py-1 shadow-[0_12px_32px_var(--shadow-color-strong)] ring-1 ring-border"
                >
                  <Link
                    href={`/sops/${sop.id}/edit`}
                    role="menuitem"
                    onClick={() => setOpenMenuSopId(null)}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none"
                  >
                    <Pencil
                      className="h-3.5 w-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>Edit SOP</span>
                  </Link>

                  {canCreateOrEdit && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={isPinningThis}
                        onClick={() => {
                          setOpenMenuSopId(null);
                          void handleTogglePin(sop);
                        }}
                        className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none cursor-pointer disabled:opacity-50"
                      >
                        <Pin
                          className={cn(
                            "h-3.5 w-3.5",
                            sop.is_pinned
                              ? "text-accent-indigo"
                              : "text-muted-foreground"
                          )}
                          aria-hidden="true"
                        />
                        <span>{sop.is_pinned ? "Unpin SOP" : "Pin to top"}</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        disabled={isDuplicatingThis}
                        onClick={() => {
                          setOpenMenuSopId(null);
                          void handleDuplicate(sop);
                        }}
                        className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none cursor-pointer disabled:opacity-50"
                      >
                        <Copy
                          className="h-3.5 w-3.5 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>Duplicate as draft</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenuSopId(null);
                      void handleToggleBookmark(sop);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none cursor-pointer"
                  >
                    <Bookmark
                      className={cn(
                        "h-3.5 w-3.5",
                        isBookmarked
                          ? "fill-current text-accent-indigo"
                          : "text-muted-foreground"
                      )}
                      aria-hidden="true"
                    />
                    <span>
                      {isBookmarked ? "Remove bookmark" : "Bookmark SOP"}
                    </span>
                  </button>

                  {showDelete && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuSopId(null);
                        setSopToDelete(sop);
                      }}
                      className="mt-0.5 flex w-full items-center gap-2.5 border-t border-border/70 px-3 py-2 text-left text-xs font-medium text-[var(--destructive-text)] transition-colors hover:bg-[var(--destructive-bg)] focus-visible:bg-[var(--destructive-bg)] focus-visible:outline-none cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete SOP</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </li>
    );
  };

  const categoryTabs = useMemo<
    Array<{ id: string; label: string; count?: number }>
  >(
    () => [
      { id: "all", label: "All", count: sops.length },
      ...categories.map((c) => ({ id: c.id, label: c.name })),
    ],
    [categories, sops.length]
  );

  return (
    <div className="animate-mask-reveal mx-auto w-full max-w-5xl space-y-7 px-4 py-6 sm:px-8 sm:py-7">
      {/* Top Bar: Title + Expandable Search (Primary creation action lives cleanly in sidebar/mobile bar) */}
      <header className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Workspace SOPs
            </h1>
            <p className="max-w-[60ch] text-sm text-muted-foreground">
              Standard operating procedures organized by category.
            </p>
          </div>

          <ExpandableSearchInput
            inputRef={searchInputRef}
            value={searchQuery}
            onChange={setSearchQuery}
            onClear={() => setSearchQuery("")}
            label="Search SOPs"
            placeholder="Search SOPs or steps..."
            shortcutHint="/"
          />
        </div>

        {/* Clean Flat Category Filter Buttons (no side gradient fade) + Status Segmented Control */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter by category"
            className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5"
          >
            {categoryTabs.map((cat) => {
              const selected = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={cn(
                    "inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                    selected
                      ? "bg-surface-hover text-foreground ring-1 ring-inset ring-border-strong"
                      : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                  )}
                >
                  <span>{cat.label}</span>
                  {typeof cat.count === "number" && (
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {cat.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {flatVisibleSops.length > 0 && (
              <span className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:inline-flex">
                <kbd className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium">
                  J
                </kbd>
                <span>/</span>
                <kbd className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium">
                  K
                </kbd>
                <span>navigate</span>
              </span>
            )}

            {canCreateOrEdit && sops.length > 0 && (
              <SlidingPillTabs
                ariaLabel="Filter by status"
                showCheck={false}
                size="sm"
                items={[
                  { id: "all", label: "All" },
                  { id: "published", label: "Published" },
                  { id: "draft", label: "Drafts", count: draftCount },
                ]}
                value={statusFilter}
                onChange={setStatusFilter}
              />
            )}
          </div>
        </div>
      </header>

      <p className="sr-only" aria-live="polite">
        Showing {flatVisibleSops.length} {flatVisibleSops.length === 1 ? "procedure" : "procedures"}
        {selectedCategoryId !== "all" ? " in selected category" : ""}
      </p>

      {/* Saved & Recently Viewed Quick Strip */}
      {quickAccessItems.length > 0 && !hasActiveFilters && (
        <section aria-label="Saved and recently viewed" className="space-y-2.5">
          <p className="px-1 text-xs font-medium text-muted-foreground">
            Saved &amp; recent
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {quickAccessItems.map(({ sop, kind }) => (
              <Link
                key={sop.id}
                href={`/sops/${sop.id}`}
                onMouseEnter={() => prefetchSop(sop.id)}
                onFocus={() => prefetchSop(sop.id)}
                className="inline-flex max-w-[230px] shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-surface px-3 py-1.5 text-xs font-medium text-foreground shadow-[0_1px_2px_var(--shadow-color-soft)] transition-colors hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {kind === "saved" ? (
                  <Bookmark
                    className="h-3.5 w-3.5 shrink-0 fill-current text-accent-indigo"
                    aria-hidden="true"
                  />
                ) : (
                  <History
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">{sop.title}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Main Content */}
      {sops.length === 0 && categories.length === 0 ? (
        <div className="relative">
          <EmptyStateGuide
            icon={<FileText className="h-5 w-5" aria-hidden="true" />}
            title="Start your SOP playbook"
            description={
              canAuthor
                ? "Document your team's repeatable processes with step screenshots, spotlight boxes, and quick comprehension checks."
                : "Published SOPs from your team will appear here as soon as managers publish them."
            }
            tips={
              canAuthor
                ? [
                    "Paste rough notes into the AI Architect to auto-draft steps and visual placeholders.",
                    "Use Ctrl+V screenshots or Platform-Layout AI mockups for clear step visuals.",
                  ]
                : ["Press / anytime to search across all procedures once published."]
            }
            action={
              canAuthor ? (
                <div className="relative inline-block">
                  <Link
                    href="/sops/new"
                    onClick={dismissNewSopCoachmark}
                    className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-[0_1px_2px_var(--shadow-color-soft)] transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{canCreateOrEdit ? "Create your first SOP" : "Propose your first SOP"}</span>
                  </Link>

                  {showNewSopCoachmark && (
                    <SopCoachmark
                      title="Create your first SOP"
                      description="Open the step-by-step builder, upload or paste screenshots, format instructions cleanly, and publish for your team."
                      arrowSide="top"
                      onNext={dismissNewSopCoachmark}
                      onSkip={dismissNewSopCoachmark}
                      className="mx-auto mt-3 text-left"
                    />
                  )}
                </div>
              ) : undefined
            }
          />
        </div>
      ) : (pinnedSops.length === 0 && groupedSections.length === 0) ||
        (hasActiveFilters && filteredSops.length === 0) ? (
        <EmptyStateGuide
          icon={<Search className="h-5 w-5" aria-hidden="true" />}
          title="No SOPs match this view"
          description={
            searchQuery.trim()
              ? `No procedures matched "${searchQuery.trim()}". Reset your filters or search by a broader keyword.`
              : "Nothing fits this category or status filter yet."
          }
          tips={[
            "Try clearing active category/status pills to see all workspace SOPs.",
            canAuthor
              ? "Need a new procedure for this category? Create or propose one right away."
              : "Use Quick Jump (Ctrl+K) to switch between Training Tracks and Live Runs.",
          ]}
          action={
            hasActiveFilters ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategoryId("all");
                  setStatusFilter("all");
                }}
              >
                Reset filters
              </Button>
            ) : undefined
          }
          secondaryAction={
            canAuthor ? (
              <Link
                href="/sops/new"
                className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{canCreateOrEdit ? "New SOP" : "Propose SOP"}</span>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-7">
          {/* Pinned SOPs Section */}
          {pinnedSops.length > 0 && (
            <section aria-label="Pinned SOPs" className="space-y-3">
              <div className="flex items-baseline justify-between gap-4 px-1">
                <h2 className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <Pin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                  <span>Pinned &amp; critical</span>
                </h2>
                <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                  {pinnedSops.length}{" "}
                  {pinnedSops.length === 1 ? "SOP" : "SOPs"}
                </span>
              </div>

              <ul className="space-y-2">
                {pinnedSops.map((sop) => renderSopRow(sop, true))}
              </ul>
            </section>
          )}

          {/* Category Sections */}
          {groupedSections.map(({ category, items }) => (
            <section key={category.id} className="space-y-3">
              <div className="flex items-baseline justify-between gap-4 px-1">
                <h2 className="text-xs font-medium text-muted-foreground">
                  {category.name}
                </h2>
                <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                  {items.length} {items.length === 1 ? "SOP" : "SOPs"}
                </span>
              </div>

              {items.length === 0 ? (
                <div className="rounded-lg bg-surface/70 px-4 py-3.5 text-xs text-muted-foreground">
                  No SOPs in this category yet.
                </div>
              ) : (
                <ul className="space-y-2">
                  {items.map((sop) => renderSopRow(sop, false))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(sopToDelete)}
        title="Delete SOP immediately"
        description={
          sopToDelete
            ? `Permanently delete "${sopToDelete.title}" along with all its steps and uploaded images?`
            : ""
        }
        urgencyNote="Immediate and irreversible — team members will lose access right away."
        confirmLabel="Delete SOP"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setSopToDelete(null);
        }}
      />
    </div>
  );
}
