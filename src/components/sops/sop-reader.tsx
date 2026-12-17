"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileDown,
  Flag,
  History,
  LayoutList,
  Link2,
  Loader2,
  Maximize2,
  Pencil,
  Pin,
  Play,
  PlayCircle,
  Printer,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { deleteSopAction } from "@/app/(workspace)/actions";
import { startSopRunAction } from "@/app/(workspace)/runs/actions";
import {
  acknowledgeSopAction,
  duplicateSopAction,
  resolveSopFlagAction,
  toggleSopBookmarkAction,
  toggleSopPinAction,
  verifySopAction,
  type QuizSubmissionResult,
} from "@/app/(workspace)/sops/actions";
import { FlagStepDialog } from "@/components/sops/flag-step-dialog";
import { GuidedWorkflowView } from "@/components/sops/guided-workflow-view";
import { ImageLightbox } from "@/components/sops/image-lightbox";
import { RichTextContent } from "@/components/sops/rich-text-content";
import { SopQuizSection } from "@/components/sops/sop-quiz-section";
import { SopWalkthroughPlayer } from "@/components/sops/sop-walkthrough-player";
import { VersionHistoryDialog } from "@/components/sops/version-history-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { formatRelativeDate, ROLE_META } from "@/lib/auth/permissions";
import type { LoadedSop, SopWorkspaceExtras } from "@/lib/sops/queries";
import { sopToMarkdown } from "@/lib/sops/markdown-export";
import { estimateSopReadMinutes } from "@/lib/sops/rich-text";
import type { UserRole } from "@/lib/types/database";
import { cn } from "@/lib/utils";

const RECENTLY_VIEWED_KEY = "sop_recently_viewed";
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

interface SopReaderProps {
  sop: LoadedSop;
  extras: SopWorkspaceExtras;
  canEdit: boolean;
  canDelete: boolean;
  userRole: UserRole;
  userDisplayName: string;
}

function getFreshness(verifiedAt: string | null): "fresh" | "stale" | "none" {
  if (!verifiedAt) return "none";
  const ts = new Date(verifiedAt).getTime();
  if (Number.isNaN(ts)) return "none";
  return Date.now() - ts <= NINETY_DAYS_MS ? "fresh" : "stale";
}

export function SopReader({
  sop,
  extras,
  canEdit,
  canDelete,
  userRole,
  userDisplayName,
}: SopReaderProps) {
  const router = useRouter();
  const storageKey = `sop_progress_${sop.id}`;
  const isManagerOrCeo = userRole !== "worker";

  const [viewMode, setViewMode] = useState<"guided" | "full" | "video">("guided");
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [loadedImages, setLoadedImages] = useState<Record<string, boolean>>({});
  const [activeStepNumber, setActiveStepNumber] = useState<number>(1);
  const [isBookmarked, setIsBookmarked] = useState(extras.isBookmarked);
  const [isPinned, setIsPinned] = useState(sop.is_pinned);
  const [verifiedAt, setVerifiedAt] = useState(sop.verified_at);
  const [myAck, setMyAck] = useState(extras.myAcknowledgment);
  const [openFlags, setOpenFlags] = useState(extras.openFlags);
  const [complianceExpanded, setComplianceExpanded] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  const [flagTarget, setFlagTarget] = useState<{
    stepId: string;
    stepTitle: string;
    stepNumber: number;
  } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [lightboxData, setLightboxData] = useState<{
    url: string;
    caption: string;
  } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [startRunOpen, setStartRunOpen] = useState(false);
  const [runLabel, setRunLabel] = useState("");

  const [isStartingRun, startRunTransition] = useTransition();
  const [isDeleting, startDeleteTransition] = useTransition();
  const [isDuplicating, startDuplicateTransition] = useTransition();
  const [isPinning, startPinTransition] = useTransition();
  const [isVerifying, startVerifyTransition] = useTransition();
  const [isAcknowledging, startAckTransition] = useTransition();
  const [resolvingFlagId, setResolvingFlagId] = useState<string | null>(null);

  useEffect(() => {
    setIsPinned(sop.is_pinned);
    setVerifiedAt(sop.verified_at);
  }, [sop.is_pinned, sop.verified_at]);

  useEffect(() => {
    setIsBookmarked(extras.isBookmarked);
    setMyAck(extras.myAcknowledgment);
    setOpenFlags(extras.openFlags);
  }, [extras.isBookmarked, extras.myAcknowledgment, extras.openFlags]);

  useEffect(() => {
    let rafId = 0;
    const updateScroll = () => {
      rafId = 0;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setScrollProgress(0);
        return;
      }
      const next = Math.min(1, Math.max(0, window.scrollY / docHeight));
      setScrollProgress(next);
    };

    const handleScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest("[data-reader-export-menu]")) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setExportMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [exportMenuOpen]);

  // Track recently viewed SOPs locally for instant Dashboard strip
  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      const prev = raw ? (JSON.parse(raw) as unknown) : [];
      const existing = Array.isArray(prev)
        ? prev.filter((id): id is string => typeof id === "string")
        : [];
      const next = [sop.id, ...existing.filter((id) => id !== sop.id)].slice(
        0,
        8
      );
      localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, [sop.id]);

  const estimatedMinutes = useMemo(
    () => estimateSopReadMinutes(sop.steps),
    [sop.steps]
  );

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const validIds = new Set(sop.steps.map((s) => s.id));
          setCompletedIds(
            parsed.filter(
              (id): id is string => typeof id === "string" && validIds.has(id)
            )
          );
        }
      }
    } catch {
      // Ignore unavailable sessionStorage
    }
  }, [sop.steps, storageKey]);

  // Observe visible step sections for desktop Jump Rail active indicator
  useEffect(() => {
    if (sop.steps.length === 0) return;

    const elements = sop.steps
      .map((_, index) => document.getElementById(`step-${index + 1}`))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top
          );

        const topEntry = visible[0];
        if (topEntry?.target.id.startsWith("step-")) {
          const num = Number.parseInt(
            topEntry.target.id.replace("step-", ""),
            10
          );
          if (!Number.isNaN(num)) {
            setActiveStepNumber(num);
          }
        }
      },
      {
        rootMargin: "-96px 0px -55% 0px",
        threshold: 0.1,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sop.steps]);

  const persistProgress = (nextIds: string[]) => {
    setCompletedIds(nextIds);
    try {
      if (nextIds.length === 0) {
        sessionStorage.removeItem(storageKey);
      } else {
        sessionStorage.setItem(storageKey, JSON.stringify(nextIds));
      }
    } catch {
      // Ignore unavailable sessionStorage
    }
  };

  const toggleStep = (stepId: string) => {
    const exists = completedIds.includes(stepId);
    const nextIds = exists
      ? completedIds.filter((id) => id !== stepId)
      : [...completedIds, stepId];
    persistProgress(nextIds);
  };

  const markStepComplete = (stepId: string) => {
    if (!completedIds.includes(stepId)) {
      persistProgress([...completedIds, stepId]);
    }
  };

  const handleQuizPassed = (result: QuizSubmissionResult) => {
    if (result.passed) {
      setMyAck({
        acknowledged_version: sop.current_version,
        acknowledged_at: new Date().toISOString(),
      });
    }
  };

  const handleCopyStepLink = async (stepNumber: number) => {
    try {
      const url = `${window.location.origin}/sops/${sop.id}#step-${stepNumber}`;
      await navigator.clipboard.writeText(url);
      toast.success(`Copied link to Step ${stepNumber}`);
    } catch {
      toast.error("Unable to copy link from your browser.");
    }
  };

  const handleToggleBookmark = async () => {
    const nextSaved = !isBookmarked;
    setIsBookmarked(nextSaved);
    const result = await toggleSopBookmarkAction(sop.id, nextSaved);
    if (result.error) {
      setIsBookmarked(!nextSaved);
      toast.error(result.error);
      return;
    }
    toast.success(nextSaved ? "SOP bookmarked" : "Bookmark removed");
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(sopToMarkdown(sop));
      toast.success("Copied SOP as Markdown");
    } catch {
      toast.error("Unable to copy Markdown from your browser.");
    }
  };

  const handleDownloadMarkdown = () => {
    const md = sopToMarkdown(sop);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const slug =
      sop.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "sop";
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug}-v${sop.current_version}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${slug}-v${sop.current_version}.md`);
  };

  const handleTogglePin = () => {
    const nextPinned = !isPinned;
    setIsPinned(nextPinned);
    startPinTransition(async () => {
      const result = await toggleSopPinAction(sop.id, nextPinned);
      if (result.error) {
        setIsPinned(!nextPinned);
        toast.error(result.error);
        return;
      }
      toast.success(nextPinned ? "Pinned to Dashboard" : "Unpinned SOP");
      router.refresh();
    });
  };

  const handleVerify = () => {
    startVerifyTransition(async () => {
      const result = await verifySopAction(sop.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      if (result.verifiedAt) {
        setVerifiedAt(result.verifiedAt);
      }
      toast.success("Marked SOP as verified and up to date");
      router.refresh();
    });
  };

  const handleAcknowledge = () => {
    startAckTransition(async () => {
      const result = await acknowledgeSopAction(sop.id, sop.current_version);
      if (result.error || !result.acknowledgedAt) {
        toast.error(result.error ?? "Unable to record acknowledgment.");
        return;
      }
      setMyAck({
        acknowledged_version: sop.current_version,
        acknowledged_at: result.acknowledgedAt,
      });
      toast.success(`Acknowledged v${sop.current_version}`);
      router.refresh();
    });
  };

  const handleResolveFlag = async (flagId: string) => {
    setResolvingFlagId(flagId);
    const result = await resolveSopFlagAction(flagId, sop.id);
    setResolvingFlagId(null);

    if (result.error) {
      toast.error(result.error);
      return;
    }

    setOpenFlags((prev) => prev.filter((f) => f.id !== flagId));
    toast.success("Flag resolved");
    router.refresh();
  };

  const handleDuplicate = () => {
    startDuplicateTransition(async () => {
      const result = await duplicateSopAction(sop.id);
      if (result.error || !result.sopId) {
        toast.error(result.error ?? "Unable to duplicate SOP.");
        return;
      }

      toast.success("SOP duplicated as draft");
      router.push(`/sops/${result.sopId}/edit`);
      router.refresh();
    });
  };

  const handleConfirmDelete = () => {
    startDeleteTransition(async () => {
      const result = await deleteSopAction(sop.id);
      if (result.error) {
        toast.error(result.error);
        setDeleteDialogOpen(false);
        return;
      }

      toast.success(`Deleted "${sop.title}"`);
      router.push("/");
      router.refresh();
    });
  };

  const handleStartRun = (event: React.FormEvent) => {
    event.preventDefault();
    startRunTransition(async () => {
      const result = await startSopRunAction({
        sopId: sop.id,
        runLabel,
      });
      if (result.error || !result.runId) {
        toast.error(result.error ?? "Unable to start SOP run.");
        return;
      }
      toast.success(`Started run "${runLabel}"`);
      setStartRunOpen(false);
      setRunLabel("");
      router.push(`/runs/${result.runId}`);
    });
  };

  const totalSteps = sop.steps.length;
  const completedCount = completedIds.length;
  const allComplete = totalSteps > 0 && completedCount === totalSteps;
  const progressRatio = totalSteps > 0 ? completedCount / totalSteps : 0;

  const freshness = getFreshness(verifiedAt);
  const ackIsCurrent = myAck?.acknowledged_version === sop.current_version;
  const ackIsStale =
    Boolean(myAck) && myAck!.acknowledged_version < sop.current_version;

  const compliantCount = extras.complianceRoster.filter(
    (m) => m.is_current
  ).length;
  const complianceRatio =
    extras.complianceRoster.length > 0
      ? compliantCount / extras.complianceRoster.length
      : 0;

  return (
    <div className="flex min-h-full flex-col">
      {/* Sticky Top Action Bar */}
      <div className="no-print sticky top-14 z-20 border-b border-border bg-background md:top-0">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-8">
          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-1.5 text-sm"
          >
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-1.5 py-1 font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Dashboard</span>
              <span className="sm:hidden">Back</span>
            </Link>
            <ChevronRight
              className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground/60 sm:block"
              aria-hidden="true"
            />
            <span className="hidden truncate text-xs font-medium text-muted-foreground sm:inline">
              {sop.category_name}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            {sop.status === "published" && (
              <Tooltip content="Start a tracked checklist run" side="bottom">
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={() => setStartRunOpen(true)}
                  className="h-9 px-3 text-sm"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Start Run</span>
                </Button>
              </Tooltip>
            )}

            <Tooltip
              content={isBookmarked ? "Remove bookmark" : "Bookmark SOP"}
              side="bottom"
            >
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-pressed={isBookmarked}
                onClick={() => void handleToggleBookmark()}
                className={cn(
                  "h-9 px-3 text-sm",
                  isBookmarked && "text-accent-indigo"
                )}
              >
                <Bookmark
                  className={cn(
                    "h-3.5 w-3.5",
                    isBookmarked && "fill-current"
                  )}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">
                  {isBookmarked ? "Saved" : "Save"}
                </span>
              </Button>
            </Tooltip>

            <div className="relative" data-reader-export-menu>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-haspopup="menu"
                aria-expanded={exportMenuOpen}
                onClick={() => setExportMenuOpen((prev) => !prev)}
                className="h-9 px-3 text-sm"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Export</span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 text-muted-foreground transition-transform duration-150",
                    exportMenuOpen && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </Button>

              {exportMenuOpen && (
                <div
                  role="menu"
                  aria-label="Export options"
                  className="animate-popover-in absolute right-0 top-full z-30 mt-1.5 min-w-[190px] rounded-lg bg-surface-elevated py-1 shadow-[0_12px_32px_var(--shadow-color-strong)] ring-1 ring-border"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportMenuOpen(false);
                      void handleCopyMarkdown();
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none cursor-pointer"
                  >
                    <FileDown
                      className="h-3.5 w-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>Copy as Markdown</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportMenuOpen(false);
                      handleDownloadMarkdown();
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none cursor-pointer"
                  >
                    <Download
                      className="h-3.5 w-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>Download .md file</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportMenuOpen(false);
                      window.print();
                    }}
                    className="flex w-full items-center gap-2.5 border-t border-border/70 px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none cursor-pointer"
                  >
                    <Printer
                      className="h-3.5 w-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>Print / Save as PDF</span>
                  </button>
                </div>
              )}
            </div>

            {canEdit && isManagerOrCeo && (
              <>
                <Tooltip
                  content={isPinned ? "Unpin from Dashboard" : "Pin to Dashboard"}
                  side="bottom"
                >
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isPinning}
                    onClick={handleTogglePin}
                    className={cn(
                      "h-9 px-3 text-sm",
                      isPinned && "text-accent-indigo"
                    )}
                  >
                    <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden md:inline">
                      {isPinned ? "Pinned" : "Pin"}
                    </span>
                  </Button>
                </Tooltip>

                <Tooltip content="Confirm accuracy today" side="bottom">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isVerifying}
                    onClick={handleVerify}
                    className="h-9 px-3 text-sm"
                  >
                    {isVerifying ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span className="hidden md:inline">Verify</span>
                  </Button>
                </Tooltip>

                <Tooltip content="View and restore past versions" side="bottom">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setHistoryOpen(true)}
                    className="h-9 px-3 text-sm"
                  >
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline font-mono">
                      v{sop.current_version}
                    </span>
                  </Button>
                </Tooltip>

                <Tooltip content="Clone as a new draft" side="bottom">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isDuplicating}
                    onClick={handleDuplicate}
                    className="h-9 px-3 text-sm"
                  >
                    {isDuplicating ? (
                      <>
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Duplicating...</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden lg:inline">Duplicate</span>
                      </>
                    )}
                  </Button>
                </Tooltip>
              </>
            )}

            {canEdit && (
              <Link
                href={`/sops/${sop.id}/edit`}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-surface-elevated px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit</span>
              </Link>
            )}

            {canDelete && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-9 px-3.5 text-sm"
                onClick={() => setDeleteDialogOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </Button>
            )}
          </div>
        </div>

        {/* GPU-composited progress indicator (checklist completion or scroll progress) */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full overflow-hidden bg-transparent"
        >
          <div
            className="h-full w-full origin-left bg-accent-indigo transition-transform duration-150"
            style={{
              transform: `scaleX(${completedCount > 0 ? progressRatio : scrollProgress})`,
            }}
          />
        </div>
      </div>

      {/* Main Walkthrough Container */}
      <div className="mx-auto w-full max-w-5xl space-y-8 px-5 py-9 pb-24 sm:px-8">
        <header className="max-w-3xl space-y-4 pb-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="indigo">{sop.category_name}</Badge>
            {sop.status === "draft" && <Badge variant="draft">Draft</Badge>}
            {isPinned && (
              <Badge variant="default">
                <Pin
                  className="mr-1 h-3 w-3 text-accent-indigo"
                  aria-hidden="true"
                />
                Pinned
              </Badge>
            )}
            {freshness === "fresh" && verifiedAt && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-[var(--emerald-badge-bg)] px-2 py-0.5 text-xs font-medium text-[var(--emerald-badge-text)]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Verified {formatRelativeDate(verifiedAt)}</span>
              </span>
            )}
            {freshness === "stale" && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-[var(--draft-bg)] px-2 py-0.5 text-xs font-medium text-[var(--draft-text)]">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Review overdue (&gt;90d)</span>
              </span>
            )}
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {sop.title}
          </h1>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono font-medium text-foreground">
              v{sop.current_version}
            </span>
            <span aria-hidden="true">·</span>
            <span>By {sop.author_name}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {totalSteps} {totalSteps === 1 ? "step" : "steps"}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="h-3 w-3" aria-hidden="true" />
              <span>~{estimatedMinutes} min read</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>Updated {formatRelativeDate(sop.updated_at)}</span>
          </div>

          {/* 3-Mode Experience Switcher */}
          <div
            role="tablist"
            aria-label="SOP reading mode"
            className="no-print inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "guided"}
              onClick={() => setViewMode("guided")}
              className={cn(
                "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                viewMode === "guided"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
              )}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Guided</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "full"}
              onClick={() => setViewMode("full")}
              className={cn(
                "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                viewMode === "full"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
              )}
            >
              <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Full View</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "video"}
              onClick={() => setViewMode("video")}
              className={cn(
                "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                viewMode === "video"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
              )}
            >
              <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Watch Video</span>
            </button>
          </div>

          {/* Open Flag Alert Banner for Managers/CEO */}
          {canEdit && openFlags.length > 0 && (
            <div
              role="status"
              className="no-print flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--draft-bg)] px-4 py-3 text-xs text-[var(--draft-text)]"
            >
              <div className="flex items-center gap-2 font-medium">
                <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {openFlags.length} open{" "}
                  {openFlags.length === 1 ? "flag" : "flags"} reported by
                  teammates — review highlighted steps below.
                </span>
              </div>
              <Link
                href={`/sops/${sop.id}/edit`}
                className="whitespace-nowrap font-semibold underline underline-offset-4 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
              >
                Edit SOP
              </Link>
            </div>
          )}

          {/* Compositor-only transform progress bar */}
          {totalSteps > 0 && (
            <div className="no-print space-y-2 pt-2">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="tabular-nums font-medium text-muted-foreground">
                  {completedCount} of {totalSteps}{" "}
                  {totalSteps === 1 ? "step" : "steps"} completed
                </span>
                {completedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => persistProgress([])}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              <div
                role="progressbar"
                aria-label="Walkthrough step progress"
                aria-valuemin={0}
                aria-valuemax={totalSteps}
                aria-valuenow={completedCount}
                className="h-1.5 w-full overflow-hidden rounded-full bg-surface-hover"
              >
                <div
                  className={cn(
                    "h-full w-full origin-left transition-transform duration-200 ease-out",
                    allComplete ? "bg-[#10B981]" : "bg-accent-indigo"
                  )}
                  style={{ transform: `scaleX(${progressRatio})` }}
                />
              </div>
            </div>
          )}
        </header>

        {viewMode === "guided" && (
          <GuidedWorkflowView
            sop={sop}
            extras={extras}
            userRole={userRole}
            userDisplayName={userDisplayName}
            completedIds={completedIds}
            onToggleStepComplete={toggleStep}
            onMarkStepComplete={markStepComplete}
            onOpenLightbox={(url, caption) => setLightboxData({ url, caption })}
            onFlagStep={(target) => setFlagTarget(target)}
            onCopyStepLink={handleCopyStepLink}
            onQuizPassed={handleQuizPassed}
          />
        )}

        {viewMode === "video" && <SopWalkthroughPlayer sop={sop} />}

        {viewMode === "full" && (
          <div className="flex items-start gap-10">
            <article className="min-w-0 flex-1 max-w-3xl space-y-8">

          {/* Ordered Step Cards */}
          <ol className="space-y-5">
            {sop.steps.map((step, index) => {
              const stepNum = index + 1;
              const isChecked = completedIds.includes(step.id);
              const imageLoaded = Boolean(loadedImages[step.id]);
              const stepFlags = openFlags.filter((f) => f.step_id === step.id);

              return (
                <li
                  key={step.id}
                  id={`step-${stepNum}`}
                  className={cn(
                    "fade-group print-step-card scroll-mt-24 rounded-[10px] bg-surface p-5 sm:p-6 shadow-[0_1px_2px_var(--shadow-color-soft),0_4px_14px_var(--shadow-color-soft)] space-y-4 transition-opacity duration-150",
                    isChecked && "opacity-60"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <button
                        type="button"
                        aria-pressed={isChecked}
                        aria-label={
                          isChecked
                            ? `Mark step ${stepNum} incomplete`
                            : `Mark step ${stepNum} complete`
                        }
                        onClick={() => toggleStep(step.id)}
                        className={cn(
                          "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                          isChecked
                            ? "bg-[var(--emerald-badge-bg)] text-[var(--emerald-badge-text)]"
                            : "bg-surface-elevated text-foreground hover:bg-surface-hover"
                        )}
                      >
                        {isChecked ? (
                          <Check
                            className="animate-check-pop h-3.5 w-3.5 stroke-[2.5]"
                            aria-hidden="true"
                          />
                        ) : (
                          stepNum
                        )}
                      </button>

                      <h2
                        className={cn(
                          "text-base font-medium leading-snug sm:text-lg",
                          isChecked
                            ? "text-muted-foreground line-through decoration-muted-foreground/50"
                            : "text-foreground"
                        )}
                      >
                        {step.title}
                      </h2>
                    </div>

                    <div className="no-print flex shrink-0 items-center gap-0.5">
                      <Tooltip content="Flag outdated step" side="top">
                        <button
                          type="button"
                          onClick={() =>
                            setFlagTarget({
                              stepId: step.id,
                              stepTitle: step.title,
                              stepNumber: stepNum,
                            })
                          }
                          aria-label={`Flag Step ${stepNum} as outdated`}
                          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-[var(--draft-bg)] hover:text-[var(--draft-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                        >
                          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </Tooltip>

                      <Tooltip
                        content={`Copy link to Step ${stepNum}`}
                        side="top"
                      >
                        <button
                          type="button"
                          onClick={() => handleCopyStepLink(stepNum)}
                          aria-label={`Copy link to Step ${stepNum}`}
                          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                        >
                          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </Tooltip>
                    </div>
                  </div>

                  {/* Inline Open Flags on this Step */}
                  {stepFlags.length > 0 && (
                    <div className="no-print space-y-2">
                      {stepFlags.map((flag) => (
                        <div
                          key={flag.id}
                          className="flex flex-col justify-between gap-2 rounded-lg bg-[var(--draft-bg)] px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-medium text-[var(--draft-text)]">
                              Flagged by {flag.reporter_name} ·{" "}
                              {formatRelativeDate(flag.created_at)}
                            </p>
                            <p className="text-foreground">{flag.note}</p>
                          </div>
                          {canEdit && (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              disabled={resolvingFlagId === flag.id}
                              onClick={() => handleResolveFlag(flag.id)}
                            >
                              {resolvingFlagId === flag.id ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Check
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                              <span>Mark resolved</span>
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {step.signed_image_url && (
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxData({
                          url: step.signed_image_url!,
                          caption: `Step ${stepNum}: ${step.title}`,
                        })
                      }
                      aria-label={`Zoom image for step ${stepNum}: ${step.title}`}
                      className={cn(
                        "group relative block w-full overflow-hidden rounded-lg bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-zoom-in",
                        step.callout_box && "aspect-video"
                      )}
                    >
                      {!imageLoaded && (
                        <div
                          aria-hidden="true"
                          className="h-56 w-full animate-pulse bg-surface-elevated"
                        />
                      )}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={step.signed_image_url}
                        alt={step.title}
                        onLoad={() =>
                          setLoadedImages((prev) => ({
                            ...prev,
                            [step.id]: true,
                          }))
                        }
                        className={cn(
                          "mx-auto w-full object-contain transition-opacity duration-200",
                          step.callout_box ? "h-full" : "max-h-[440px]",
                          imageLoaded ? "opacity-100" : "h-0 opacity-0"
                        )}
                      />
                      {imageLoaded && step.callout_box && (
                        <div
                          aria-hidden="true"
                          style={{
                            left: `${step.callout_box.x * 100}%`,
                            top: `${step.callout_box.y * 100}%`,
                            width: `${step.callout_box.w * 100}%`,
                            height: `${step.callout_box.h * 100}%`,
                          }}
                          className="pointer-events-none absolute rounded-md border-2 border-accent-indigo bg-accent-indigo/15 shadow-[0_0_0_9999px_rgba(15,15,15,0.28)]"
                        >
                          {step.callout_box.label && (
                            <span className="absolute -top-6 left-0 inline-flex items-center whitespace-nowrap rounded bg-accent-indigo px-1.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
                              {step.callout_box.label}
                            </span>
                          )}
                        </div>
                      )}
                      <span className="no-print pointer-events-none eased-scrim-bottom absolute inset-0 flex items-end justify-center pb-4 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-surface px-3 py-1.5 text-xs font-medium text-foreground shadow-[0_4px_12px_var(--shadow-color-strong)]">
                          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Click to zoom</span>
                        </span>
                      </span>
                    </button>
                  )}

                  {step.description && (
                    <RichTextContent content={step.description} />
                  )}
                </li>
              );
            })}
          </ol>

          {/* Read Receipt & Team Compliance Section */}
          <section
            aria-label="Read receipt and team compliance"
            className="no-print space-y-4 pt-2"
          >
            {/* Worker / Reader Acknowledgment */}
            <div className="flex flex-col justify-between gap-4 rounded-[10px] bg-surface p-5 shadow-[0_1px_2px_var(--shadow-color-soft),0_4px_14px_var(--shadow-color-soft)] sm:flex-row sm:items-center">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-foreground">
                  {ackIsCurrent
                    ? `Acknowledged v${sop.current_version}`
                    : ackIsStale
                      ? `Updated to v${sop.current_version} since you read v${myAck!.acknowledged_version}`
                      : `Confirm you read this SOP (v${sop.current_version})`}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {ackIsCurrent && myAck
                    ? `Recorded ${formatRelativeDate(myAck.acknowledged_at)}. You are up to date.`
                    : ackIsStale
                      ? "Changes were published since your last sign-off. Review and re-acknowledge below."
                      : "Sign off once you have reviewed all steps so team compliance stays current."}
                </p>
              </div>

              {ackIsCurrent ? (
                <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[var(--emerald-badge-bg)] px-3 py-2 text-xs font-medium text-[var(--emerald-badge-text)]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Current</span>
                </span>
              ) : (
                <Button
                  type="button"
                  disabled={isAcknowledging}
                  onClick={handleAcknowledge}
                >
                  {isAcknowledging ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Recording...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {ackIsStale
                          ? `Re-acknowledge v${sop.current_version}`
                          : "Mark as Read & Understood"}
                      </span>
                    </>
                  )}
                </Button>
              )}
            </div>

            {/* Manager/CEO Team Compliance Panel */}
            {canEdit && extras.complianceRoster.length > 0 && (
              <div className="rounded-[10px] bg-surface p-5 shadow-[0_1px_2px_var(--shadow-color-soft),0_4px_14px_var(--shadow-color-soft)] space-y-4">
                <button
                  type="button"
                  aria-expanded={complianceExpanded}
                  onClick={() => setComplianceExpanded((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Users
                      className="h-4 w-4 text-accent-indigo"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-foreground">
                      Team Compliance
                    </span>
                    <span className="whitespace-nowrap rounded-md bg-surface-elevated px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                      {compliantCount} / {extras.complianceRoster.length} current
                    </span>
                  </div>

                  <ChevronDown
                    className={cn(
                      "h-4 w-4 text-muted-foreground transition-transform duration-150",
                      complianceExpanded && "rotate-180"
                    )}
                    aria-hidden="true"
                  />
                </button>

                <div
                  role="progressbar"
                  aria-label="Team acknowledgment rate"
                  aria-valuemin={0}
                  aria-valuemax={extras.complianceRoster.length}
                  aria-valuenow={compliantCount}
                  className="h-1.5 w-full overflow-hidden rounded-full bg-surface-hover"
                >
                  <div
                    className="h-full w-full origin-left bg-[#10B981] transition-transform duration-200 ease-out"
                    style={{ transform: `scaleX(${complianceRatio})` }}
                  />
                </div>

                {complianceExpanded && (
                  <ul className="divide-y divide-border/70 pt-1">
                    {extras.complianceRoster.map((member) => {
                      const roleMeta = ROLE_META[member.role];
                      return (
                        <li
                          key={member.user_id}
                          className="flex items-center justify-between gap-3 py-2.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-medium text-foreground">
                              {member.name}
                            </span>
                            <span
                              className={cn(
                                "rounded px-1.5 py-0.5 text-[11px] font-medium",
                                roleMeta.badgeClass
                              )}
                            >
                              {roleMeta.label}
                            </span>
                          </div>

                          {member.is_current && member.acknowledged_at ? (
                            <span className="shrink-0 whitespace-nowrap font-medium text-[var(--emerald-badge-text)]">
                              v{member.acknowledged_version} ·{" "}
                              {formatRelativeDate(member.acknowledged_at)}
                            </span>
                          ) : member.acknowledged_version ? (
                            <span className="shrink-0 whitespace-nowrap font-medium text-[var(--draft-text)]">
                              Outdated (v{member.acknowledged_version})
                            </span>
                          ) : (
                            <span className="shrink-0 whitespace-nowrap text-muted-foreground">
                              Unread
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </section>

          <SopQuizSection
            sopId={sop.id}
            questions={sop.quizQuestions}
            initialAttempts={extras.myQuizAttempts}
            quizSummary={extras.quizSummary}
            userRole={userRole}
            defaultName={userDisplayName}
            onPassed={handleQuizPassed}
          />
        </article>

        {/* Desktop Step Jump Rail */}
        {sop.steps.length > 1 && (
          <aside
            aria-label="Step navigation"
            className="no-print sticky top-24 hidden w-56 shrink-0 xl:block"
          >
            <div className="space-y-3">
              <p className="px-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                On this SOP
              </p>
              <nav aria-label="Steps" className="space-y-0.5">
                {sop.steps.map((step, index) => {
                  const stepNum = index + 1;
                  const isActive = activeStepNumber === stepNum;
                  const isDone = completedIds.includes(step.id);

                  return (
                    <a
                      key={step.id}
                      href={`#step-${stepNum}`}
                      onClick={() => setActiveStepNumber(stepNum)}
                      className={cn(
                        "relative flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isActive
                          ? "bg-surface-elevated text-foreground before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                          : "text-muted-foreground hover:bg-surface-elevated/70 hover:text-foreground"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded text-[11px] font-semibold tabular-nums",
                          isDone
                            ? "bg-[var(--emerald-badge-bg)] text-[var(--emerald-badge-text)]"
                            : isActive
                              ? "text-accent-indigo"
                              : "text-muted-foreground"
                        )}
                      >
                        {isDone ? (
                          <Check className="h-2.5 w-2.5" aria-hidden="true" />
                        ) : (
                          stepNum
                        )}
                      </span>
                      <span className="truncate">{step.title}</span>
                    </a>
                  );
                })}
              </nav>
            </div>
          </aside>
        )}
          </div>
        )}
      </div>

      {flagTarget && (
        <FlagStepDialog
          open={Boolean(flagTarget)}
          sopId={sop.id}
          stepId={flagTarget.stepId}
          stepTitle={flagTarget.stepTitle}
          stepNumber={flagTarget.stepNumber}
          onClose={() => setFlagTarget(null)}
          onSubmitted={() => router.refresh()}
        />
      )}

      {canEdit && isManagerOrCeo && (
        <VersionHistoryDialog
          open={historyOpen}
          sopId={sop.id}
          currentVersion={sop.current_version}
          versions={extras.versions}
          onClose={() => setHistoryOpen(false)}
          onRestored={() => router.refresh()}
        />
      )}

      <ImageLightbox
        imageUrl={lightboxData?.url ?? null}
        caption={lightboxData?.caption}
        onClose={() => setLightboxData(null)}
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete SOP immediately"
        description={`Permanently delete "${sop.title}" along with all ${totalSteps} ${totalSteps === 1 ? "step" : "steps"} and attached visuals?`}
        urgencyNote="Immediate and irreversible — team members will lose access right away."
        confirmLabel="Delete SOP"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setDeleteDialogOpen(false);
        }}
      />

      {startRunOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sop-start-run-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080A12]/75 p-4"
        >
          <form
            onSubmit={handleStartRun}
            className="w-full max-w-md space-y-4 rounded-xl bg-surface-elevated p-5 shadow-[0_16px_48px_var(--shadow-color-strong)] ring-1 ring-border"
          >
            <div className="space-y-1">
              <h3
                id="sop-start-run-title"
                className="text-base font-semibold text-foreground"
              >
                Start SOP Execution Run
              </h3>
              <p className="text-xs text-muted-foreground">
                Track step completion, execution notes, and sign-off for &ldquo;
                {sop.title}&rdquo;.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="sop-run-label-input"
                className="text-xs font-medium text-foreground"
              >
                Run Label (client, shift, or task)
              </label>
              <Input
                id="sop-run-label-input"
                required
                minLength={2}
                maxLength={140}
                value={runLabel}
                onChange={(e) => setRunLabel(e.target.value)}
                placeholder="e.g. Client Onboarding — Acme Co."
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isStartingRun}
                onClick={() => setStartRunOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={isStartingRun || runLabel.trim().length < 2}
              >
                {isStartingRun ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Starting...</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Begin Run</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
