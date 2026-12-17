"use client";

import { useState, useTransition } from "react";
import {
  AlertCircle,
  Loader2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { generateAiSopProposalAction } from "@/app/(workspace)/sops/actions";
import { Button } from "@/components/ui/button";
import { useErrorShake } from "@/lib/hooks/use-shake";
import type { GeneratedSopProposal } from "@/lib/sops/ai-generator";
import { cn } from "@/lib/utils";

interface AiSopWizardProps {
  availableCategories: { id: string; name: string }[];
  geminiConfigured: boolean;
  onApplyProposal: (proposal: GeneratedSopProposal) => void;
}

const EXAMPLE_PROMPTS = [
  {
    label: "Refund & Cancellation",
    prompt:
      "When a customer requests a refund in email: open Stripe Dashboard, search their email, verify order is within 30 days, click Refund, select Requested by customer, then reply using the Refund Approved macro.",
  },
  {
    label: "Weekly Inventory Check",
    prompt:
      "Every Friday at 3pm: open Inventory Sheet, count shelf stock for top 10 SKUs, highlight anything under 15 units in red, and message #general if a reorder is needed.",
  },
  {
    label: "Client Onboarding Call",
    prompt:
      "After a client pays their invoice: create their shared Drive folder from the Master Template, invite their team to Slack, send the kickoff agenda 24 hours early, and log call notes in CRM.",
  },
];

export function AiSopWizard({
  availableCategories,
  geminiConfigured,
  onApplyProposal,
}: AiSopWizardProps) {
  const [instructions, setInstructions] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isGenerating, startTransition] = useTransition();
  const { isShaking, triggerShake } = useErrorShake();

  const handleGenerate = () => {
    setErrorMsg(null);
    if (instructions.trim().length < 10) {
      setErrorMsg("Describe what this SOP needs to cover in at least one sentence.");
      triggerShake();
      return;
    }

    startTransition(async () => {
      const result = await generateAiSopProposalAction({
        instructions: instructions.trim(),
        availableCategories,
      });

      if (result.error || !result.proposal) {
        const msg =
          result.error ?? "Could not build an AI proposal right now.";
        setErrorMsg(msg);
        triggerShake();
        toast.error(msg);
        return;
      }

      onApplyProposal(result.proposal);
      toast.success(
        `Drafted ${result.proposal.steps.length} guided steps + ${result.proposal.quiz.length} quiz questions`
      );
    });
  };

  return (
    <section
      aria-label="AI SOP Proposal Assistant"
      className={cn(
        "rounded-[10px] bg-surface p-5 shadow-[0_1px_2px_var(--shadow-color-soft),0_6px_20px_var(--shadow-color-soft)] ring-1 ring-accent-indigo/30 space-y-4",
        isShaking && "animate-field-shake"
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--indigo-badge-bg)]">
            <Sparkles
              className="h-4 w-4 text-[var(--indigo-badge-text)]"
              aria-hidden="true"
            />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-foreground">
              AI Guided SOP Architect
            </h2>
            <p className="text-xs text-muted-foreground">
              Write rough notes in plain English. AI structures clear beginner steps,
              screenshot placeholders, voice-over scripts, and a comprehension check
              — all editable below.
            </p>
          </div>
        </div>
      </div>

      {!geminiConfigured && (
        <div
          role="status"
          className="rounded-lg bg-surface-elevated px-3.5 py-2.5 text-xs text-muted-foreground"
        >
          <span className="font-medium text-foreground">Setup needed:</span>{" "}
          Add a free <code className="font-mono text-foreground">GEMINI_API_KEY</code>{" "}
          from Google AI Studio to <code className="font-mono text-foreground">.env.local</code>{" "}
          and Vercel environment variables to enable AI drafting. You can still build manually anytime.
        </div>
      )}

      <div className="space-y-2">
        <label htmlFor="ai-sop-notes" className="sr-only">
          General instructions for the SOP
        </label>
        <textarea
          id="ai-sop-notes"
          rows={3}
          value={instructions}
          disabled={isGenerating}
          onChange={(e) => {
            setInstructions(e.target.value);
            if (errorMsg) setErrorMsg(null);
          }}
          placeholder="Example: When a client sends a refund email, open Stripe, find the charge, check it's under 30 days, click Refund, and send our confirmation reply..."
          className="w-full rounded-lg bg-surface-elevated px-3.5 py-2.5 text-sm text-foreground ring-1 ring-inset ring-border placeholder:text-muted-foreground transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-muted-foreground">
              Try:
            </span>
            {EXAMPLE_PROMPTS.map((ex) => (
              <button
                key={ex.label}
                type="button"
                disabled={isGenerating}
                onClick={() => {
                  setInstructions(ex.prompt);
                  setErrorMsg(null);
                }}
                className="rounded-md bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:opacity-50"
              >
                {ex.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={isGenerating}
            onClick={handleGenerate}
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Structuring SOP...</span>
              </>
            ) : (
              <>
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Generate SOP Proposal</span>
              </>
            )}
          </Button>
        </div>

        {errorMsg && (
          <p className="flex items-center gap-1.5 text-xs text-[var(--destructive-text)]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </p>
        )}
      </div>
    </section>
  );
}
