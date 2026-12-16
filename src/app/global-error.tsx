"use client";

import { useEffect } from "react";
import { AlertCircle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("GlobalError boundary caught:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-svh bg-background text-foreground flex items-center justify-center px-5 antialiased">
        <div className="w-full max-w-md rounded-[10px] bg-surface p-6 text-center shadow-[0_8px_28px_var(--shadow-color-strong)] ring-1 ring-border space-y-4">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--destructive-bg)]">
            <AlertCircle
              className="h-5 w-5 text-[var(--destructive-text)]"
              aria-hidden="true"
            />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-semibold text-foreground">
              Critical rendering interruption
            </h1>
            <p className="text-sm text-muted-foreground">
              SOP Workspace hit an unexpected error and could not render this
              view. Reload immediately to recover your session.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reload page</span>
            </button>
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md bg-surface-elevated px-3.5 text-sm font-medium text-foreground ring-1 ring-border transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <span>Try recovering view</span>
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
