export default function AccountLoading() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8 sm:px-8 space-y-8">
      <div className="space-y-2">
        <div className="h-7 w-44 animate-pulse rounded-md bg-surface-elevated" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded bg-surface" />
      </div>

      <div className="h-72 w-full animate-pulse rounded-[10px] bg-surface shadow-[0_1px_2px_var(--shadow-color-soft)]" />
      <div className="h-32 w-full animate-pulse rounded-[10px] bg-surface shadow-[0_1px_2px_var(--shadow-color-soft)]" />
      <div className="h-52 w-full animate-pulse rounded-[10px] bg-surface shadow-[0_1px_2px_var(--shadow-color-soft)]" />
      <div className="h-24 w-full animate-pulse rounded-[10px] bg-surface shadow-[0_1px_2px_var(--shadow-color-soft)]" />
    </div>
  );
}
