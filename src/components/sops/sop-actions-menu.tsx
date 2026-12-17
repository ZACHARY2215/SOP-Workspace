"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bookmark,
  Copy,
  Download,
  FileDown,
  History,
  Loader2,
  MoreHorizontal,
  Pin,
  Printer,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SopActionsMenuProps {
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onCopyMarkdown: () => void;
  onDownloadMarkdown: () => void;
  onPrint: () => void;
  canEdit: boolean;
  isManagerOrCeo: boolean;
  isPinned: boolean;
  isPinning: boolean;
  onTogglePin: () => void;
  isVerifying: boolean;
  onVerify: () => void;
  currentVersion: number;
  onOpenHistory: () => void;
  isDuplicating: boolean;
  onDuplicate: () => void;
  canDelete: boolean;
  onOpenDelete: () => void;
}

export function SopActionsMenu({
  isBookmarked,
  onToggleBookmark,
  onCopyMarkdown,
  onDownloadMarkdown,
  onPrint,
  canEdit,
  isManagerOrCeo,
  isPinned,
  isPinning,
  onTogglePin,
  isVerifying,
  onVerify,
  currentVersion,
  onOpenHistory,
  isDuplicating,
  onDuplicate,
  canDelete,
  onOpenDelete,
}: SopActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest("[data-sop-actions-menu]")) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const mql = window.matchMedia("(max-width: 639px)");
    if (!mql.matches) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const closeAndRun = (action: () => void) => {
    setOpen(false);
    action();
  };

  const renderMenuItems = (variant: "popover" | "sheet") => {
    const itemClass =
      variant === "sheet"
        ? "flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-surface-hover active:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none cursor-pointer disabled:pointer-events-none disabled:opacity-50"
        : "flex w-full items-center justify-between gap-2.5 px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none cursor-pointer disabled:pointer-events-none disabled:opacity-50";

    const dividerClass =
      variant === "sheet"
        ? "my-1.5 border-t border-border/70"
        : "my-1 border-t border-border/70";

    return (
      <>
        <button
          type="button"
          role="menuitem"
          onClick={() => closeAndRun(onToggleBookmark)}
          className={itemClass}
        >
          <span className="flex items-center gap-2.5">
            <Bookmark
              className={cn(
                "h-4 w-4 shrink-0",
                isBookmarked
                  ? "fill-current text-accent-indigo"
                  : "text-muted-foreground"
              )}
              aria-hidden="true"
            />
            <span>{isBookmarked ? "Saved" : "Save SOP"}</span>
          </span>
          {isBookmarked && (
            <span className="text-[11px] font-normal text-muted-foreground">
              Remove
            </span>
          )}
        </button>

        <div className={dividerClass} role="separator" />

        <button
          type="button"
          role="menuitem"
          onClick={() => closeAndRun(onCopyMarkdown)}
          className={itemClass}
        >
          <span className="flex items-center gap-2.5">
            <FileDown
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span>Copy as Markdown</span>
          </span>
        </button>

        <button
          type="button"
          role="menuitem"
          onClick={() => closeAndRun(onDownloadMarkdown)}
          className={itemClass}
        >
          <span className="flex items-center gap-2.5">
            <Download
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span>Download .md file</span>
          </span>
        </button>

        <button
          type="button"
          role="menuitem"
          onClick={() => closeAndRun(onPrint)}
          className={itemClass}
        >
          <span className="flex items-center gap-2.5">
            <Printer
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span>Print / Save as PDF</span>
          </span>
        </button>

        {canEdit && isManagerOrCeo && (
          <>
            <div className={dividerClass} role="separator" />

            <button
              type="button"
              role="menuitem"
              disabled={isPinning}
              onClick={() => closeAndRun(onTogglePin)}
              className={itemClass}
            >
              <span className="flex items-center gap-2.5">
                <Pin
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isPinned ? "text-accent-indigo" : "text-muted-foreground"
                  )}
                  aria-hidden="true"
                />
                <span>
                  {isPinned ? "Unpin from Dashboard" : "Pin to Dashboard"}
                </span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={isVerifying}
              onClick={() => closeAndRun(onVerify)}
              className={itemClass}
            >
              <span className="flex items-center gap-2.5">
                {isVerifying ? (
                  <Loader2
                    className="h-4 w-4 shrink-0 animate-spin text-muted-foreground"
                    aria-hidden="true"
                  />
                ) : (
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                <span>Verify accuracy</span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => closeAndRun(onOpenHistory)}
              className={itemClass}
            >
              <span className="flex items-center gap-2.5">
                <History
                  className="h-4 w-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span>Version history</span>
              </span>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                v{currentVersion}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={isDuplicating}
              onClick={() => closeAndRun(onDuplicate)}
              className={itemClass}
            >
              <span className="flex items-center gap-2.5">
                {isDuplicating ? (
                  <Loader2
                    className="h-4 w-4 shrink-0 animate-spin text-muted-foreground"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                <span>Duplicate as draft</span>
              </span>
            </button>
          </>
        )}

        {canDelete && (
          <>
            <div className={dividerClass} role="separator" />

            <button
              type="button"
              role="menuitem"
              onClick={() => closeAndRun(onOpenDelete)}
              className={cn(
                itemClass,
                "text-[var(--destructive-text)] hover:bg-[var(--destructive-bg)] focus-visible:bg-[var(--destructive-bg)]"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Delete SOP</span>
              </span>
            </button>
          </>
        )}
      </>
    );
  };

  return (
    <div className="relative" data-sop-actions-menu>
      <Button
        ref={triggerRef}
        type="button"
        variant="secondary"
        size="sm"
        aria-label="More SOP actions"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="h-11 w-11 shrink-0 p-0 sm:h-9 sm:w-9"
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </Button>

      {/* Desktop origin-aware overflow dropdown */}
      {open && (
        <div
          role="menu"
          aria-label="SOP actions"
          className="origin-menu-tr hidden sm:block absolute right-0 top-full z-30 mt-1.5 w-60 rounded-lg bg-surface-elevated py-1 shadow-[0_12px_32px_var(--shadow-color-strong)] ring-1 ring-border"
        >
          {renderMenuItems("popover")}
        </div>
      )}

      {/* Mobile bottom action sheet */}
      {mounted &&
        open &&
        createPortal(
          <div className="sm:hidden" data-sop-actions-menu>
            <div
              aria-hidden="true"
              onClick={() => setOpen(false)}
              className="animate-fade-in-scrim fixed inset-0 z-50 bg-black/60"
            />
            <div
              role="menu"
              aria-label="SOP actions"
              className="animate-sheet-up fixed inset-x-0 bottom-0 z-50 rounded-t-xl border-t border-border bg-surface-elevated pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-12px_32px_var(--shadow-color-strong)]"
            >
              <div
                aria-hidden="true"
                className="mx-auto my-2.5 h-1 w-9 rounded-full bg-border-strong"
              />
              <div className="flex items-center justify-between border-b border-border/70 px-4 pb-2.5">
                <span className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  SOP actions
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  aria-label="Close actions menu"
                  className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="max-h-[65svh] overflow-y-auto py-1">
                {renderMenuItems("sheet")}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
