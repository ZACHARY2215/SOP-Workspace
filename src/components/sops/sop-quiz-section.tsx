"use client";

import { useState, useTransition } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RotateCcw,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  submitQuizAttemptAction,
  type QuizSubmissionResult,
} from "@/app/(workspace)/sops/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRelativeDate } from "@/lib/auth/permissions";
import { useErrorShake } from "@/lib/hooks/use-shake";
import type {
  LoadedSopQuizQuestion,
  QuizAttemptSummaryRow,
} from "@/lib/sops/queries";
import type { SopQuizAttempt, UserRole } from "@/lib/types/database";
import { cn } from "@/lib/utils";

interface SopQuizSectionProps {
  sopId: string;
  questions: LoadedSopQuizQuestion[];
  initialAttempts: SopQuizAttempt[];
  quizSummary: QuizAttemptSummaryRow[];
  userRole: UserRole;
  defaultName: string;
  onPassed?: (result: QuizSubmissionResult) => void;
}

export function SopQuizSection({
  sopId,
  questions,
  initialAttempts,
  quizSummary,
  userRole,
  defaultName,
  onPassed,
}: SopQuizSectionProps) {
  const [enteredName, setEnteredName] = useState(defaultName);
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, number>
  >({});
  const [attempts, setAttempts] = useState<SopQuizAttempt[]>(initialAttempts);
  const [latestResult, setLatestResult] = useState<QuizSubmissionResult | null>(
    null
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, startSubmit] = useTransition();
  const { isShaking, triggerShake } = useErrorShake();

  if (questions.length === 0) return null;

  const hasPassedBefore = attempts.some((a) => a.passed);
  const showManagerSummary =
    (userRole === "ceo" || userRole === "manager") && quizSummary.length > 0;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (enteredName.trim().length < 2) {
      setFormError("Enter your full name before submitting the check.");
      triggerShake();
      return;
    }

    const answerArray = questions.map((q) => selectedAnswers[q.id]);
    if (answerArray.some((a) => typeof a !== "number")) {
      setFormError("Answer all questions before submitting.");
      triggerShake();
      return;
    }

    startSubmit(async () => {
      const result = await submitQuizAttemptAction({
        sopId,
        enteredName: enteredName.trim(),
        answers: answerArray as number[],
      });

      if (result.error) {
        setFormError(result.error);
        triggerShake();
        toast.error(result.error);
        return;
      }

      setLatestResult(result);

      if (typeof result.score === "number" && result.totalQuestions) {
        const syntheticAttempt: SopQuizAttempt = {
          id: crypto.randomUUID(),
          sop_id: sopId,
          sop_version: 1,
          user_id: "",
          entered_name: enteredName.trim(),
          score: result.score,
          total_questions: result.totalQuestions,
          passed: Boolean(result.passed),
          attempt_number: result.attemptNumber ?? attempts.length + 1,
          answers: answerArray as number[],
          created_at: new Date().toISOString(),
        };
        setAttempts((prev) => [syntheticAttempt, ...prev]);
      }

      if (result.passed) {
        toast.success("100% Passed — SOP comprehension confirmed!");
        onPassed?.(result);
      } else {
        triggerShake();
        toast.error(
          `Scored ${result.score}/${result.totalQuestions}. Review missed items and retake (100% required).`
        );
      }
    });
  };

  const handleRetake = () => {
    setLatestResult(null);
    setSelectedAnswers({});
    setFormError(null);
  };

  const resultMap = new Map(
    (latestResult?.questionResults ?? []).map((r) => [r.questionId, r])
  );

  return (
    <section
      id="sop-knowledge-check"
      aria-label="Knowledge Check Test"
      className="no-print space-y-5"
    >
      <div
        className={cn(
          "rounded-[12px] bg-surface p-5 sm:p-7 shadow-[0_1px_2px_var(--shadow-color-soft),0_6px_20px_var(--shadow-color-soft)] ring-1 ring-border/70 space-y-5",
          isShaking && "animate-field-shake"
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                hasPassedBefore || latestResult?.passed
                  ? "bg-[var(--emerald-badge-bg)] text-[var(--emerald-badge-text)]"
                  : "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)]"
              )}
            >
              {hasPassedBefore || latestResult?.passed ? (
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-foreground">
                Knowledge Check ({questions.length}{" "}
                {questions.length === 1 ? "question" : "questions"})
              </h2>
              <p className="text-xs text-muted-foreground">
                Enter your name and score 100% to confirm you understood every
                step. Retakes are logged automatically.
              </p>
            </div>
          </div>

          {attempts.length > 0 && (
            <span
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium tabular-nums",
                hasPassedBefore
                  ? "bg-[var(--emerald-badge-bg)] text-[var(--emerald-badge-text)]"
                  : "bg-[var(--draft-bg)] text-[var(--draft-text)]"
              )}
            >
              {hasPassedBefore
                ? `Passed (${attempts.length} ${attempts.length === 1 ? "attempt" : "attempts"})`
                : `${attempts.length} ${attempts.length === 1 ? "attempt" : "attempts"}`}
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {/* Required Name Input */}
          <div className="space-y-1.5 max-w-sm">
            <label
              htmlFor="quiz-entered-name"
              className="block text-xs font-medium text-foreground"
            >
              Your full name <span className="text-[var(--destructive-text)]">*</span>
            </label>
            <Input
              id="quiz-entered-name"
              type="text"
              value={enteredName}
              disabled={isSubmitting}
              onChange={(e) => {
                setEnteredName(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Enter your full name"
              aria-invalid={formError && enteredName.trim().length < 2 ? "true" : "false"}
            />
          </div>

          {/* Questions */}
          <ol className="space-y-4">
            {questions.map((q, qIdx) => {
              const qResult = resultMap.get(q.id);
              const chosenIndex = selectedAnswers[q.id];

              return (
                <li
                  key={q.id}
                  className={cn(
                    "rounded-lg p-4 ring-1 space-y-3 transition-colors",
                    qResult
                      ? qResult.correct
                        ? "bg-[var(--emerald-badge-bg)]/35 ring-[var(--emerald-badge-text)]/40"
                        : "bg-[var(--destructive-bg)]/45 ring-[var(--destructive-border)]"
                      : "bg-surface-elevated/60 ring-border/70"
                  )}
                >
                  <p className="text-sm font-medium text-foreground">
                    <span className="mr-2 font-mono text-xs text-muted-foreground">
                      {qIdx + 1}.
                    </span>
                    {q.question}
                  </p>

                  <div className="space-y-1.5 pl-1">
                    {q.options.map((option, optIdx) => {
                      const selected = chosenIndex === optIdx;
                      return (
                        <label
                          key={optIdx}
                          className={cn(
                            "flex items-center gap-2.5 rounded-md px-3 py-2 text-xs transition-colors cursor-pointer",
                            selected
                              ? "bg-surface text-foreground ring-1 ring-accent-indigo"
                              : "bg-surface/60 text-muted-foreground hover:bg-surface hover:text-foreground"
                          )}
                        >
                          <input
                            type="radio"
                            name={`quiz-q-${q.id}`}
                            value={optIdx}
                            checked={selected}
                            disabled={isSubmitting || Boolean(latestResult?.passed)}
                            onChange={() => {
                              setSelectedAnswers((prev) => ({
                                ...prev,
                                [q.id]: optIdx,
                              }));
                              if (formError) setFormError(null);
                            }}
                            className="accent-[var(--accent-indigo)]"
                          />
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </div>

                  {qResult && !qResult.correct && (
                    <p className="flex items-start gap-1.5 text-xs text-[var(--destructive-text)]">
                      <AlertCircle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {qResult.explanation ||
                          "Review this step above and select the best answer."}
                      </span>
                    </p>
                  )}
                </li>
              );
            })}
          </ol>

          {formError && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--destructive-text)]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </p>
          )}

          {latestResult && (
            <div
              role="status"
              className={cn(
                "flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 text-xs",
                latestResult.passed
                  ? "bg-[var(--emerald-badge-bg)] text-[var(--emerald-badge-text)]"
                  : "bg-[var(--destructive-bg)] text-[var(--destructive-text)]"
              )}
            >
              <span className="font-medium">
                {latestResult.passed
                  ? `Score: ${latestResult.score}/${latestResult.totalQuestions} — Passed cleanly on attempt #${latestResult.attemptNumber}.`
                  : `Score: ${latestResult.score}/${latestResult.totalQuestions} (Attempt #${latestResult.attemptNumber}) — 100% is required to complete this SOP.`}
              </span>
              {!latestResult.passed && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleRetake}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Try again</span>
                </Button>
              )}
            </div>
          )}

          {!latestResult?.passed && (
            <div className="flex items-center justify-end">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Checking answers...</span>
                  </>
                ) : (
                  <span>
                    {hasPassedBefore ? "Retake Knowledge Check" : "Submit Answers"}
                  </span>
                )}
              </Button>
            </div>
          )}
        </form>
      </div>

      {/* Manager / CEO Quiz Attempts & Retake Tracker */}
      {showManagerSummary && (
        <div className="rounded-[12px] bg-surface p-5 shadow-[0_1px_2px_var(--shadow-color-soft),0_4px_14px_var(--shadow-color-soft)] ring-1 ring-border/70 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users
                className="h-4 w-4 text-accent-indigo"
                aria-hidden="true"
              />
              <h3 className="text-sm font-semibold text-foreground">
                Knowledge Check Results &amp; Retakes
              </h3>
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">
              {quizSummary.length}{" "}
              {quizSummary.length === 1 ? "person" : "people"} tested
            </span>
          </div>

          {/* Mobile stacked quiz cards (zero horizontal scroll) */}
          <div className="space-y-2 sm:hidden">
            {quizSummary.map((row) => {
              const needsCoaching = row.attempts_count >= 3;
              return (
                <div
                  key={row.user_id}
                  className="rounded-lg bg-surface-elevated/60 p-3 ring-1 ring-inset ring-border/70 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-foreground">
                      {row.entered_name}
                    </span>
                    {row.passed ? (
                      <span className="inline-flex shrink-0 items-center rounded bg-[var(--emerald-badge-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--emerald-badge-text)]">
                        Passed
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center rounded bg-[var(--destructive-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--destructive-text)]">
                        In progress
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    <span className="tabular-nums">
                      Score: {row.best_score}/{row.total_questions}
                    </span>
                    <span className="tabular-nums">
                      {row.attempts_count} attempts
                    </span>
                    {needsCoaching && (
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--draft-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--draft-text)]">
                        <AlertTriangle
                          className="h-3 w-3"
                          aria-hidden="true"
                        />
                        <span>Needs follow-up</span>
                      </span>
                    )}
                    <span>{formatRelativeDate(row.last_attempt_at)}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop quiz summary table */}
          <div className="hidden sm:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Name entered</th>
                  <th className="py-2 px-3 font-medium">Status</th>
                  <th className="py-2 px-3 font-medium">Best score</th>
                  <th className="py-2 px-3 font-medium">Attempts</th>
                  <th className="py-2 pl-3 text-right font-medium">Last check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {quizSummary.map((row) => {
                  const needsCoaching = row.attempts_count >= 3;
                  return (
                    <tr key={row.user_id}>
                      <td className="py-2.5 pr-3 font-medium text-foreground">
                        {row.entered_name}
                      </td>
                      <td className="py-2.5 px-3">
                        {row.passed ? (
                          <span className="inline-flex items-center rounded bg-[var(--emerald-badge-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--emerald-badge-text)]">
                            Passed
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded bg-[var(--destructive-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--destructive-text)]">
                            In progress
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-foreground">
                        {row.best_score}/{row.total_questions}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <span>{row.attempts_count}</span>
                          {needsCoaching && (
                            <span className="inline-flex items-center gap-1 rounded bg-[var(--draft-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--draft-text)]">
                              <AlertTriangle
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>Needs follow-up</span>
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-right text-muted-foreground whitespace-nowrap">
                        {formatRelativeDate(row.last_attempt_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
