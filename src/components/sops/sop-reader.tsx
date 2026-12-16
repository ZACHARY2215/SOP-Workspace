"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Link2,
  Loader2,
  Maximize2,
  Pencil,
  Printer,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { deleteSopAction } from "@/app/(workspace)/actions";
import { duplicateSopAction } from "@/app/(workspace)/sops/actions";
import { ImageLightbox } from "@/components/sops/image-lightbox";
import { RichTextContent } from "@/components/sops/rich-text-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { formatRelativeDate } from "@/lib/auth/permissions";
import type { LoadedSop } from "@/lib/sops/queries";
import { estimateSopReadMinutes } from "@/lib/sops/rich-text";
import { cn } from "@/lib/utils";

interface SopReaderProps {
  sop: LoadedSop;
  canEdit: boolean;
  canDelete: boolean;
}

export function SopReader({ sop, canEdit, canDelete }: SopReaderProps) {
  const router = useRouter();
  const storageKey = `sop_progress_${sop.id}`;

  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [loadedImages, setLoadedImages] = useState<Record<string, boolean>>({});
  const [activeStepNumber, setActiveStepNumber] = useState<number>(1);
  const [lightboxData, setLightboxData] = useState<{
    url: string;
    caption: string;
  } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, startDeleteTransition] = useTransition();
  const [isDuplicating, startDuplicateTransition] = useTransition();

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

  const handleCopyStepLink = async (stepNumber: number) => {
    try {
      const url = `${window.location.origin}/sops/${sop.id}#step-${stepNumber}`;
      await navigator.clipboard.writeText(url);
      toast.success(`Copied link to Step ${stepNumber}`);
    } catch {
      toast.error("Unable to copy link from your browser.");
    }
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

  const totalSteps = sop.steps.length;
  const completedCount = completedIds.length;
  const allComplete = totalSteps > 0 && completedCount === totalSteps;
  const progressRatio = totalSteps > 0 ? completedCount / totalSteps : 0;

  return (
    <div className="flex min-h-full flex-col">
      {/* Sticky Top Action Bar (compositor-safe solid background) */}
      <div className="no-print sticky top-14 z-20 border-b border-border bg-background px-5 py-3.5 sm:px-8 md:top-0">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-md px-1.5 py-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Dashboard</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Tooltip content="Print or save as PDF" side="bottom">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
                className="h-9 px-3 text-sm"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Print</span>
              </Button>
            </Tooltip>

            {canEdit && (
              <>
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
                        <span className="hidden sm:inline">Duplicate</span>
                      </>
                    )}
                  </Button>
                </Tooltip>

                <Link
                  href={`/sops/${sop.id}/edit`}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-surface-elevated px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </Link>
              </>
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
      </div>

      {/* Main Walkthrough + Sticky Desktop Step Jump Rail */}
      <div className="mx-auto flex w-full max-w-5xl items-start gap-10 px-5 py-9 pb-24 sm:px-8">
        <article className="min-w-0 flex-1 max-w-3xl space-y-8">
          <header className="space-y-4 pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="indigo">{sop.category_name}</Badge>
              {sop.status === "draft" && <Badge variant="draft">Draft</Badge>}
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {sop.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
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

          {/* Ordered Step Cards */}
          <ol className="space-y-5">
            {sop.steps.map((step, index) => {
              const stepNum = index + 1;
              const isChecked = completedIds.includes(step.id);
              const imageLoaded = Boolean(loadedImages[step.id]);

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
                            className="h-3.5 w-3.5 stroke-[2.5]"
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

                    <Tooltip content={`Copy link to Step ${stepNum}`} side="top">
                      <button
                        type="button"
                        onClick={() => handleCopyStepLink(stepNum)}
                        aria-label={`Copy link to Step ${stepNum}`}
                        className="no-print shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                      >
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </Tooltip>
                  </div>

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
                      className="group relative block w-full overflow-hidden rounded-lg bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-zoom-in"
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
                          "mx-auto max-h-[440px] w-full object-contain transition-opacity duration-200",
                          imageLoaded ? "opacity-100" : "h-0 opacity-0"
                        )}
                      />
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
    </div>
  );
}
