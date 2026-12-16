"use client";

import { useCallback, useEffect, useState } from "react";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "color-scheme";
const THEME_EVENT = "sop-theme-change";

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    // Ignore storage read blocks
  }
  return "system";
}

function applyMetaColorScheme(preference: ThemePreference) {
  if (typeof document === "undefined") return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute(
      "content",
      preference === "system" ? "light dark" : preference
    );
  }
}

export function setThemePreference(preference: ThemePreference) {
  try {
    if (preference === "system") {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, preference);
    }
  } catch {
    // Theme still applies to current session even if storage is blocked
  }

  applyMetaColorScheme(preference);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function toggleQuickTheme(): ResolvedTheme {
  const pref = getStoredPreference();
  const sys = getSystemTheme();
  const currentResolved: ResolvedTheme = pref === "system" ? sys : pref;
  const target: ResolvedTheme = currentResolved === "dark" ? "light" : "dark";

  // Follow Modern Web Guidance: if target matches current system preference, clear override
  if (target === sys) {
    setThemePreference("system");
  } else {
    setThemePreference(target);
  }

  return target;
}

export function useTheme(): {
  preference: ThemePreference;
  systemTheme: ResolvedTheme;
  resolvedTheme: ResolvedTheme;
  mounted: boolean;
  setPreference: (next: ThemePreference) => void;
  toggleQuick: () => ResolvedTheme;
} {
  const [preference, setPrefState] = useState<ThemePreference>("system");
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>("dark");
  const [mounted, setMounted] = useState(false);

  const syncFromEnvironment = useCallback(() => {
    const nextPref = getStoredPreference();
    const nextSys = getSystemTheme();
    setPrefState(nextPref);
    setSystemTheme(nextSys);
    applyMetaColorScheme(nextPref);
  }, []);

  useEffect(() => {
    setMounted(true);
    syncFromEnvironment();

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = () => syncFromEnvironment();
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === STORAGE_KEY) {
        syncFromEnvironment();
      }
    };
    const handleLocalEvent = () => syncFromEnvironment();

    mediaQuery.addEventListener("change", handleMediaChange);
    window.addEventListener("storage", handleStorage);
    window.addEventListener(THEME_EVENT, handleLocalEvent);

    return () => {
      mediaQuery.removeEventListener("change", handleMediaChange);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(THEME_EVENT, handleLocalEvent);
    };
  }, [syncFromEnvironment]);

  const resolvedTheme: ResolvedTheme =
    preference === "system" ? systemTheme : preference;

  return {
    preference,
    systemTheme,
    resolvedTheme,
    mounted,
    setPreference: setThemePreference,
    toggleQuick: toggleQuickTheme,
  };
}
