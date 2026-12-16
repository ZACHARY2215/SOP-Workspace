"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { AlertTriangle, History, Loader2, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { restoreSopVersionAction } from "@/app/(workspace)/sops/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRelativeDate } from "@/lib/auth/permissions";
import type { LoadedSopVersion } from "@/lib/sops/queries";
import { cn } from "@/lib/utils";

interface VersionHistoryDialogProps {
  open: boolean;
  sopId: string;
  currentVersion: number;
  versions: LoadedSopVersion[];
  onClose: () => void;
  onRestored: () => void;
}

export function VersionHistoryDialog({
  open,
  sopId,
  currentVersion,
  versions,
  onClose,
  onRestored,
}: VersionHistoryDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const [confirmVersion, setConfirmVersion] =
    useState<LoadedSopVersion | null>(null);
  const [isRestoring, startRestoreTransition] = useTransition();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setConfirmVersion(null);
      dialog.showModal();
      closeButtonRef.current?.focus();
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
      if (pressedOutside && isOutside(event) && !isRestoring) {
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
  }, [isRestoring, onClose]);

  const handleConfirmRestore = () => {
    if (!confirmVersion) return;
    startRestoreTransition(async () => {
      const result = await restoreSopVersionAction(sopId, confirmVersion.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(
        `Restored v${confirmVersion.version_number} as new v${result.newVersion}`
      );
      setConfirmVersion(null);
      onRestored();
      onClose();
    });
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        if (isRestoring) event.preventDefault();
      }}
      {...({ closedby: isRestoring ? "none" : "any" } as Record<string, string>)}
      className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-[10px] bg-surface p-6 text-foreground shadow-[0_14px_40px_var(--shadow-color-strong)] ring-1 ring-border"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History
            className="h-4 w-4 text-accent-indigo"
            aria-hidden="true"
          />
          <h1
            id={titleId}
            className="text-base font-semibold tracking-tight text-foreground"
          >
            Version History
          </h1>
        </div>
        <button
          ref={closeButtonRef}
          type="button"
          disabled={isRestoring}
          onClick={onClose}
          aria-label="Close version history"
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {confirmVersion ? (
        <div className="mt-5 space-y-4">
          <div className="rounded-lg bg-surface-elevated p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-[var(--draft-text)]"
                aria-hidden="true"
              />
              <span>
                Restore snapshot v{confirmVersion.version_number} as v
                {currentVersion + 1}?
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Creates v{currentVersion + 1} from v
              {confirmVersion.version_number} immediately — team compliance will
              prompt everyone to re-acknowledge the updated version.
            </p>
            <div className="rounded-md bg-surface p-3 text-xs space-y-1">
              <p className="font-medium text-foreground">
                {confirmVersion.title}
              </p>
              <p className="text-muted-foreground">
                {confirmVersion.steps_snapshot.length}{" "}
                {confirmVersion.steps_snapshot.length === 1 ? "step" : "steps"}{" "}
                · Saved {formatRelativeDate(confirmVersion.created_at)} by{" "}
                {confirmVersion.author_name}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={isRestoring}
              onClick={() => setConfirmVersion(null)}
            >
              Back
            </Button>
            <Button
              type="button"
              disabled={isRestoring}
              onClick={handleConfirmRestore}
            >
              {isRestoring ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Restoring...</span>
                </>
              ) : (
                <>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Confirm restore</span>
                </>
              )}
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 max-h-[60svh] space-y-2.5 overflow-y-auto pr-1">
          {versions.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No saved version snapshots recorded yet.
            </p>
          ) : (
            versions.map((ver) => {
              const isCurrent = ver.version_number === currentVersion;
              return (
                <div
                  key={ver.id}
                  className={cn(
                    "rounded-lg p-3.5 space-y-2",
                    isCurrent
                      ? "bg-surface-hover ring-1 ring-accent-indigo/40"
                      : "bg-surface-elevated"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-foreground">
                          v{ver.version_number}
                        </span>
                        {isCurrent && <Badge variant="indigo">Current</Badge>}
                        {ver.status === "draft" && (
                          <Badge variant="draft">Draft</Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {formatRelativeDate(ver.created_at)} ·{" "}
                          {ver.author_name}
                        </span>
                      </div>

                      <p className="truncate text-sm font-medium text-foreground">
                        {ver.title}
                      </p>

                      {ver.change_note && (
                        <p className="text-xs text-muted-foreground">
                          {ver.change_note}
                        </p>
                      )}
                    </div>

                    {!isCurrent && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setConfirmVersion(ver)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Restore</span>
                      </Button>
                    )}
                  </div>

                  {ver.steps_snapshot.length > 0 && (
                    <p className="truncate text-xs text-muted-foreground">
                      {ver.steps_snapshot.length}{" "}
                      {ver.steps_snapshot.length === 1 ? "step" : "steps"}:{" "}
                      {ver.steps_snapshot.map((s) => s.title).join(" · ")}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </dialog>
  );
}
