export default function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 space-y-8">
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <div className="h-7 w-44 animate-pulse rounded-lg bg-[#1E1E1E]" />
            <div className="h-4 w-72 max-w-full animate-pulse rounded-lg bg-[#171717]" />
          </div>
          <div className="h-10 w-full animate-pulse rounded-xl bg-[#1E1E1E] sm:w-80" />
        </div>

        <div className="flex items-center gap-2">
          {[1, 2, 3, 4].map((pill) => (
            <div
              key={pill}
              className="h-7 w-24 animate-pulse rounded-full bg-[#171717]"
            />
          ))}
        </div>
      </div>

      <div className="space-y-8">
        {[1, 2].map((section) => (
          <div key={section} className="space-y-3.5">
            <div className="flex items-center gap-4">
              <div className="h-4 w-32 animate-pulse rounded bg-[#1E1E1E]" />
              <div className="h-px flex-1 bg-[#2A2A2A]" />
              <div className="h-3 w-12 animate-pulse rounded bg-[#171717]" />
            </div>
            <div className="space-y-2.5">
              {[1, 2].map((row) => (
                <div
                  key={row}
                  className="h-[74px] w-full animate-pulse rounded-xl border border-[#2A2A2A] bg-[#1E1E1E]"
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
