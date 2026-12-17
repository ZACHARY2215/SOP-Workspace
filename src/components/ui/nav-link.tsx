"use client";

import Link, { useLinkStatus, type LinkProps } from "next/link";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

function NavStatusIndicator() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <Loader2
      className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground"
      aria-hidden="true"
    />
  );
}

interface NavLinkProps extends LinkProps {
  className?: string;
  children: React.ReactNode;
  title?: string;
  "aria-current"?: "page" | undefined;
  "aria-label"?: string;
}

export function NavLink({
  className,
  children,
  prefetch = true,
  ...props
}: NavLinkProps) {
  return (
    <Link prefetch={prefetch} {...props} className={cn("group", className)}>
      {children}
      <NavStatusIndicator />
    </Link>
  );
}
