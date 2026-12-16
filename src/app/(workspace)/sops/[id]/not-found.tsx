import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";

export default function SopNotFound() {
  return (
    <div className="mx-auto flex min-h-[70dvh] w-full max-w-md flex-col items-center justify-center px-5 text-center space-y-4">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-surface">
        <FileText
          className="h-5 w-5 text-muted-foreground"
          aria-hidden="true"
        />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-lg font-semibold tracking-tight text-foreground">
          SOP not found
        </h1>
        <p className="text-sm text-muted-foreground">
          This procedure may have been deleted or is still a draft.
        </p>
      </div>
      <Link
        href="/"
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Dashboard</span>
      </Link>
    </div>
  );
}
