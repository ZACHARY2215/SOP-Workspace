import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<
  HTMLInputElement,
  React.ComponentProps<"input">
>(({ className, type, ...props }, ref) => {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        "flex h-10 w-full rounded-xl bg-[#1E1E1E] border border-[#2A2A2A] px-3.5 py-2 text-sm text-[#F5F5F5] placeholder:text-[#A1A1AA] transition-colors duration-150 focus-visible:outline-none focus-visible:border-[#6366F1] focus-visible:ring-2 focus-visible:ring-[#6366F1]/30 aria-[invalid=true]:border-red-500/80 aria-[invalid=true]:focus-visible:ring-red-500/25 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
