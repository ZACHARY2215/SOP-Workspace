export default function TeamLoading() {
  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 space-y-8">
      <div className="space-y-2">
        <div className="h-7 w-28 animate-pulse rounded-lg bg-[#1E1E1E]" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded bg-[#171717]" />
      </div>

      <div className="h-44 w-full animate-pulse rounded-2xl border border-[#2A2A2A] bg-[#171717]" />

      <div className="rounded-2xl border border-[#2A2A2A] bg-[#171717] p-6 space-y-4">
        <div className="h-5 w-40 animate-pulse rounded bg-[#1E1E1E]" />
        <div className="space-y-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-12 w-full animate-pulse rounded-xl bg-[#1E1E1E]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
