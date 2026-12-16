"use client";

import { Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface SopCoachmarkProps {
  title: string;
  description: string;
  stepIndex?: number;
  totalSteps?: number;
  arrowSide?: "top" | "bottom" | "left";
  onNext: () => void;
  onSkip: () => void;
  nextLabel?: string;
  className?: string;
}

export function SopCoachmark({
  title,
  description,
  stepIndex,
  totalSteps,
  arrowSide = "top",
  onNext,
  onSkip,
  nextLabel,
  className,
}: SopCoachmarkProps) {
  const showProgress =
    typeof stepIndex === "number" && typeof totalSteps === "number";
  const isLast = showProgress ? stepIndex >= totalSteps : true;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "relative z-30 w-64 rounded-[10px] bg-surface p-3.5 text-left shadow-[0_10px_28px_var(--shadow-color-strong)] ring-1 ring-accent-indigo/35",
        className
      )}
    >
      {/* Directional Speech Arrow */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute h-2.5 w-2.5 rotate-45 border-accent-indigo/35 bg-surface",
          arrowSide === "top" && "-top-1.5 left-6 border-l border-t",
          arrowSide === "bottom" && "-bottom-1.5 left-6 border-r border-b",
          arrowSide === "left" && "top-4 -left-1.5 border-l border-b"
        )}
      />

      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles
            className="h-3.5 w-3.5 shrink-0 text-accent-indigo"
            aria-hidden="true"
          />
          <p className="text-xs font-semibold text-foreground">{title}</p>
        </div>

        <button
          type="button"
          onClick={onSkip}
          aria-label="Dismiss tip"
          className="-mr-1 -mt-1 rounded-md p-1 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {showProgress && (
            <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
              {stepIndex} / {totalSteps}
            </span>
          )}
          {showProgress && !isLast && (
            <button
              type="button"
              onClick={onSkip}
              className="whitespace-nowrap rounded px-1 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              Skip tips
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onNext}
          className="whitespace-nowrap rounded-md bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          {nextLabel ?? (isLast ? "Got it" : "Next")}
        </button>
      </div>
    </div>
  );
}
