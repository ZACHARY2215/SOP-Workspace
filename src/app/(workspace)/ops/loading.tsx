export default function OpsHubLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-5 py-8 sm:px-8">
      <div className="space-y-2">
        <div className="h-7 w-64 animate-pulse rounded bg-surface-elevated" />
        <div className="h-4 w-96 animate-pulse rounded bg-surface" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-lg bg-surface ring-1 ring-border/50"
          />
        ))}
      </div>
      <div className="h-48 animate-pulse rounded-lg bg-surface ring-1 ring-border/50" />
    </div>
  );
}
