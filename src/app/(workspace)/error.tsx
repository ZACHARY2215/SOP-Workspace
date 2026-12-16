"use client";

import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function WorkspaceError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[65svh] w-full max-w-md flex-col items-center justify-center px-5 text-center space-y-4">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--destructive-bg)]">
        <AlertCircle
          className="h-5 w-5 text-[var(--destructive-text)]"
          aria-hidden="true"
        />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-lg font-semibold tracking-tight text-foreground">
          Unable to load workspace view
        </h1>
        <p className="text-sm text-muted-foreground">
          This request failed to complete. Retry below or refresh the browser
          to restore your connection.
        </p>
      </div>
      <Button type="button" variant="secondary" onClick={reset}>
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        <span>Try again</span>
      </Button>
    </div>
  );
}
