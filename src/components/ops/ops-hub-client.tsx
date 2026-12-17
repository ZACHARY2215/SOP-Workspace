"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileEdit,
  Flag,
  Loader2,
  MessageSquareWarning,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  approveDraftSopAction,
  requestDraftChangesAction,
} from "@/app/(workspace)/ops/actions";
import {
  resolveSopFlagAction,
  verifySopAction,
} from "@/app/(workspace)/sops/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRelativeDate, ROLE_META } from "@/lib/auth/permissions";
import type { OpsHubPayload } from "@/lib/ops/queries";
import { downloadCsv } from "@/lib/utils/csv";
import { cn } from "@/lib/utils";

interface OpsHubClientProps {
  initialData: OpsHubPayload;
}

export function OpsHubClient({ initialData }: OpsHubClientProps) {
  const router = useRouter();
  const [drafts, setDrafts] = useState(initialData.pendingDrafts);
  const [flags, setFlags] = useState(initialData.openFlags);
  const [overdueSops, setOverdueSops] = useState(initialData.overdueSops);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedbackTarget, setFeedbackTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [isSendingFeedback, startFeedbackTransition] = useTransition();

  const struggleCount = initialData.quizRows.filter(
    (q) => q.needsFollowUp
  ).length;

  const handleApproveDraft = async (sopId: string, title: string) => {
    setBusyId(`approve:${sopId}`);
    const result = await approveDraftSopAction(sopId);
    setBusyId(null);

    if (result.error) {
      toast.error(result.error);
      return;
    }

    setDrafts((prev) => prev.filter((d) => d.id !== sopId));
    toast.success(`Published "${title}" to the team`);
    router.refresh();
  };

  const handleSendFeedback = (event: React.FormEvent) => {
    event.preventDefault();
    if (!feedbackTarget) return;

    startFeedbackTransition(async () => {
      const result = await requestDraftChangesAction({
        sopId: feedbackTarget.id,
        feedback: feedbackText,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(`Sent revision note to author of "${feedbackTarget.title}"`);
      setFeedbackTarget(null);
      setFeedbackText("");
      router.refresh();
    });
  };

  const handleResolveFlag = async (flagId: string, sopId: string) => {
    setBusyId(`flag:${flagId}`);
    const result = await resolveSopFlagAction(flagId, sopId);
    setBusyId(null);

    if (result.error) {
      toast.error(result.error);
      return;
    }

    setFlags((prev) => prev.filter((f) => f.id !== flagId));
    toast.success("Flag marked resolved");
    router.refresh();
  };

  const handleVerifySop = async (sopId: string, title: string) => {
    setBusyId(`verify:${sopId}`);
    const result = await verifySopAction(sopId);
    setBusyId(null);

    if (result.error) {
      toast.error(result.error);
      return;
    }

    setOverdueSops((prev) => prev.filter((s) => s.id !== sopId));
    toast.success(`Verified "${title}" as up to date`);
    router.refresh();
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-5 py-8 pb-24 sm:px-8">
      <header className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Operations &amp; Training Hub
            </h1>
            <p className="text-sm text-muted-foreground">
              Review pending worker drafts, monitor comprehension struggles,
              resolve step flags, and keep SOPs verified.
            </p>
          </div>
          <Link
            href="/sops/new"
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New AI SOP</span>
          </Link>
        </div>
      </header>

      {/* KPI Summary Strip */}
      <section
        aria-label="Workspace operations summary"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-lg bg-surface p-4 ring-1 ring-border/70">
          <p className="text-xs font-medium text-muted-foreground">
            Pending Drafts
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {drafts.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Awaiting publish approval
          </p>
        </div>

        <div className="rounded-lg bg-surface p-4 ring-1 ring-border/70">
          <p className="text-xs font-medium text-muted-foreground">
            Needs Follow-Up
          </p>
          <p
            className={cn(
              "mt-1 font-mono text-2xl font-semibold tabular-nums",
              struggleCount > 0 ? "text-[var(--draft-text)]" : "text-foreground"
            )}
          >
            {struggleCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Quiz retakes / 3+ attempts
          </p>
        </div>

        <div className="rounded-lg bg-surface p-4 ring-1 ring-border/70">
          <p className="text-xs font-medium text-muted-foreground">
            Open Step Flags
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {flags.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Outdated steps reported
          </p>
        </div>

        <div className="rounded-lg bg-surface p-4 ring-1 ring-border/70">
          <p className="text-xs font-medium text-muted-foreground">
            Review Overdue
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {overdueSops.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Unverified or &gt;90 days old
          </p>
        </div>
      </section>

      {/* Section 1: Pending Draft Approvals */}
      <section aria-labelledby="ops-drafts-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="ops-drafts-heading"
            className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground"
          >
            <FileEdit
              className="h-4 w-4 text-accent-indigo"
              aria-hidden="true"
            />
            <span>Pending Draft Approvals ({drafts.length})</span>
          </h2>
        </div>

        {drafts.length === 0 ? (
          <div className="rounded-lg bg-surface p-6 text-center text-sm text-muted-foreground ring-1 ring-border/60">
            All caught up — no pending draft SOPs waiting for review.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {drafts.map((draft) => {
              const isApproving = busyId === `approve:${draft.id}`;
              return (
                <li
                  key={draft.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface p-4 ring-1 ring-border/70"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/sops/${draft.id}`}
                        className="font-medium text-foreground hover:text-accent-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                      >
                        {draft.title}
                      </Link>
                      <Badge variant="indigo">{draft.categoryName}</Badge>
                      <Badge variant="draft">
                        {ROLE_META[draft.authorRole].label} Draft
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      By {draft.authorName} · {draft.stepCount}{" "}
                      {draft.stepCount === 1 ? "step" : "steps"} · Updated{" "}
                      {formatRelativeDate(draft.updatedAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/sops/${draft.id}`}
                      className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md bg-surface-elevated px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Preview</span>
                    </Link>

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-8 px-2.5 text-xs"
                      onClick={() => {
                        setFeedbackTarget({ id: draft.id, title: draft.title });
                        setFeedbackText("");
                      }}
                    >
                      <MessageSquareWarning
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>Request Changes</span>
                    </Button>

                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      disabled={isApproving}
                      className="h-8 px-3 text-xs"
                      onClick={() => handleApproveDraft(draft.id, draft.title)}
                    >
                      {isApproving ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      )}
                      <span>Approve &amp; Publish</span>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Section 2: Team Quiz & Struggles Matrix */}
      <section aria-labelledby="ops-quiz-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="ops-quiz-heading"
            className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground"
          >
            <ClipboardCheck
              className="h-4 w-4 text-accent-indigo"
              aria-hidden="true"
            />
            <span>Team Quiz &amp; Comprehension Tracker</span>
          </h2>

          {initialData.quizRows.length > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                downloadCsv(
                  "ops-quiz-performance",
                  [
                    "Teammate",
                    "SOP Title",
                    "SOP Version",
                    "Attempts",
                    "Best Score",
                    "Total Questions",
                    "Status",
                    "Needs Follow-Up",
                    "Last Attempt",
                  ],
                  initialData.quizRows.map((row) => [
                    row.enteredName,
                    row.sopTitle,
                    `v${row.sopVersion}`,
                    row.attemptsCount,
                    row.bestScore,
                    row.totalQuestions,
                    row.passed ? "Passed" : "In Retry",
                    row.needsFollowUp ? "Yes" : "No",
                    row.lastAttemptAt,
                  ])
                );
                toast.success("Exported quiz tracker CSV");
              }}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </Button>
          )}
        </div>

        {initialData.quizRows.length === 0 ? (
          <div className="rounded-lg bg-surface p-6 text-center text-sm text-muted-foreground ring-1 ring-border/60">
            No teammate quiz submissions yet.
          </div>
        ) : (
          <>
            {/* Mobile stacked quiz cards (zero horizontal scroll) */}
            <div className="space-y-2.5 sm:hidden">
              {initialData.quizRows.map((row) => (
                <div
                  key={row.key}
                  className={cn(
                    "rounded-lg bg-surface p-3.5 ring-1 ring-border/70 space-y-2",
                    row.needsFollowUp && "bg-[var(--draft-bg)]/35"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {row.enteredName}
                      </p>
                      <Link
                        href={`/sops/${row.sopId}`}
                        className="mt-0.5 block truncate text-xs text-muted-foreground hover:text-accent-indigo"
                      >
                        {row.sopTitle} (v{row.sopVersion})
                      </Link>
                    </div>
                    {row.needsFollowUp ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--draft-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--draft-text)]">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        <span>Follow-up</span>
                      </span>
                    ) : row.passed ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--emerald-badge-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--emerald-badge-text)]">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>Passed</span>
                      </span>
                    ) : (
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        In retry
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                    <span className="font-mono tabular-nums">
                      Score: {row.bestScore}/{row.totalQuestions}
                    </span>
                    <span className="font-mono tabular-nums">
                      {row.attemptsCount} attempts
                    </span>
                    <span>{formatRelativeDate(row.lastAttemptAt)}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden sm:block rounded-lg bg-surface ring-1 ring-border/70">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border/70 text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                    <th className="px-4 py-3">Teammate</th>
                    <th className="px-4 py-3">SOP</th>
                    <th className="px-4 py-3">Attempts</th>
                    <th className="px-4 py-3">Best Score</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Last Try</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {initialData.quizRows.map((row) => (
                    <tr
                      key={row.key}
                      className={cn(
                        "transition-colors hover:bg-surface-elevated/60",
                        row.needsFollowUp && "bg-[var(--draft-bg)]/35"
                      )}
                    >
                      <td className="px-4 py-3 font-medium text-foreground whitespace-nowrap">
                        {row.enteredName}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/sops/${row.sopId}`}
                          className="font-medium text-foreground hover:text-accent-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                        >
                          {row.sopTitle}
                        </Link>
                        <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
                          v{row.sopVersion}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-foreground">
                        {row.attemptsCount}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-foreground">
                        {row.bestScore}/{row.totalQuestions}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.needsFollowUp ? (
                          <span className="inline-flex items-center gap-1 rounded bg-[var(--draft-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--draft-text)]">
                            <AlertTriangle
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            <span>Needs follow-up</span>
                          </span>
                        ) : row.passed ? (
                          <span className="inline-flex items-center gap-1 rounded bg-[var(--emerald-badge-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--emerald-badge-text)]">
                            <CheckCircle2
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                            <span>Passed 100%</span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">In retry</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {formatRelativeDate(row.lastAttemptAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Bottom Split: Open Flags + Overdue SOP Reviews */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="ops-flags-heading" className="space-y-3">
          <h2
            id="ops-flags-heading"
            className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground"
          >
            <Flag
              className="h-4 w-4 text-[var(--draft-text)]"
              aria-hidden="true"
            />
            <span>Open Step Flags ({flags.length})</span>
          </h2>

          {flags.length === 0 ? (
            <div className="rounded-lg bg-surface p-5 text-center text-sm text-muted-foreground ring-1 ring-border/60">
              No open step flags reported.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {flags.map((flag) => {
                const isResolving = busyId === `flag:${flag.id}`;
                return (
                  <li
                    key={flag.id}
                    className="space-y-2 rounded-lg bg-surface p-4 ring-1 ring-border/70"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <Link
                          href={`/sops/${flag.sopId}/edit`}
                          className="text-sm font-medium text-foreground hover:text-accent-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                        >
                          {flag.sopTitle}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          Step: {flag.stepTitleSnapshot} · By{" "}
                          {flag.reporterName} (
                          {formatRelativeDate(flag.createdAt)})
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isResolving}
                        className="h-7 px-2.5 text-xs"
                        onClick={() => handleResolveFlag(flag.id, flag.sopId)}
                      >
                        {isResolving ? (
                          <Loader2
                            className="h-3 w-3 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <CheckCircle2
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                        )}
                        <span>Resolve</span>
                      </Button>
                    </div>
                    <p className="rounded bg-background px-3 py-2 text-xs text-foreground">
                      {flag.note}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="ops-overdue-heading" className="space-y-3">
          <h2
            id="ops-overdue-heading"
            className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground"
          >
            <Clock className="h-4 w-4 text-accent-indigo" aria-hidden="true" />
            <span>Verification Queue ({overdueSops.length})</span>
          </h2>

          {overdueSops.length === 0 ? (
            <div className="rounded-lg bg-surface p-5 text-center text-sm text-muted-foreground ring-1 ring-border/60">
              All published SOPs were verified within the last 90 days.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {overdueSops.map((sop) => {
                const isVerifying = busyId === `verify:${sop.id}`;
                return (
                  <li
                    key={sop.id}
                    className="flex items-center justify-between gap-3 rounded-lg bg-surface p-3.5 ring-1 ring-border/70"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/sops/${sop.id}`}
                          className="truncate text-sm font-medium text-foreground hover:text-accent-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                        >
                          {sop.title}
                        </Link>
                        <Badge variant="default">{sop.categoryName}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {sop.neverVerified
                          ? "Never verified"
                          : `Last verified ${formatRelativeDate(sop.verifiedAt!)}`}
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isVerifying}
                      className="h-8 px-2.5 text-xs"
                      onClick={() => handleVerifySop(sop.id, sop.title)}
                    >
                      {isVerifying ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <ShieldCheck
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      )}
                      <span>Verify Today</span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Request Changes Modal */}
      {feedbackTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="request-changes-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080A12]/75 p-4"
        >
          <form
            onSubmit={handleSendFeedback}
            className="w-full max-w-md space-y-4 rounded-xl bg-surface-elevated p-5 shadow-[0_16px_48px_var(--shadow-color-strong)] ring-1 ring-border"
          >
            <div className="space-y-1">
              <h3
                id="request-changes-title"
                className="text-base font-semibold text-foreground"
              >
                Request Draft Changes
              </h3>
              <p className="text-xs text-muted-foreground">
                Send revision notes to the author of &ldquo;
                {feedbackTarget.title}&rdquo;.
              </p>
            </div>

            <textarea
              required
              minLength={4}
              maxLength={600}
              rows={4}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="e.g., Add a clearer screenshot on Step 3 showing the Save button..."
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />

            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSendingFeedback}
                onClick={() => setFeedbackTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={isSendingFeedback || feedbackText.trim().length < 4}
              >
                {isSendingFeedback ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Sending...</span>
                  </>
                ) : (
                  <span>Send Feedback</span>
                )}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
