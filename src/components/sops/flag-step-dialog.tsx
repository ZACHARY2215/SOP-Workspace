"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { AlertCircle, Flag, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { flagSopStepAction } from "@/app/(workspace)/sops/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { flagSopStepSchema } from "@/lib/validations/sop";

interface FlagStepDialogProps {
  open: boolean;
  sopId: string;
  stepId: string | null;
  stepTitle: string;
  stepNumber: number;
  onClose: () => void;
  onSubmitted: () => void;
}

export function FlagStepDialog({
  open,
  sopId,
  stepId,
  stepTitle,
  stepNumber,
  onClose,
  onSubmitted,
}: FlagStepDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const errorId = useId();

  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setNote("");
      setError(null);
      dialog.showModal();
      textareaRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event) && !isPending) {
        onClose();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, [isPending, onClose]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const parsed = flagSopStepSchema.safeParse({
      sopId,
      stepId,
      stepTitle,
      note,
    });

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ?? "Describe what needs updating."
      );
      return;
    }

    startTransition(async () => {
      const result = await flagSopStepAction(parsed.data);
      if (result.error) {
        setError(result.error);
        toast.error(result.error);
        return;
      }

      toast.success(`Flagged Step ${stepNumber} for author review`);
      onSubmitted();
      onClose();
    });
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        if (isPending) event.preventDefault();
      }}
      {...({ closedby: isPending ? "none" : "any" } as Record<string, string>)}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[10px] bg-surface p-6 text-foreground shadow-[0_14px_40px_var(--shadow-color-strong)] ring-1 ring-border"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Flag
            className="h-4 w-4 shrink-0 text-[var(--draft-text)]"
            aria-hidden="true"
          />
          <h1
            id={titleId}
            className="text-base font-semibold tracking-tight text-foreground"
          >
            Flag Step {stepNumber} as outdated
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isPending}
          aria-label="Close feedback dialog"
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-1.5 text-xs text-muted-foreground">
        Step: <span className="font-medium text-foreground">{stepTitle}</span>
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="flag-step-note">What changed or looks wrong?</Label>
          <textarea
            ref={textareaRef}
            id="flag-step-note"
            rows={3}
            maxLength={1000}
            disabled={isPending}
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g., The screenshot button moved under Settings > Billing..."
            aria-invalid={error ? "true" : "false"}
            aria-describedby={error ? errorId : undefined}
            className="auto-grow-textarea rounded-md bg-surface-elevated px-3 py-2.5 text-sm text-foreground ring-1 ring-inset ring-border placeholder:text-muted-foreground transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          />
          {error && (
            <p
              id={errorId}
              className="flex items-center gap-1.5 text-xs font-medium text-[var(--destructive-text)]"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Submitting...</span>
              </>
            ) : (
              "Submit flag"
            )}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
