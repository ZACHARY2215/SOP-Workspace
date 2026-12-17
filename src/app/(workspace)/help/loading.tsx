export default function HelpLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading help center"
      className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 pb-24 sm:px-8 sm:py-9"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-8 w-56 rounded-md bg-surface-elevated" />
          <div className="h-4 w-80 max-w-full rounded bg-surface-elevated/80" />
        </div>
        <div className="h-9 w-40 rounded-md bg-surface-elevated" />
      </div>

      <div className="h-11 w-full rounded-lg bg-surface-elevated" />
      <div className="h-10 w-80 max-w-full rounded-lg bg-surface-elevated" />

      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 w-full rounded-lg bg-surface ring-1 ring-inset ring-border/60"
          />
        ))}
      </div>
    </div>
  );
}
