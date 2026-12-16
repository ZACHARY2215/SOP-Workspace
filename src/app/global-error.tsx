"use client";

import { AlertCircle, RotateCcw } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-[100dvh] bg-background text-foreground flex items-center justify-center px-5 antialiased">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-center space-y-4">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[var(--destructive-border)] bg-[var(--destructive-bg)]">
            <AlertCircle
              className="h-5 w-5 text-[var(--destructive-text)]"
              aria-hidden="true"
            />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-foreground">
              Application error
            </h1>
            <p className="text-sm text-muted-foreground">
              An unexpected error occurred while rendering SOP Workspace.
            </p>
          </div>
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reload page</span>
          </button>
        </div>
      </body>
    </html>
  );
}
