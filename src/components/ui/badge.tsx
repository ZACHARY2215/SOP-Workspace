import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium leading-tight whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-surface-hover text-foreground",
        muted: "bg-surface-elevated text-muted-foreground",
        indigo:
          "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)] ring-1 ring-inset ring-[var(--indigo-badge-border)]",
        draft:
          "bg-[var(--draft-bg)] text-[var(--draft-text)] ring-1 ring-inset ring-[var(--draft-border)]",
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
