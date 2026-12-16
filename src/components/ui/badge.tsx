import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium leading-tight whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-[#2A2A2A] bg-[#242424] text-[#F5F5F5]",
        muted: "border-[#2A2A2A] bg-[#171717] text-[#A1A1AA]",
        indigo: "border-[#6366F1]/30 bg-[#6366F1]/15 text-[#A5B4FC]",
        draft: "border-amber-500/25 bg-amber-500/12 text-amber-300",
      },
    },
    defaultVariants: {
      variant: "muted",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
