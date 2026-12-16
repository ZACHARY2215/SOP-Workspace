"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Triggers a short, compositor-safe horizontal shake animation on invalid submit
 * or server validation failure, safely resetting on repeated submissions.
 */
export function useErrorShake(durationMs = 420) {
  const [isShaking, setIsShaking] = useState(false);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const triggerShake = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);

    setIsShaking(false);
    rafRef.current = window.requestAnimationFrame(() => {
      setIsShaking(true);
      timerRef.current = window.setTimeout(() => {
        setIsShaking(false);
      }, durationMs);
    });
  }, [durationMs]);

  return { isShaking, triggerShake };
}
