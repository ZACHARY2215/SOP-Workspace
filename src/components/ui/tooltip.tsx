"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

interface TooltipProps {
  content: string;
  side?: "top" | "bottom";
  children: React.ReactNode;
  className?: string;
}

const VIEWPORT_PADDING = 12;

export function Tooltip({
  content,
  side = "top",
  children,
  className,
}: TooltipProps) {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    resolvedSide: "top" | "bottom";
    visible: boolean;
  }>({
    top: 0,
    left: 0,
    resolvedSide: side,
    visible: false,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const tipEl = tipRef.current;
    if (!triggerEl || !tipEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const tipRect = tipEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const rawLeft = triggerRect.left + triggerRect.width / 2 - tipRect.width / 2;
    const maxLeft = Math.max(
      VIEWPORT_PADDING,
      vw - tipRect.width - VIEWPORT_PADDING
    );
    const left = Math.min(Math.max(VIEWPORT_PADDING, rawLeft), maxLeft);

    const gap = 8;
    const topAbove = triggerRect.top - tipRect.height - gap;
    const topBelow = triggerRect.bottom + gap;

    let resolvedSide: "top" | "bottom" = side;
    let top = side === "top" ? topAbove : topBelow;
    if (side === "top" && topAbove < VIEWPORT_PADDING) {
      top = topBelow;
      resolvedSide = "bottom";
    } else if (
      side === "bottom" &&
      topBelow + tipRect.height > vh - VIEWPORT_PADDING
    ) {
      top = Math.max(VIEWPORT_PADDING, topAbove);
      resolvedSide = "top";
    }

    setCoords({
      top: Math.round(top),
      left: Math.round(left),
      resolvedSide,
      visible: true,
    });
  }, [side]);

  useEffect(() => {
    if (!open) {
      setCoords((prev) => ({ ...prev, visible: false }));
      return;
    }

    const raf = window.requestAnimationFrame(updatePosition);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition, content]);

  return (
    <span
      ref={triggerRef}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocusCapture={() => setOpen(true)}
      onBlurCapture={() => setOpen(false)}
      className={cn("relative inline-flex", className)}
    >
      <span
        aria-describedby={open ? tooltipId : undefined}
        className="inline-flex"
      >
        {children}
      </span>

      {mounted &&
        open &&
        createPortal(
          <span
            ref={tipRef}
            id={tooltipId}
            role="tooltip"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
            }}
            className={cn(
              "pointer-events-none fixed z-50 max-w-[240px] whitespace-normal rounded-md bg-surface-elevated px-2.5 py-1.5 text-center text-[11px] font-medium leading-snug text-foreground ring-1 ring-border-strong shadow-[0_6px_18px_var(--shadow-color-strong)] transition-[opacity,transform] duration-150 [transition-timing-function:var(--ease-out)]",
              coords.resolvedSide === "top" ? "origin-bottom" : "origin-top",
              coords.visible ? "opacity-100 scale-100" : "opacity-0 scale-[0.96]"
            )}
          >
            {content}
          </span>,
          document.body
        )}
    </span>
  );
}
