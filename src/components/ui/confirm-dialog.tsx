"use client";

import { useEffect, useId, useRef } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HoldToConfirmButton } from "@/components/ui/interaction-kit";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  urgencyNote?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  urgencyNote = "Permanent action — cannot be undone.",
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without <dialog closedby="any">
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
      if (pressedOutside && isOutside(event) && !isLoading) {
        onCancel();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, [isLoading, onCancel]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={onCancel}
      onCancel={(event) => {
        if (isLoading) {
          event.preventDefault();
        }
      }}
      {...({ closedby: isLoading ? "none" : "any" } as Record<string, string>)}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[10px] bg-surface p-6 text-foreground shadow-[0_14px_40px_var(--shadow-color-strong)] ring-1 ring-border"
    >
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-[var(--destructive-text)]"
            aria-hidden="true"
          />
          <h1
            id={titleId}
            className="text-base font-semibold tracking-tight text-foreground"
          >
            {title}
          </h1>
        </div>
        <p
          id={descriptionId}
          className="text-sm leading-relaxed text-muted-foreground"
        >
          {description}
        </p>
        {urgencyNote && (
          <p className="rounded-md bg-[var(--destructive-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--destructive-text)]">
            {urgencyNote}
          </p>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-4">
        <span className="text-[11px] text-muted-foreground">
          Press &amp; hold to prevent accidental deletion
        </span>
        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            autoFocus
            disabled={isLoading}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <HoldToConfirmButton
            label={confirmLabel}
            holdingLabel="Keep holding..."
            durationMs={800}
            isLoading={isLoading}
            loadingLabel="Deleting..."
            onConfirm={onConfirm}
          />
        </div>
      </div>
    </dialog>
  );
}
