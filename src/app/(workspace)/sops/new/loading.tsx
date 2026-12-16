export default function NewSopLoading() {
  return (
    <div className="flex min-h-full flex-col">
      <div className="border-b border-border bg-background px-4 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 gap-2.5">
            <div className="h-10 flex-1 animate-pulse rounded-xl bg-surface-elevated" />
            <div className="h-10 w-48 animate-pulse rounded-xl bg-surface-elevated" />
          </div>
          <div className="flex gap-2">
            <div className="h-10 w-24 animate-pulse rounded-xl bg-surface-elevated" />
            <div className="h-10 w-28 animate-pulse rounded-xl bg-surface-elevated" />
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 space-y-6">
        <div className="h-[340px] w-full animate-pulse rounded-2xl border border-border bg-surface" />
      </div>
    </div>
  );
}
