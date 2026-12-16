export default function AccountLoading() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8 sm:px-8 space-y-8">
      <div className="space-y-2">
        <div className="h-7 w-44 animate-pulse rounded-lg bg-[#1E1E1E]" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded bg-[#171717]" />
      </div>

      <div className="h-72 w-full animate-pulse rounded-2xl border border-[#2A2A2A] bg-[#171717]" />
      <div className="h-52 w-full animate-pulse rounded-2xl border border-[#2A2A2A] bg-[#171717]" />
      <div className="h-24 w-full animate-pulse rounded-2xl border border-[#2A2A2A] bg-[#171717]" />
    </div>
  );
}
