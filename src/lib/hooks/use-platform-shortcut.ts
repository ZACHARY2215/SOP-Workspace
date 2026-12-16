"use client";

import { useEffect, useState } from "react";

/**
 * Returns OS-appropriate keyboard shortcut labels.
 * Defaults to Windows/Linux ("Ctrl") during SSR to avoid hydration mismatch
 * and switches to Mac ("⌘") only when running on macOS/iOS.
 */
export function usePlatformShortcut() {
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    const platform =
      typeof navigator !== "undefined"
        ? (
            (navigator as Navigator & { userAgentData?: { platform?: string } })
              .userAgentData?.platform ??
            navigator.platform ??
            navigator.userAgent ??
            ""
          ).toLowerCase()
        : "";
    setIsMac(
      platform.includes("mac") ||
        platform.includes("iphone") ||
        platform.includes("ipad")
    );
  }, []);

  const modLabel = isMac ? "⌘" : "Ctrl";

  const formatShortcut = (key: string) =>
    isMac ? `⌘${key.toUpperCase()}` : `Ctrl+${key.toUpperCase()}`;

  return { isMac, modLabel, formatShortcut };
}
