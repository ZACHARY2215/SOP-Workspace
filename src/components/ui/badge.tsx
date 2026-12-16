import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium leading-tight whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-border bg-surface-hover text-foreground",
        muted: "border-border bg-surface text-muted-foreground",
        indigo:
          "border-[var(--indigo-badge-border)] bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)]",
        draft:
          "border-[var(--draft-border)] bg-[var(--draft-bg)] text-[var(--draft-text)]",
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
