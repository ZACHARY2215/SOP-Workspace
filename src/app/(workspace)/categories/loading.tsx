export default function CategoriesLoading() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8 sm:px-8 space-y-8">
      <div className="space-y-2">
        <div className="h-7 w-36 animate-pulse rounded-md bg-surface-elevated" />
        <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-surface" />
      </div>

      <div className="flex gap-2.5">
        <div className="h-9 flex-1 animate-pulse rounded-md bg-surface-elevated" />
        <div className="h-9 w-32 animate-pulse rounded-md bg-surface-elevated" />
      </div>

      <div className="space-y-2.5">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-14 w-full animate-pulse rounded-lg bg-surface shadow-[0_1px_2px_var(--shadow-color-soft)]"
          />
        ))}
      </div>
    </div>
  );
}
