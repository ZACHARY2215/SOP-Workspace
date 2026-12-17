"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteSopRunAction,
  startSopRunAction,
} from "@/app/(workspace)/runs/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import {
  EmptyStateGuide,
  MagneticButton,
  ProgressActionButton,
  SlidingPillTabs,
} from "@/components/ui/interaction-kit";
import { formatRelativeDate } from "@/lib/auth/permissions";
import type { RunsListPayload } from "@/lib/runs/queries";

interface RunsClientProps {
  initialData: RunsListPayload;
  viewerId: string;
  isManagerOrCeo: boolean;
}

type RunFilter = "all" | "mine" | "in_progress" | "completed";

export function RunsClient({
  initialData,
  viewerId,
  isManagerOrCeo,
}: RunsClientProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<RunFilter>("all");
  const [startOpen, setStartOpen] = useState(false);
  const [selectedSopId, setSelectedSopId] = useState(
    initialData.publishedSops[0]?.id ?? ""
  );
  const [runLabel, setRunLabel] = useState("");
  const [isStarting, startStartTransition] = useTransition();

  const [runToDelete, setRunToDelete] = useState<{
    id: string;
    label: string;
  } | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  const filteredRuns = useMemo(() => {
    return initialData.runs.filter((run) => {
      if (filter === "mine") return run.startedBy === viewerId;
      if (filter === "in_progress") return run.status === "in_progress";
      if (filter === "completed") return run.status === "completed";
      return true;
    });
  }, [initialData.runs, filter, viewerId]);

  const handleStartRun = (event: React.FormEvent) => {
    event.preventDefault();
    startStartTransition(async () => {
      const result = await startSopRunAction({
        sopId: selectedSopId,
        runLabel,
      });

      if (result.error || !result.runId) {
        toast.error(result.error ?? "Unable to start SOP run.");
        return;
      }

      toast.success(`Started run "${runLabel}"`);
      setStartOpen(false);
      setRunLabel("");
      router.push(`/runs/${result.runId}`);
    });
  };

  const handleDeleteRun = () => {
    if (!runToDelete) return;
    startDeleteTransition(async () => {
      const result = await deleteSopRunAction(runToDelete.id);
      if (result.error) {
        toast.error(result.error);
        setRunToDelete(null);
        return;
      }
      toast.success(`Removed run "${runToDelete.label}"`);
      setRunToDelete(null);
      router.refresh();
    });
  };

  return (
    <div className="animate-mask-reveal mx-auto w-full max-w-5xl space-y-6 px-5 py-8 pb-24 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            SOP Execution Runs
          </h1>
          <p className="max-w-[60ch] text-sm text-muted-foreground">
            Start a tracked run for recurring work (per client, shift, or
            deployment) with step notes and completion sign-off.
          </p>
        </div>

        <MagneticButton disabled={initialData.publishedSops.length === 0}>
          <ProgressActionButton
            type="button"
            variant="default"
            size="sm"
            disabled={initialData.publishedSops.length === 0}
            disabledReason="Publish at least one SOP first before starting a tracked run."
            onClick={() => setStartOpen(true)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Start New Run</span>
          </ProgressActionButton>
        </MagneticButton>
      </header>

      {/* Filter Pills */}
      <SlidingPillTabs
        ariaLabel="Filter runs"
        scrollable
        size="sm"
        value={filter}
        onChange={setFilter}
        items={[
          { id: "all", label: isManagerOrCeo ? "All Team Runs" : "All Runs" },
          ...(isManagerOrCeo
            ? [{ id: "mine" as const, label: "Started by Me" }]
            : []),
          { id: "in_progress", label: "In Progress" },
          { id: "completed", label: "Completed" },
        ]}
      />

      {/* Runs List */}
      {filteredRuns.length === 0 ? (
        <EmptyStateGuide
          icon={<ClipboardCheck className="h-5 w-5" aria-hidden="true" />}
          title="No matching SOP runs yet"
          description="Live Runs turn any published SOP into a trackable checklist with per-step notes and timestamped sign-off."
          tips={[
            "Launch a run for each client onboarding, weekly audit, or shift handoff.",
            initialData.publishedSops.length > 0
              ? "Click Start New Run below, or press Start Run inside any SOP."
              : "Publish an SOP from the Dashboard first to unlock tracked runs.",
          ]}
          action={
            initialData.publishedSops.length > 0 ? (
              <Button type="button" onClick={() => setStartOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Start New Run</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-3">
          {filteredRuns.map((run) => {
            const pct =
              run.totalSteps > 0
                ? Math.round((run.completedSteps / run.totalSteps) * 100)
                : 0;
            const isComplete = run.status === "completed";
            const canDelete =
              isManagerOrCeo ||
              (run.startedBy === viewerId && run.status === "in_progress");

            return (
              <li
                key={run.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-surface p-4 ring-1 ring-border/70 transition-colors hover:bg-surface-elevated/60"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/runs/${run.id}`}
                      className="text-base font-semibold text-foreground hover:text-accent-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                    >
                      {run.runLabel}
                    </Link>

                    {isComplete ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--emerald-badge-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--emerald-badge-text)]">
                        <CheckCircle2
                          className="h-3 w-3"
                          aria-hidden="true"
                        />
                        <span>Signed off</span>
                      </span>
                    ) : (
                      <Badge variant="indigo">
                        <Clock className="mr-1 h-3 w-3" aria-hidden="true" />
                        In Progress ({pct}%)
                      </Badge>
                    )}

                    <span className="font-mono text-[11px] text-muted-foreground">
                      v{run.sopVersion}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    SOP: {run.sopTitleSnapshot} · Started by {run.starterName}{" "}
                    {formatRelativeDate(run.startedAt)}
                    {isComplete && run.signoffName
                      ? ` · Signed by ${run.signoffName}`
                      : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {run.completedSteps}/{run.totalSteps}
                  </span>

                  <Link
                    href={`/runs/${run.id}`}
                    className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md bg-surface-elevated px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>{isComplete ? "View Log" : "Continue"}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>

                  {canDelete && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete run ${run.runLabel}`}
                      className="h-8 px-2 text-muted-foreground hover:text-[var(--destructive-text)]"
                      onClick={() =>
                        setRunToDelete({ id: run.id, label: run.runLabel })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Start Run Modal */}
      {startOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="start-run-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080A12]/75 p-4"
        >
          <form
            onSubmit={handleStartRun}
            className="w-full max-w-md space-y-4 rounded-xl bg-surface-elevated p-5 shadow-[0_16px_48px_var(--shadow-color-strong)] ring-1 ring-border"
          >
            <div className="space-y-1">
              <h3
                id="start-run-title"
                className="text-base font-semibold text-foreground"
              >
                Start a Tracked SOP Run
              </h3>
              <p className="text-xs text-muted-foreground">
                Pick a published procedure and label this execution instance.
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="run-sop-select"
                  className="text-xs font-medium text-foreground"
                >
                  Published SOP
                </label>
                <select
                  id="run-sop-select"
                  value={selectedSopId}
                  onChange={(e) => setSelectedSopId(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {initialData.publishedSops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.categoryName} · {s.stepCount} steps)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="run-label-input"
                  className="text-xs font-medium text-foreground"
                >
                  Run Label (Client, Shift, or Task)
                </label>
                <Input
                  id="run-label-input"
                  required
                  minLength={2}
                  maxLength={140}
                  value={runLabel}
                  onChange={(e) => setRunLabel(e.target.value)}
                  placeholder="e.g. Acme Corp Onboarding — Dec 17"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isStarting}
                onClick={() => setStartOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={isStarting || runLabel.trim().length < 2}
              >
                {isStarting ? (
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

      <ConfirmDialog
        open={Boolean(runToDelete)}
        title="Delete SOP run"
        description={`Permanently delete run log "${runToDelete?.label ?? ""}"?`}
        confirmLabel="Delete Run"
        isLoading={isDeleting}
        onConfirm={handleDeleteRun}
        onCancel={() => {
          if (!isDeleting) setRunToDelete(null);
        }}
      />
    </div>
  );
}
