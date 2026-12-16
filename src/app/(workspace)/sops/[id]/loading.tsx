export default function SopLoading() {
  return (
    <div className="flex min-h-full flex-col">
      <div className="border-b border-border bg-background px-5 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <div className="h-5 w-36 animate-pulse rounded bg-surface-elevated" />
          <div className="h-9 w-24 animate-pulse rounded-xl bg-surface-elevated" />
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl px-5 py-9 sm:px-8 space-y-8">
        <div className="space-y-4 border-b border-border pb-6">
          <div className="h-6 w-28 animate-pulse rounded-full bg-surface-elevated" />
          <div className="h-8 w-3/4 animate-pulse rounded-lg bg-surface-elevated" />
          <div className="h-4 w-56 animate-pulse rounded bg-surface" />
        </div>

        <div className="space-y-5">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-56 w-full animate-pulse rounded-2xl border border-border bg-surface"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
