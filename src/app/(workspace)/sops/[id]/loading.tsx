export default function SopLoading() {
  return (
    <div className="flex min-h-full flex-col">
      <div className="border-b border-border bg-background px-5 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="h-5 w-36 animate-pulse rounded bg-surface-elevated" />
          <div className="h-9 w-24 animate-pulse rounded-md bg-surface-elevated" />
        </div>
      </div>

      <div className="mx-auto w-full max-w-5xl px-5 py-9 sm:px-8">
        <div className="max-w-3xl space-y-8">
          <div className="space-y-4 pb-2">
            <div className="h-6 w-28 animate-pulse rounded-md bg-surface-elevated" />
            <div className="h-8 w-3/4 animate-pulse rounded-md bg-surface-elevated" />
            <div className="h-4 w-56 animate-pulse rounded bg-surface" />
          </div>

          <div className="space-y-5">
            {[1, 2].map((item) => (
              <div
                key={item}
                className="h-56 w-full animate-pulse rounded-[10px] bg-surface shadow-[0_1px_2px_var(--shadow-color-soft)]"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
