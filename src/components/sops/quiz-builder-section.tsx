"use client";

import { useState, useTransition } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { generateAiQuizAction } from "@/app/(workspace)/sops/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface EditableQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface QuizBuilderSectionProps {
  sopTitle: string;
  steps: { title: string; description: string }[];
  questions: EditableQuizQuestion[];
  disabled?: boolean;
  geminiConfigured: boolean;
  onChangeQuestions: (next: EditableQuizQuestion[]) => void;
}

export function createEmptyQuizQuestion(): EditableQuizQuestion {
  return {
    id: crypto.randomUUID(),
    question: "",
    options: ["", "", ""],
    correctIndex: 0,
    explanation: "",
  };
}

export function QuizBuilderSection({
  sopTitle,
  steps,
  questions,
  disabled = false,
  geminiConfigured,
  onChangeQuestions,
}: QuizBuilderSectionProps) {
  const [isGenerating, startGenerate] = useTransition();
  const [expanded, setExpanded] = useState(questions.length > 0);

  const handleGenerateWithAi = () => {
    if (!geminiConfigured) {
      toast.error("Add GEMINI_API_KEY in environment settings to use AI quiz generation.");
      return;
    }

    const validSteps = steps.filter((s) => s.title.trim().length > 0);
    if (validSteps.length === 0) {
      toast.error("Add at least one titled step before generating quiz questions.");
      return;
    }

    startGenerate(async () => {
      const result = await generateAiQuizAction({
        title: sopTitle.trim() || "Workspace SOP",
        steps: validSteps,
      });

      if (result.error || !result.quiz) {
        toast.error(result.error ?? "Unable to generate quiz questions.");
        return;
      }

      const generated: EditableQuizQuestion[] = result.quiz.map((q) => ({
        id: crypto.randomUUID(),
        question: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation ?? "",
      }));

      onChangeQuestions(generated);
      setExpanded(true);
      toast.success(`Generated ${generated.length} comprehension questions`);
    });
  };

  const handleAddQuestion = () => {
    setExpanded(true);
    onChangeQuestions([...questions, createEmptyQuizQuestion()]);
  };

  const updateQuestion = (
    id: string,
    patch: Partial<EditableQuizQuestion>
  ) => {
    onChangeQuestions(
      questions.map((q) => (q.id === id ? { ...q, ...patch } : q))
    );
  };

  const updateOption = (qId: string, optIdx: number, val: string) => {
    onChangeQuestions(
      questions.map((q) => {
        if (q.id !== qId) return q;
        const nextOpts = q.options.map((o, i) => (i === optIdx ? val : o));
        return { ...q, options: nextOpts };
      })
    );
  };

  const addOption = (qId: string) => {
    onChangeQuestions(
      questions.map((q) => {
        if (q.id !== qId || q.options.length >= 5) return q;
        return { ...q, options: [...q.options, ""] };
      })
    );
  };

  const removeQuestion = (id: string) => {
    onChangeQuestions(questions.filter((q) => q.id !== id));
  };

  return (
    <section
      aria-label="Knowledge check quiz builder"
      className="rounded-[10px] bg-surface p-5 sm:p-6 shadow-[0_1px_2px_var(--shadow-color-soft),0_4px_14px_var(--shadow-color-soft)] ring-1 ring-border/70 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--emerald-badge-bg)]">
            <ClipboardCheck
              className="h-4 w-4 text-[var(--emerald-badge-text)]"
              aria-hidden="true"
            />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground">
                Knowledge Check Test
              </h2>
              <span className="rounded bg-surface-elevated px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                {questions.length}{" "}
                {questions.length === 1 ? "question" : "questions"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Workers enter their name and must score 100% to verify understanding.
              Retake attempts are tracked for Managers &amp; CEO.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={disabled || isGenerating}
            onClick={handleGenerateWithAi}
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles
                className="h-3.5 w-3.5 text-accent-indigo"
                aria-hidden="true"
              />
            )}
            <span>
              {questions.length > 0 ? "Regenerate with AI" : "Generate Quiz with AI"}
            </span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={disabled}
            onClick={handleAddQuestion}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Question</span>
          </Button>
        </div>
      </div>

      {questions.length > 0 && (
        <div className="space-y-4 pt-1">
          {!expanded ? (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="text-xs font-medium text-accent-indigo hover:underline cursor-pointer"
            >
              Show {questions.length} quiz{" "}
              {questions.length === 1 ? "question" : "questions"}
            </button>
          ) : (
            questions.map((q, qIdx) => (
              <div
                key={q.id}
                className="rounded-lg bg-surface-elevated/70 p-4 ring-1 ring-border/70 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded bg-surface font-mono text-xs font-semibold text-foreground">
                    Q{qIdx + 1}
                  </span>
                  <Input
                    type="text"
                    value={q.question}
                    disabled={disabled}
                    onChange={(e) =>
                      updateQuestion(q.id, { question: e.target.value })
                    }
                    placeholder="Question (e.g., What should you check before issuing a refund?)"
                    className="flex-1 bg-surface font-medium"
                  />
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => removeQuestion(q.id)}
                    aria-label={`Remove question ${qIdx + 1}`}
                    className="mt-1 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-[var(--destructive-bg)] hover:text-[var(--destructive-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-2 pl-8">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Select the single correct answer:
                  </p>
                  {q.options.map((opt, optIdx) => {
                    const isCorrect = q.correctIndex === optIdx;
                    return (
                      <div key={optIdx} className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            updateQuestion(q.id, { correctIndex: optIdx })
                          }
                          aria-label={`Mark option ${optIdx + 1} as correct`}
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer",
                            isCorrect
                              ? "border-[var(--emerald-badge-text)] bg-[var(--emerald-badge-bg)] text-[var(--emerald-badge-text)]"
                              : "border-border bg-surface text-transparent hover:border-border-strong"
                          )}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <Input
                          type="text"
                          value={opt}
                          disabled={disabled}
                          onChange={(e) =>
                            updateOption(q.id, optIdx, e.target.value)
                          }
                          placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                          className="h-8 flex-1 bg-surface text-xs"
                        />
                      </div>
                    );
                  })}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {q.options.length < 5 && (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => addOption(q.id)}
                        className="text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        + Add option
                      </button>
                    )}
                    <Input
                      type="text"
                      value={q.explanation}
                      disabled={disabled}
                      onChange={(e) =>
                        updateQuestion(q.id, { explanation: e.target.value })
                      }
                      placeholder="Optional explanation shown if teammate picks the wrong answer"
                      className="h-8 flex-1 min-w-[220px] bg-surface text-xs"
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
