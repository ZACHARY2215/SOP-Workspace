"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Flag,
  ImagePlus,
  Link2,
  Maximize2,
} from "lucide-react";
import { toast } from "sonner";
import { RichTextContent } from "@/components/sops/rich-text-content";
import { SopQuizSection } from "@/components/sops/sop-quiz-section";
import { Button } from "@/components/ui/button";
import {
  type ContextMenuEntry,
  useContextMenu,
} from "@/components/ui/context-menu";
import { MorphIcon } from "@/components/ui/interaction-kit";
import { StorageImage } from "@/components/ui/storage-image";
import { Tooltip } from "@/components/ui/tooltip";
import type { QuizSubmissionResult } from "@/app/(workspace)/sops/actions";
import type { LoadedSop, SopWorkspaceExtras } from "@/lib/sops/queries";
import type { UserRole } from "@/lib/types/database";
import { cn } from "@/lib/utils";

interface GuidedWorkflowViewProps {
  sop: LoadedSop;
  extras: SopWorkspaceExtras;
  userRole: UserRole;
  userDisplayName: string;
  completedIds: string[];
  onToggleStepComplete: (stepId: string) => void;
  onMarkStepComplete: (stepId: string) => void;
  onOpenLightbox: (url: string, caption: string) => void;
  onFlagStep: (step: {
    stepId: string;
    stepTitle: string;
    stepNumber: number;
  }) => void;
  onCopyStepLink: (stepNumber: number) => void;
  onQuizPassed?: (result: QuizSubmissionResult) => void;
}

export function GuidedWorkflowView({
  sop,
  extras,
  userRole,
  userDisplayName,
  completedIds,
  onToggleStepComplete,
  onMarkStepComplete,
  onOpenLightbox,
  onFlagStep,
  onCopyStepLink,
  onQuizPassed,
}: GuidedWorkflowViewProps) {
  const { openContextMenu } = useContextMenu();
  const hasQuiz = sop.quizQuestions.length > 0;
  const totalStages = sop.steps.length + (hasQuiz ? 1 : 0);
  const [stageIndex, setStageIndex] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pulseComplete, setPulseComplete] = useState(false);

  const isQuizStage = hasQuiz && stageIndex === sop.steps.length;
  const activeStep = !isQuizStage ? sop.steps[stageIndex] : null;
  const stepNum = stageIndex + 1;
  const isCompleted = activeStep ? completedIds.includes(activeStep.id) : false;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (event.key === "ArrowLeft") {
        setStageIndex((prev) => Math.max(0, prev - 1));
      } else if (event.key === "ArrowRight") {
        setStageIndex((prev) => Math.min(totalStages - 1, prev + 1));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [totalStages]);

  const handleCompleteAndNext = () => {
    if (activeStep && !isCompleted) {
      onMarkStepComplete(activeStep.id);
    }
    if (stageIndex < totalStages - 1) {
      setStageIndex((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="w-full max-w-3xl space-y-6">
      {/* Guided Stage Stepper Pill Bar */}
      <nav
        aria-label="Guided workflow steps"
        className="flex flex-wrap items-center gap-2"
      >
        {sop.steps.map((step, idx) => {
          const done = completedIds.includes(step.id);
          const current = stageIndex === idx;
          return (
            <button
              key={step.id}
              type="button"
              aria-current={current ? "step" : undefined}
              onClick={() => setStageIndex(idx)}
              className={cn(
                "inline-flex min-h-[36px] items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                current
                  ? "bg-surface-hover text-foreground ring-1 ring-inset ring-border-strong font-medium shadow-[0_1px_2px_var(--shadow-color-soft)]"
                  : done
                    ? "bg-[var(--emerald-badge-bg)] text-[var(--emerald-badge-text)] ring-1 ring-inset ring-[var(--emerald-badge-border)]"
                    : "bg-surface text-muted-foreground ring-1 ring-inset ring-border/70 hover:bg-surface-elevated hover:text-foreground"
              )}
            >
              <span className="font-mono text-[11px] font-semibold">
                {done || current ? (
                  <Check className="h-3 w-3 inline" aria-hidden="true" />
                ) : (
                  idx + 1
                )}
              </span>
              <span className="max-w-[240px] truncate">{step.title}</span>
            </button>
          );
        })}

        {hasQuiz && (
          <button
            type="button"
            aria-current={isQuizStage ? "step" : undefined}
            onClick={() => setStageIndex(sop.steps.length)}
            className={cn(
              "inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
              isQuizStage
                ? "bg-surface-hover text-foreground ring-1 ring-inset ring-border-strong font-medium shadow-[0_1px_2px_var(--shadow-color-soft)]"
                : "bg-surface text-muted-foreground ring-1 ring-inset ring-border/70 hover:bg-surface-elevated hover:text-foreground"
            )}
          >
            <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Quiz</span>
          </button>
        )}
      </nav>

      <p className="sr-only" aria-live="polite">
        {isQuizStage
          ? "Knowledge Check"
          : activeStep
            ? `Step ${stepNum} of ${sop.steps.length}: ${activeStep.title}`
            : ""}
      </p>

      {/* Active Stage Content */}
      {isQuizStage ? (
        <div className="space-y-4">
          <SopQuizSection
            sopId={sop.id}
            questions={sop.quizQuestions}
            initialAttempts={extras.myQuizAttempts}
            quizSummary={extras.quizSummary}
            userRole={userRole}
            defaultName={userDisplayName}
            onPassed={onQuizPassed}
          />
          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setStageIndex(Math.max(0, sop.steps.length - 1))}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Step {sop.steps.length}</span>
            </Button>
          </div>
        </div>
      ) : activeStep ? (
        <article
          onContextMenu={(event) => {
            if (event.shiftKey) return;
            const selected = window.getSelection()?.toString().trim() ?? "";
            const entries: ContextMenuEntry[] = [];
            if (selected) {
              entries.push(
                {
                  type: "item",
                  id: `guided-copy-sel-${activeStep.id}`,
                  label: "Copy selected text",
                  icon: <Copy className="h-3.5 w-3.5" aria-hidden="true" />,
                  onSelect: () => {
                    void navigator.clipboard
                      .writeText(selected)
                      .then(() => toast.success("Copied selection"))
                      .catch(() => toast.error("Unable to access clipboard."));
                  },
                },
                { type: "separator", id: `guided-sep-${activeStep.id}` }
              );
            }
            entries.push(
              {
                type: "item",
                id: `guided-toggle-${activeStep.id}`,
                label: isCompleted ? "Mark incomplete" : "Mark step complete",
                icon: <Check className="h-3.5 w-3.5" aria-hidden="true" />,
                checked: isCompleted,
                onSelect: () => onToggleStepComplete(activeStep.id),
              },
              {
                type: "item",
                id: `guided-link-${activeStep.id}`,
                label: `Copy link to Step ${stepNum}`,
                icon: <Link2 className="h-3.5 w-3.5" aria-hidden="true" />,
                onSelect: () => onCopyStepLink(stepNum),
              }
            );
            if (activeStep.signed_image_url) {
              const imgUrl = activeStep.signed_image_url;
              entries.push({
                type: "item",
                id: `guided-zoom-${activeStep.id}`,
                label: "Zoom screenshot",
                icon: <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />,
                onSelect: () =>
                  onOpenLightbox(
                    imgUrl,
                    `Step ${stepNum}: ${activeStep.title}`
                  ),
              });
            }
            entries.push({
              type: "item",
              id: `guided-flag-${activeStep.id}`,
              label: "Flag step for review",
              icon: <Flag className="h-3.5 w-3.5" aria-hidden="true" />,
              onSelect: () =>
                onFlagStep({
                  stepId: activeStep.id,
                  stepTitle: activeStep.title,
                  stepNumber: stepNum,
                }),
            });
            openContextMenu(
              event,
              entries,
              `Step ${stepNum}: ${activeStep.title}`
            );
          }}
          className="rounded-[12px] bg-surface p-5 sm:p-8 shadow-[0_1px_2px_var(--shadow-color-soft),0_8px_28px_var(--shadow-color-soft)] space-y-6"
        >
          {/* Step Header */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-md bg-[var(--indigo-badge-bg)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--indigo-badge-text)]">
                  Step {stepNum} of {sop.steps.length}
                </span>
                {isCompleted && (
                  <span className="animate-check-pop inline-flex items-center gap-1 rounded-md bg-[var(--emerald-badge-bg)] px-2 py-0.5 text-xs font-medium text-[var(--emerald-badge-text)]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Completed</span>
                  </span>
                )}
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {activeStep.title}
              </h2>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onCopyStepLink(stepNum);
                  setCopiedLink(true);
                  window.setTimeout(() => setCopiedLink(false), 1500);
                }}
                title={`Copy link to Step ${stepNum}`}
                aria-label={`Copy link to Step ${stepNum}`}
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <MorphIcon stateKey={copiedLink ? "copied" : "link"}>
                  {copiedLink ? (
                    <Check
                      className="h-4 w-4 text-[var(--emerald-badge-text)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Link2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </MorphIcon>
              </button>
              <button
                type="button"
                onClick={() =>
                  onFlagStep({
                    stepId: activeStep.id,
                    stepTitle: activeStep.title,
                    stepNumber: stepNum,
                  })
                }
                title={`Report outdated instruction on Step ${stepNum}`}
                aria-label={`Flag Step ${stepNum} as outdated`}
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-[var(--draft-bg)] hover:text-[var(--draft-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Flag step</span>
              </button>
            </div>
          </div>

          {/* 16:9 Studio Visual Stage */}
          {activeStep.signed_image_url ? (
            <button
              type="button"
              onClick={() =>
                onOpenLightbox(
                  activeStep.signed_image_url!,
                  `Step ${stepNum}: ${activeStep.title}`
                )
              }
              className="group relative block w-full overflow-hidden rounded-lg bg-[#12141B] ring-1 ring-border/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-zoom-in"
            >
              <StorageImage
                src={activeStep.signed_image_url}
                alt={`Step ${stepNum}: ${activeStep.title}`}
                width={1600}
                height={900}
                sizes="(max-width: 768px) 100vw, 896px"
                priority
                className="mx-auto aspect-video h-auto w-full object-contain"
              />

              {activeStep.callout_box && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute rounded-md border-2 border-accent-indigo bg-accent-indigo/15 shadow-[0_0_0_9999px_rgba(8,10,18,0.34)]"
                  style={{
                    left: `${activeStep.callout_box.x * 100}%`,
                    top: `${activeStep.callout_box.y * 100}%`,
                    width: `${activeStep.callout_box.w * 100}%`,
                    height: `${activeStep.callout_box.h * 100}%`,
                  }}
                >
                  {activeStep.callout_box.label && (
                    <span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-accent-indigo px-2 py-0.5 text-[11px] font-semibold text-primary-foreground shadow">
                      {activeStep.callout_box.label}
                    </span>
                  )}
                </div>
              )}

              <span className="fade-group pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-md bg-surface/90 px-2.5 py-1 text-xs font-medium text-foreground opacity-0 shadow-sm ring-1 ring-border transition-opacity group-hover:opacity-100">
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Zoom</span>
              </span>
            </button>
          ) : activeStep.image_hint ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-surface-elevated/50 px-6 py-8 text-center">
              <ImagePlus
                className="h-5 w-5 text-muted-foreground"
                aria-hidden="true"
              />
              <p className="text-xs font-medium text-muted-foreground">
                Visual reference guide: {activeStep.image_hint}
              </p>
            </div>
          ) : null}

          {/* Plain-Language Instructions */}
          {activeStep.description.trim() && (
            <div className="text-[15px] leading-relaxed text-foreground">
              <RichTextContent content={activeStep.description} />
            </div>
          )}

          {/* Bottom Guided Controls */}
          <div className="flex flex-col-reverse gap-3 border-t border-border/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <Tooltip
                content={stageIndex === 0 ? "Already on the first step" : "Go back one step"}
              >
                <span className="inline-flex w-full sm:w-auto">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={stageIndex === 0}
                    onClick={() => setStageIndex((prev) => Math.max(0, prev - 1))}
                    className="w-full sm:w-auto"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Previous</span>
                  </Button>
                </span>
              </Tooltip>

              <Button
                type="button"
                variant="ghost"
                className={cn("w-full sm:w-auto", pulseComplete && "animate-success-pulse")}
                onClick={() => {
                  onToggleStepComplete(activeStep.id);
                  if (!isCompleted) {
                    setPulseComplete(true);
                    window.setTimeout(() => setPulseComplete(false), 580);
                  }
                }}
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{isCompleted ? "Completed" : "Mark complete"}</span>
              </Button>
            </div>

            {stageIndex < sop.steps.length - 1 ? (
              <Button
                type="button"
                variant="default"
                onClick={handleCompleteAndNext}
                className="w-full sm:w-auto"
              >
                <span>Next: Step {stepNum + 1}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : hasQuiz ? (
              <Button
                type="button"
                variant="default"
                onClick={handleCompleteAndNext}
                className="w-full sm:w-auto"
              >
                <span>Continue to Knowledge Check</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                type="button"
                variant="default"
                onClick={() => onMarkStepComplete(activeStep.id)}
                className="w-full sm:w-auto"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isCompleted ? "All Steps Complete" : "Finish Procedure"}
                </span>
              </Button>
            )}
          </div>
        </article>
      ) : null}
    </div>
  );
}
