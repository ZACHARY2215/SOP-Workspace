export default function ChatLoading() {
  return (
    <div className="flex h-[calc(100svh-3.5rem)] bg-background md:h-svh">
      <div className="hidden w-64 shrink-0 border-r border-border bg-surface p-4 space-y-4 lg:block">
        <div className="h-5 w-28 animate-pulse rounded bg-surface-elevated" />
        <div className="space-y-2 pt-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-8 w-full animate-pulse rounded-md bg-surface-elevated"
            />
          ))}
        </div>
      </div>

      <div className="flex flex-1 flex-col">
        <div className="border-b border-border bg-surface px-6 py-4">
          <div className="h-5 w-36 animate-pulse rounded bg-surface-elevated" />
        </div>
        <div className="flex-1 space-y-4 p-6">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-14 w-3/4 animate-pulse rounded-lg bg-surface"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
