export default function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 space-y-8">
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <div className="h-7 w-44 animate-pulse rounded-md bg-surface-elevated" />
            <div className="h-4 w-72 max-w-full animate-pulse rounded-md bg-surface" />
          </div>
          <div className="h-9 w-full animate-pulse rounded-md bg-surface-elevated sm:w-80" />
        </div>

        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4].map((pill) => (
            <div
              key={pill}
              className="h-7 w-24 animate-pulse rounded-md bg-surface"
            />
          ))}
        </div>
      </div>

      <div className="space-y-9">
        {[1, 2].map((section) => (
          <div key={section} className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="h-3.5 w-32 animate-pulse rounded bg-surface-elevated" />
              <div className="h-3 w-12 animate-pulse rounded bg-surface" />
            </div>
            <div className="space-y-2">
              {[1, 2].map((row) => (
                <div
                  key={row}
                  className="h-[74px] w-full animate-pulse rounded-lg bg-surface shadow-[0_1px_2px_var(--shadow-color-soft)]"
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
