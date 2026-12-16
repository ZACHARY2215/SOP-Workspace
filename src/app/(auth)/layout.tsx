import { Layers } from "lucide-react";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-[100dvh] bg-background flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[400px] space-y-6">
        <div className="flex items-center justify-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-surface">
            <Layers className="h-4 w-4 text-foreground" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-foreground">
            SOP Workspace
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}
