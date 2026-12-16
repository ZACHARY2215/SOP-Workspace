import { BrandMark } from "@/components/ui/brand-mark";

export const preferredRegion = "lhr1";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-svh bg-background flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[400px] space-y-6">
        <div className="flex items-center justify-center gap-2.5">
          <BrandMark className="h-7 w-7" />
          <span className="whitespace-nowrap text-sm font-semibold tracking-tight text-foreground">
            SOP Workspace
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}
