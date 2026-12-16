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
    <div className="mx-auto flex min-h-[65dvh] w-full max-w-md flex-col items-center justify-center px-5 text-center space-y-4">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--destructive-border)] bg-[var(--destructive-bg)]">
        <AlertCircle
          className="h-5 w-5 text-[var(--destructive-text)]"
          aria-hidden="true"
        />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-lg font-semibold tracking-tight text-foreground">
          Something went wrong
        </h1>
        <p className="text-sm text-muted-foreground">
          We couldn&apos;t load this workspace view. Try refreshing or retry below.
        </p>
      </div>
      <Button type="button" variant="secondary" onClick={reset}>
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        <span>Try again</span>
      </Button>
    </div>
  );
}
