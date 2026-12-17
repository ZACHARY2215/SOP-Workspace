export default function TracksLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-5 py-8 sm:px-8">
      <div className="space-y-2">
        <div className="h-7 w-72 animate-pulse rounded bg-surface-elevated" />
        <div className="h-4 w-96 animate-pulse rounded bg-surface" />
      </div>
      <div className="h-56 animate-pulse rounded-xl bg-surface ring-1 ring-border/50" />
      <div className="h-56 animate-pulse rounded-xl bg-surface ring-1 ring-border/50" />
    </div>
  );
}
