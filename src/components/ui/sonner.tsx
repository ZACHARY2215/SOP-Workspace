"use client";

import { Toaster as SonnerToaster, type ToasterProps } from "sonner";
import { useTheme } from "@/lib/theme";

export function Toaster(props: ToasterProps) {
  const { resolvedTheme, mounted } = useTheme();

  return (
    <SonnerToaster
      theme={mounted ? resolvedTheme : "system"}
      position="bottom-right"
      toastOptions={{
        style: {
          background: "var(--surface)",
          border: "1px solid var(--border)",
          color: "var(--foreground)",
          borderRadius: "8px",
          boxShadow: "0 8px 24px var(--shadow-color-strong)",
        },
        classNames: {
          description: "text-muted-foreground",
          error: "border-[var(--destructive-border)]",
          success: "border-emerald-500/35",
        },
      }}
      {...props}
    />
  );
}
