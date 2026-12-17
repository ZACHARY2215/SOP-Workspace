"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import { MorphIcon } from "@/components/ui/interaction-kit";
import { useTheme, type ThemePreference } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function ThemeQuickToggle() {
  const { resolvedTheme, mounted, toggleQuick } = useTheme();
  const isDark = resolvedTheme === "dark";
  const label = mounted
    ? isDark
      ? "Switch to light mode"
      : "Switch to dark mode"
    : "Toggle theme";

  return (
    <button
      type="button"
      onClick={() => toggleQuick()}
      aria-label={label}
      title={label}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-surface-elevated text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
    >
      <MorphIcon stateKey={mounted && !isDark ? "moon" : "sun"}>
        {mounted && !isDark ? (
          <Moon className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Sun className="h-4 w-4" aria-hidden="true" />
        )}
      </MorphIcon>
    </button>
  );
}

export function ThemeSelector() {
  const { preference, systemTheme, mounted, setPreference } = useTheme();

  const options: {
    value: ThemePreference;
    label: string;
    hint?: string;
    icon: typeof Monitor;
  }[] = [
    {
      value: "system",
      label: "System",
      hint: mounted ? `(${systemTheme === "dark" ? "Dark" : "Light"})` : undefined,
      icon: Monitor,
    },
    {
      value: "light",
      label: "Light",
      icon: Sun,
    },
    {
      value: "dark",
      label: "Dark",
      icon: Moon,
    },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className="grid grid-cols-1 gap-2 sm:grid-cols-3"
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const selected = mounted ? preference === opt.value : opt.value === "system";

        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setPreference(opt.value)}
            className={cn(
              "flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap rounded-md px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
              selected
                ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)] ring-2 ring-accent-indigo shadow-[0_1px_2px_var(--shadow-color-soft)]"
                : "bg-surface-elevated text-muted-foreground hover:bg-surface-hover hover:text-foreground ring-1 ring-inset ring-border/70"
            )}
          >
            {selected && (
              <Check className="h-3.5 w-3.5 shrink-0 animate-check-pop" aria-hidden="true" />
            )}
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{opt.label}</span>
            {opt.hint && (
              <span
                className={cn(
                  "text-xs",
                  selected ? "opacity-85" : "text-muted-foreground"
                )}
              >
                {opt.hint}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
