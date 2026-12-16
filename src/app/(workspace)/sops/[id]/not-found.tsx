import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";

export default function SopNotFound() {
  return (
    <div className="mx-auto flex min-h-[70dvh] w-full max-w-md flex-col items-center justify-center px-5 text-center space-y-4">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#2A2A2A] bg-[#171717]">
        <FileText className="h-5 w-5 text-[#A1A1AA]" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-lg font-semibold tracking-tight text-[#F5F5F5]">
          SOP not found
        </h1>
        <p className="text-sm text-[#A1A1AA]">
          This procedure may have been deleted or is still a draft.
        </p>
      </div>
      <Link
        href="/"
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#2A2A2A] bg-[#1E1E1E] px-4 text-sm font-medium text-[#F5F5F5] transition-colors hover:bg-[#242424]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Dashboard</span>
      </Link>
    </div>
  );
}
