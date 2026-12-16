"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Maximize2,
  Pencil,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { deleteSopAction } from "@/app/(workspace)/actions";
import { ImageLightbox } from "@/components/sops/image-lightbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatRelativeDate } from "@/lib/auth/permissions";
import type { LoadedSop } from "@/lib/sops/queries";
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
  const [lightboxData, setLightboxData] = useState<{
    url: string;
    caption: string;
  } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, startDeleteTransition] = useTransition();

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

  return (
    <div className="flex min-h-full flex-col">
      {/* Sticky Top Action Bar */}
      <div className="sticky top-14 z-20 border-b border-[#2A2A2A] bg-[#0F0F0F]/92 px-5 py-3.5 backdrop-blur-md sm:px-8 md:top-0">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg px-1 py-1 text-sm text-[#A1A1AA] transition-colors hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Dashboard</span>
          </Link>

          {(canEdit || canDelete) && (
            <div className="flex items-center gap-2">
              {canEdit && (
                <Link
                  href={`/sops/${sop.id}/edit`}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#2A2A2A] bg-[#1E1E1E] px-3.5 text-sm font-medium text-[#F5F5F5] transition-colors hover:bg-[#242424] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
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
          )}
        </div>
      </div>

      {/* Walkthrough Article */}
      <article className="mx-auto w-full max-w-3xl px-5 py-9 pb-20 sm:px-8 space-y-8">
        <header className="space-y-4 border-b border-[#2A2A2A] pb-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="indigo">{sop.category_name}</Badge>
            {sop.status === "draft" && <Badge variant="draft">Draft</Badge>}
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-[#F5F5F5] sm:text-3xl">
            {sop.title}
          </h1>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A1A1AA]">
            <span>By {sop.author_name}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {totalSteps} {totalSteps === 1 ? "step" : "steps"}
            </span>
            <span aria-hidden="true">·</span>
            <span>Updated {formatRelativeDate(sop.updated_at)}</span>
          </div>

          {totalSteps > 0 && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="tabular-nums text-[#A1A1AA]">
                  {completedCount} of {totalSteps}{" "}
                  {totalSteps === 1 ? "step" : "steps"} completed
                </span>
                {completedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => persistProgress([])}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-[#A1A1AA] transition-colors hover:bg-[#1E1E1E] hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              <progress
                className="sop-progress"
                value={completedCount}
                max={totalSteps}
                aria-label="Walkthrough step progress"
                style={
                  {
                    "--sop-progress-fill": allComplete ? "#10B981" : "#6366F1",
                  } as React.CSSProperties
                }
              />
            </div>
          )}
        </header>

        {/* Ordered Step Cards */}
        <ol className="space-y-5">
          {sop.steps.map((step, index) => {
            const isChecked = completedIds.includes(step.id);

            return (
              <li
                key={step.id}
                className={cn(
                  "rounded-2xl border bg-[#171717] p-5 sm:p-6 space-y-4 transition-[border-color,opacity] duration-150",
                  isChecked ? "border-[#2A2A2A] opacity-80" : "border-[#2A2A2A]"
                )}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    aria-pressed={isChecked}
                    aria-label={
                      isChecked
                        ? `Mark step ${index + 1} incomplete`
                        : `Mark step ${index + 1} complete`
                    }
                    onClick={() => toggleStep(step.id)}
                    className={cn(
                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] cursor-pointer",
                      isChecked
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-[#2A2A2A] bg-[#1E1E1E] text-[#A1A1AA] hover:border-[#6366F1]/60 hover:text-[#F5F5F5]"
                    )}
                  >
                    {isChecked ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                    ) : (
                      index + 1
                    )}
                  </button>

                  <h2
                    className={cn(
                      "text-base font-medium leading-snug sm:text-lg",
                      isChecked
                        ? "text-[#A1A1AA] line-through decoration-[#A1A1AA]/50"
                        : "text-[#F5F5F5]"
                    )}
                  >
                    {step.title}
                  </h2>
                </div>

                {step.signed_image_url && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxData({
                        url: step.signed_image_url!,
                        caption: `Step ${index + 1}: ${step.title}`,
                      })
                    }
                    aria-label={`Zoom image for step ${index + 1}: ${step.title}`}
                    className="group relative block w-full overflow-hidden rounded-xl border border-[#2A2A2A] bg-[#0F0F0F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] cursor-zoom-in"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={step.signed_image_url}
                      alt={step.title}
                      className="mx-auto max-h-[440px] w-full object-contain"
                    />
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/35 group-focus-visible:bg-black/35">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2A2A] bg-[#171717]/95 px-3 py-1.5 text-xs font-medium text-[#F5F5F5] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Click to zoom</span>
                      </span>
                    </span>
                  </button>
                )}

                {step.description && (
                  <p className="max-w-[70ch] whitespace-pre-wrap text-sm leading-relaxed text-[#D4D4D8]">
                    {step.description}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </article>

      <ImageLightbox
        imageUrl={lightboxData?.url ?? null}
        caption={lightboxData?.caption}
        onClose={() => setLightboxData(null)}
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete SOP"
        description={`Are you sure you want to permanently delete "${sop.title}"? This action cannot be undone.`}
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
