"use client";

import { Toaster as SonnerToaster, type ToasterProps } from "sonner";

export function Toaster(props: ToasterProps) {
  return (
    <SonnerToaster
      theme="dark"
      position="bottom-right"
      toastOptions={{
        style: {
          background: "#171717",
          border: "1px solid #2A2A2A",
          color: "#F5F5F5",
          borderRadius: "12px",
        },
        classNames: {
          description: "text-[#A1A1AA]",
          error: "border-red-500/40",
          success: "border-emerald-500/35",
        },
      }}
      {...props}
    />
  );
}
