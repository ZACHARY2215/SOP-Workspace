export default function RunsLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-5 py-8 sm:px-8">
      <div className="space-y-2">
        <div className="h-7 w-64 animate-pulse rounded bg-surface-elevated" />
        <div className="h-4 w-96 animate-pulse rounded bg-surface" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-xl bg-surface ring-1 ring-border/50"
          />
        ))}
      </div>
    </div>
  );
}
