import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={cn("h-6 w-6 shrink-0", className)}
    >
      <rect
        x="2"
        y="2"
        width="24"
        height="24"
        rx="6"
        className="fill-surface-elevated stroke-border-strong"
        strokeWidth="1.25"
      />
      <rect
        x="7"
        y="7.5"
        width="10"
        height="2.5"
        rx="1.25"
        className="fill-accent-indigo"
      />
      <rect
        x="7"
        y="12.75"
        width="14"
        height="2.5"
        rx="1.25"
        className="fill-foreground"
      />
      <rect
        x="7"
        y="18"
        width="11"
        height="2.5"
        rx="1.25"
        className="fill-muted-foreground"
      />
    </svg>
  );
}
