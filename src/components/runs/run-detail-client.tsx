"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import {
  completeSopRunAction,
  updateRunStepAction,
} from "@/app/(workspace)/runs/actions";
import { RichTextContent } from "@/components/sops/rich-text-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StorageImage } from "@/components/ui/storage-image";
import { formatRelativeDate } from "@/lib/auth/permissions";
import type { LoadedSopRunDetail } from "@/lib/runs/queries";
import { cn } from "@/lib/utils";

interface RunDetailClientProps {
  initialRun: LoadedSopRunDetail;
  defaultSignoffName: string;
}

export function RunDetailClient({
  initialRun,
  defaultSignoffName,
}: RunDetailClientProps) {
  const router = useRouter();
  const [steps, setSteps] = useState(initialRun.steps);
  const [status, setStatus] = useState(initialRun.status);
  const [signoffDisplay, setSignoffDisplay] = useState(initialRun.signoffName);
  const [completedAtDisplay, setCompletedAtDisplay] = useState(
    initialRun.completedAt
  );
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialRun.steps.map((s) => [s.id, s.note ?? ""]))
  );
  const [busyStepId, setBusyStepId] = useState<string | null>(null);
  const [signoffInput, setSignoffInput] = useState(defaultSignoffName);
  const [isCompleting, startCompleteTransition] = useTransition();

  const isLocked = status === "completed";
  const doneCount = steps.filter((s) => s.isCompleted).length;
  const totalCount = steps.length;
  const progressRatio = totalCount > 0 ? doneCount / totalCount : 0;
  const allStepsChecked = doneCount === totalCount;

  const handleToggleStep = async (stepId: string, nextChecked: boolean) => {
    if (isLocked) return;
    setSteps((prev) =>
      prev.map((s) =>
        s.id === stepId
          ? {
              ...s,
              isCompleted: nextChecked,
              completedAt: nextChecked ? new Date().toISOString() : null,
            }
          : s
      )
    );
    setBusyStepId(stepId);
    const result = await updateRunStepAction({
      runId: initialRun.id,
      runStepId: stepId,
      isCompleted: nextChecked,
    });
    setBusyStepId(null);

    if (result.error) {
      setSteps((prev) =>
        prev.map((s) =>
          s.id === stepId ? { ...s, isCompleted: !nextChecked } : s
        )
      );
      toast.error(result.error);
    }
  };

  const handleSaveNote = async (stepId: string) => {
    if (isLocked) return;
    setBusyStepId(`note:${stepId}`);
    const result = await updateRunStepAction({
      runId: initialRun.id,
      runStepId: stepId,
      note: notesDraft[stepId] ?? "",
    });
    setBusyStepId(null);

    if (result.error) {
      toast.error(result.error);
      return;
    }

    setSteps((prev) =>
      prev.map((s) =>
        s.id === stepId ? { ...s, note: notesDraft[stepId] ?? null } : s
      )
    );
    toast.success("Step note saved");
  };

  const handleSignOff = (event: React.FormEvent) => {
    event.preventDefault();
    startCompleteTransition(async () => {
      const result = await completeSopRunAction({
        runId: initialRun.id,
        signoffName: signoffInput,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      setStatus("completed");
      setSignoffDisplay(signoffInput);
      setCompletedAtDisplay(result.completedAt ?? new Date().toISOString());
      toast.success("SOP Run completed and signed off!");
      router.refresh();
    });
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-5 py-8 pb-24 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/runs"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>All SOP Runs</span>
        </Link>

        {initialRun.sopId && (
          <Link
            href={`/sops/${initialRun.sopId}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-indigo hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
          >
            <span>Open Reference SOP</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>

      <header className="space-y-4 rounded-xl bg-surface p-5 ring-1 ring-border/70">
        <div className="flex flex-wrap items-center gap-2">
          {isLocked ? (
            <span className="inline-flex items-center gap-1 rounded bg-[var(--emerald-badge-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--emerald-badge-text)]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Completed &amp; Signed Off</span>
            </span>
          ) : (
            <Badge variant="indigo">In Progress</Badge>
          )}
          <span className="font-mono text-xs text-muted-foreground">
            SOP v{initialRun.sopVersion}
          </span>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {initialRun.runLabel}
          </h1>
          <p className="text-sm text-muted-foreground">
            Procedure: {initialRun.sopTitleSnapshot} · Started by{" "}
            {initialRun.starterName} {formatRelativeDate(initialRun.startedAt)}
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-medium tabular-nums text-foreground">
              {doneCount} / {totalCount} steps complete
            </span>
            {isLocked && signoffDisplay && completedAtDisplay && (
              <span className="inline-flex items-center gap-1 text-[var(--emerald-badge-text)]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Signed by {signoffDisplay}{" "}
                {formatRelativeDate(completedAtDisplay)}
              </span>
            )}
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-hover">
            <div
              className={cn(
                "h-full w-full origin-left transition-transform duration-200",
                isLocked || allStepsChecked ? "bg-[#10B981]" : "bg-accent-indigo"
              )}
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
        </div>
      </header>

      <ol className="space-y-4">
        {steps.map((step, idx) => {
          const isToggling = busyStepId === step.id;
          const isSavingNote = busyStepId === `note:${step.id}`;
          const noteChanged =
            (notesDraft[step.id] ?? "").trim() !== (step.note ?? "").trim();

          return (
            <li
              key={step.id}
              className={cn(
                "space-y-4 rounded-xl bg-surface p-5 ring-1 ring-border/70 transition-opacity",
                step.isCompleted && !isLocked && "opacity-80"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  disabled={isLocked || isToggling}
                  onClick={() => handleToggleStep(step.id, !step.isCompleted)}
                  className={cn(
                    "flex items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md",
                    !isLocked && "cursor-pointer"
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors",
                      step.isCompleted
                        ? "border-transparent bg-[var(--emerald-badge-bg)] text-[var(--emerald-badge-text)]"
                        : "border-border bg-background text-muted-foreground"
                    )}
                  >
                    {isToggling ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : step.isCompleted ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <span className="font-mono text-xs tabular-nums">
                        {idx + 1}
                      </span>
                    )}
                  </span>

                  <div className="space-y-0.5">
                    <p className="text-base font-semibold text-foreground">
                      {step.stepTitleSnapshot}
                    </p>
                    {step.completedAt && (
                      <p className="text-xs text-[var(--emerald-badge-text)]">
                        Completed {formatRelativeDate(step.completedAt)}
                      </p>
                    )}
                  </div>
                </button>
              </div>

              {step.signedImageUrl && (
                <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#12141B] ring-1 ring-border/70">
                  <StorageImage
                    src={step.signedImageUrl}
                    alt={step.stepTitleSnapshot}
                    width={1600}
                    height={900}
                    sizes="(max-width: 768px) 100vw, 768px"
                    priority={idx === 0}
                    className="h-full w-full object-contain"
                  />
                  {step.calloutBox && (
                    <div
                      aria-hidden="true"
                      style={{
                        left: `${step.calloutBox.x * 100}%`,
                        top: `${step.calloutBox.y * 100}%`,
                        width: `${step.calloutBox.w * 100}%`,
                        height: `${step.calloutBox.h * 100}%`,
                      }}
                      className="pointer-events-none absolute rounded-md border-2 border-accent-indigo bg-accent-indigo/15"
                    />
                  )}
                </div>
              )}

              {step.descriptionHtml && (
                <div className="text-sm text-foreground">
                  <RichTextContent content={step.descriptionHtml} />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Input
                  value={notesDraft[step.id] ?? ""}
                  disabled={isLocked}
                  maxLength={500}
                  onChange={(e) =>
                    setNotesDraft((prev) => ({
                      ...prev,
                      [step.id]: e.target.value,
                    }))
                  }
                  placeholder={
                    isLocked
                      ? "No step note recorded."
                      : "Optional execution note (ticket #, observation, variance)..."
                  }
                  className="h-8 flex-1 text-xs"
                />
                {!isLocked && noteChanged && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isSavingNote}
                    className="h-8 px-2.5 text-xs"
                    onClick={() => handleSaveNote(step.id)}
                  >
                    {isSavingNote ? (
                      <Loader2
                        className="h-3 w-3 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Save className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>Save note</span>
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {!isLocked && (
        <form
          onSubmit={handleSignOff}
          className="space-y-4 rounded-xl bg-surface p-5 ring-1 ring-border/70"
        >
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-foreground">
              Final Run Sign-Off
            </h2>
            <p className="text-xs text-muted-foreground">
              Check off every step above, enter your name, and lock this
              permanent execution record.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Input
              required
              minLength={2}
              maxLength={120}
              value={signoffInput}
              onChange={(e) => setSignoffInput(e.target.value)}
              placeholder="Your full name"
              className="h-9 max-w-xs"
            />
            <Button
              type="submit"
              variant="default"
              disabled={
                isCompleting ||
                !allStepsChecked ||
                signoffInput.trim().length < 2
              }
            >
              {isCompleting ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Signing off...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Complete &amp; Sign Off Run</span>
                </>
              )}
            </Button>
          </div>
          {!allStepsChecked && (
            <p className="text-xs text-muted-foreground">
              {totalCount - doneCount} step
              {totalCount - doneCount === 1 ? "" : "s"} left to check off
              before signing off.
            </p>
          )}
        </form>
      )}
    </div>
  );
}
