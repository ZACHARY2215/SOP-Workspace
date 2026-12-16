import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-5 text-center space-y-5">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-surface">
        <Layers className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Page not found
        </h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          The page you are looking for does not exist or has been moved.
        </p>
      </div>
      <Link
        href="/"
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Dashboard</span>
      </Link>
    </main>
  );
}
