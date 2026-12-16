export default function TeamLoading() {
  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 space-y-8">
      <div className="space-y-2">
        <div className="h-7 w-28 animate-pulse rounded-md bg-surface-elevated" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded bg-surface" />
      </div>

      <div className="h-44 w-full animate-pulse rounded-[10px] bg-surface shadow-[0_1px_2px_var(--shadow-color-soft)]" />

      <div className="rounded-[10px] bg-surface p-6 shadow-[0_1px_2px_var(--shadow-color-soft)] space-y-4">
        <div className="h-5 w-40 animate-pulse rounded bg-surface-elevated" />
        <div className="space-y-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-12 w-full animate-pulse rounded-lg bg-surface-elevated"
            />
          ))}
        </div>
      </div>

      <div className="h-52 w-full animate-pulse rounded-[10px] bg-surface shadow-[0_1px_2px_var(--shadow-color-soft)]" />
    </div>
  );
}
