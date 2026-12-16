import Link from "next/link";
import { ArrowLeft, Layers } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#0F0F0F] px-5 text-center space-y-5">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#2A2A2A] bg-[#171717]">
        <Layers className="h-5 w-5 text-[#A1A1AA]" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-xl font-semibold tracking-tight text-[#F5F5F5]">
          Page not found
        </h1>
        <p className="max-w-sm text-sm text-[#A1A1AA]">
          The page you are looking for does not exist or has been moved.
        </p>
      </div>
      <Link
        href="/"
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#F5F5F5] px-4 text-sm font-medium text-[#0F0F0F] transition-colors hover:bg-white"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Dashboard</span>
      </Link>
    </main>
  );
}
