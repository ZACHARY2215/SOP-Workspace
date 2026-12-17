"use client";

import { useEffect } from "react";

/**
 * Preserves and restores vertical scroll position across route navigation using sessionStorage.
 */
export function useScrollRestoration(key: string) {
  const storageKey = `sop_scroll_${key}`;

  useEffect(() => {
    let rafRestore = 0;
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved !== null) {
        const y = Number(saved);
        if (Number.isFinite(y) && y > 0) {
          rafRestore = window.requestAnimationFrame(() => {
            window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
          });
        }
      }
    } catch {
      // Ignore storage access errors
    }

    let rafSave = 0;
    const handleScroll = () => {
      if (rafSave) return;
      rafSave = window.requestAnimationFrame(() => {
        rafSave = 0;
        try {
          sessionStorage.setItem(storageKey, String(Math.round(window.scrollY)));
        } catch {
          // Ignore quota errors
        }
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafRestore) window.cancelAnimationFrame(rafRestore);
      if (rafSave) window.cancelAnimationFrame(rafSave);
    };
  }, [storageKey]);
}
