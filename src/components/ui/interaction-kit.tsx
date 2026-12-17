"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
  type RefObject,
} from "react";
import { Check, Loader2, Search, X } from "lucide-react";
import { buttonVariants, type ButtonProps } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * MorphIcon — crossfades swapped icons cleanly with subtle optical blur.
 */
export function MorphIcon({
  stateKey,
  children,
  className,
}: {
  stateKey: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      key={stateKey}
      className={cn(
        "inline-flex shrink-0 items-center justify-center animate-icon-blur-in",
        className
      )}
    >
      {children}
    </span>
  );
}

/**
 * MagneticButton — subtle GPU-composited pointer attraction on fine-pointer desktops.
 */
export function MagneticButton({
  children,
  disabled = false,
  strength = 4,
  className,
}: {
  children: ReactNode;
  disabled?: boolean;
  strength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const canMagnetizeRef = useRef(false);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    canMagnetizeRef.current = fine && !reduced;
  }, []);

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || !canMagnetizeRef.current || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const relX = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const relY = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    setOffset({
      x: Math.max(-strength, Math.min(strength, relX * strength)),
      y: Math.max(-strength, Math.min(strength, relY * strength)),
    });
  };

  const reset = () => setOffset({ x: 0, y: 0 });

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={reset}
      onPointerCancel={reset}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
      className={cn(
        "inline-flex transition-transform duration-150 ease-out",
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * HoldToConfirmButton — fills left-to-right while held; drains smoothly if released early.
 */
export function HoldToConfirmButton({
  label,
  holdingLabel = "Keep holding...",
  durationMs = 800,
  disabled = false,
  isLoading = false,
  loadingLabel = "Deleting...",
  onConfirm,
  className,
}: {
  label: string;
  holdingLabel?: string;
  durationMs?: number;
  disabled?: boolean;
  isLoading?: boolean;
  loadingLabel?: string;
  onConfirm: () => void;
  className?: string;
}) {
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  const stopHold = useCallback((resetDrain = true) => {
    setIsHolding(false);
    startTimeRef.current = null;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (resetDrain) {
      setProgress(0);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const beginHold = () => {
    if (disabled || isLoading || isHolding) return;
    completedRef.current = false;
    setIsHolding(true);
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      if (startTimeRef.current === null) return;
      const elapsed = now - startTimeRef.current;
      const ratio = Math.min(1, elapsed / durationMs);
      setProgress(ratio);

      if (ratio >= 1 && !completedRef.current) {
        completedRef.current = true;
        stopHold(false);
        onConfirm();
        return;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  };

  return (
    <button
      type="button"
      disabled={disabled || isLoading}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        beginHold();
      }}
      onPointerUp={() => stopHold(true)}
      onPointerCancel={() => stopHold(true)}
      onPointerLeave={() => {
        if (isHolding) stopHold(true);
      }}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          beginHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          stopHold(true);
        }
      }}
      aria-label={`${label} (hold to confirm)`}
      className={cn(
        "relative inline-flex min-h-[40px] select-none items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-md bg-[var(--destructive-bg)] px-4 py-2 text-sm font-medium text-[var(--destructive-text)] ring-1 ring-inset ring-[var(--destructive-border)] transition-colors hover:bg-[var(--destructive-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
        className
      )}
    >
      {/* Progress fill that drains smoothly back to 0 when released early */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 origin-left bg-[var(--destructive)]/25 will-change-transform",
          !isHolding && "transition-transform duration-200 [transition-timing-function:var(--ease-out)]"
        )}
        style={{ transform: `scaleX(${progress})` }}
      />

      <span className="relative z-10 inline-flex items-center gap-2">
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{loadingLabel}</span>
          </>
        ) : isHolding ? (
          <span>{holdingLabel}</span>
        ) : (
          <span>Hold to {label}</span>
        )}
      </span>
    </button>
  );
}

/**
 * SquashSwitch — Material 3 inspired toggle whose knob stretches during glide then lands round.
 */
export function SquashSwitch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  id,
  className,
}: {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}) {
  const autoId = useId();
  const controlId = id ?? autoId;

  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <div className="min-w-0">
        <label
          htmlFor={controlId}
          className="block cursor-pointer text-xs font-medium text-foreground"
        >
          {label}
        </label>
        {description && (
          <p className="text-[11px] leading-snug text-muted-foreground">
            {description}
          </p>
        )}
      </div>

      <button
        id={controlId}
        type="button"
        role="switch"
        data-toggle-root
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          checked
            ? "bg-accent-indigo"
            : "bg-surface-hover ring-1 ring-inset ring-border-strong"
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "toggle-knob block h-5 w-5 rounded-full shadow-[0_1px_3px_var(--shadow-color-strong)]",
            checked
              ? "translate-x-5 bg-primary-foreground"
              : "translate-x-0 bg-foreground/85"
          )}
        />
      </button>
    </div>
  );
}

/**
 * ProgressActionButton — morphs the same button into an inline progress state,
 * pulses on success, and explains why when disabled.
 */
export interface ProgressActionButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  isLoading?: boolean;
  isSuccess?: boolean;
  progressLabel?: string;
  successLabel?: string;
  disabledReason?: string;
}

export function ProgressActionButton({
  variant = "default",
  size = "default",
  isLoading = false,
  isSuccess = false,
  progressLabel = "Working...",
  successLabel = "Saved",
  disabledReason,
  disabled,
  className,
  children,
  ...props
}: ProgressActionButtonProps) {
  const isDisabled = Boolean(disabled || isLoading);
  const btn = (
    <button
      {...props}
      disabled={isDisabled}
      aria-disabled={isDisabled || undefined}
      title={isDisabled && disabledReason ? disabledReason : props.title}
      className={cn(
        buttonVariants({ variant, size }),
        "relative overflow-hidden",
        isSuccess && "animate-success-pulse",
        className
      )}
    >
      {isLoading && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-current/60 animate-pulse"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-2">
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{progressLabel}</span>
          </>
        ) : isSuccess ? (
          <>
            <Check className="h-4 w-4 animate-check-pop" aria-hidden="true" />
            <span>{successLabel}</span>
          </>
        ) : (
          children
        )}
      </span>
    </button>
  );

  if (disabled && !isLoading && disabledReason) {
    return (
      <Tooltip content={disabledReason}>
        <span className="inline-flex">{btn}</span>
      </Tooltip>
    );
  }

  return btn;
}

export interface SlidingTabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  icon?: ReactNode;
}

/**
 * SlidingPillTabs — gliding highlight pill with explicit check mark & crisp border on active tab.
 */
export function SlidingPillTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  showCheck = false,
  scrollable = false,
  size = "md",
  className,
}: {
  items: ReadonlyArray<SlidingTabItem<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  showCheck?: boolean;
  scrollable?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  }>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  });
  const [ready, setReady] = useState(false);

  const measure = useCallback(() => {
    const activeEl = tabRefs.current[value];
    const containerEl = containerRef.current;
    if (!activeEl || !containerEl) return;
    setIndicator({
      left: activeEl.offsetLeft,
      top: activeEl.offsetTop,
      width: activeEl.offsetWidth,
      height: activeEl.offsetHeight,
    });
    setReady(true);
  }, [value]);

  useEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => ro.disconnect();
  }, [measure, items.length]);

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    if (items.length === 0) return;
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIndex = (index + 1) % items.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = items.length - 1;
    }
    if (nextIndex === null) return;
    e.preventDefault();
    const targetItem = items[nextIndex];
    if (!targetItem) return;
    onChange(targetItem.id);
    tabRefs.current[targetItem.id]?.focus();
  };

  void scrollable;

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg bg-surface-elevated p-1 ring-1 ring-inset ring-border",
        className
      )}
    >
      {ready && indicator.width > 0 && (
        <span
          aria-hidden="true"
          style={{
            width: `${indicator.width}px`,
            height: `${indicator.height}px`,
            transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
          }}
          className="pointer-events-none absolute top-0 left-0 rounded-md bg-surface shadow-[0_1px_2px_var(--shadow-color-soft)] ring-1 ring-border-strong transition-[transform,width,height] duration-200 [transition-timing-function:var(--ease-out)]"
        />
      )}

      {items.map((item, idx) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
            className={cn(
              "relative z-10 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring cursor-pointer",
              size === "sm" ? "min-h-[34px] px-2.5 py-1 text-xs" : "min-h-[38px] px-3 py-1.5 text-xs",
              active
                ? "text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {active && showCheck && (
              <Check
                className="h-3.5 w-3.5 shrink-0 text-accent-indigo animate-check-pop"
                aria-hidden="true"
              />
            )}
            {item.icon}
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                  active
                    ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)]"
                    : "bg-surface text-muted-foreground"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * ExpandableSearchInput — smoothly expands the same input wrapper on focus or non-empty value.
 */
export function ExpandableSearchInput({
  value,
  onChange,
  onClear,
  placeholder,
  label = "Search",
  showLabel = false,
  inputRef,
  shortcutHint,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  placeholder: string;
  label?: string;
  showLabel?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
  shortcutHint?: string;
  className?: string;
}) {
  const inputId = useId();
  const [focused, setFocused] = useState(false);
  const isExpanded = focused || value.trim().length > 0;

  return (
    <div className={cn("space-y-1", className)}>
      <label
        htmlFor={inputId}
        className={
          showLabel
            ? "block text-xs font-medium text-muted-foreground"
            : "sr-only"
        }
      >
        {label}
      </label>
      <div
        className={cn(
          "relative transition-[width] duration-200 ease-out",
          isExpanded ? "w-full sm:w-88 md:w-96" : "w-full sm:w-64"
        )}
      >
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          enterKeyHint="search"
          value={value}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex h-10 w-full rounded-lg bg-surface-elevated pl-9 pr-14 text-sm text-foreground ring-1 ring-inset ring-border transition-[background-color,box-shadow] placeholder:text-muted-foreground focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        {value ? (
          <button
            type="button"
            onClick={onClear}
            aria-label={`Clear ${label.toLowerCase()}`}
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : shortcutHint ? (
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground"
          >
            {shortcutHint}
          </kbd>
        ) : null}
      </div>
    </div>
  );
}

/**
 * EmptyStateGuide — educational empty state telling teammates exactly what to do next.
 */
export function EmptyStateGuide({
  icon,
  title,
  description,
  tips,
  action,
  secondaryAction,
  className,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  tips?: string[];
  action?: ReactNode;
  secondaryAction?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-[10px] bg-surface px-6 py-14 text-center shadow-[0_1px_2px_var(--shadow-color-soft),0_6px_20px_var(--shadow-color-soft)] ring-1 ring-inset ring-border/70",
        className
      )}
    >
      <div className="mx-auto flex max-w-[54ch] flex-col items-center space-y-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-elevated text-accent-indigo ring-1 ring-border/70">
          {icon}
        </div>
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>

        {tips && tips.length > 0 && (
          <ul className="w-full space-y-1.5 rounded-lg bg-surface-elevated/80 px-4 py-3 text-left text-xs text-foreground-body ring-1 ring-border/60">
            {tips.map((tip) => (
              <li key={tip} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-indigo"
                />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        )}

        {(action || secondaryAction) && (
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {action}
            {secondaryAction}
          </div>
        )}
      </div>
    </div>
  );
}
