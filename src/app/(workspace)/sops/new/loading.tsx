export default function NewSopLoading() {
  return (
    <div className="flex min-h-full flex-col">
      <div className="border-b border-[#2A2A2A] bg-[#0F0F0F] px-4 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 gap-2.5">
            <div className="h-10 flex-1 animate-pulse rounded-xl bg-[#1E1E1E]" />
            <div className="h-10 w-48 animate-pulse rounded-xl bg-[#1E1E1E]" />
          </div>
          <div className="flex gap-2">
            <div className="h-10 w-24 animate-pulse rounded-xl bg-[#1E1E1E]" />
            <div className="h-10 w-28 animate-pulse rounded-xl bg-[#1E1E1E]" />
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 space-y-6">
        <div className="h-[340px] w-full animate-pulse rounded-2xl border border-[#2A2A2A] bg-[#171717]" />
      </div>
    </div>
  );
}
