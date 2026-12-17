"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Captions,
  Download,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StorageImage } from "@/components/ui/storage-image";
import type { LoadedSop } from "@/lib/sops/queries";
import { stripHtmlToPlainText } from "@/lib/sops/rich-text";
import { exportSopWalkthroughVideo } from "@/lib/sops/video-exporter";
import { cn } from "@/lib/utils";

interface SopWalkthroughPlayerProps {
  sop: LoadedSop;
}

export function SopWalkthroughPlayer({ sop }: SopWalkthroughPlayerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportLabel, setExportLabel] = useState("");
  const timerRef = useRef<number | null>(null);
  const playerRef = useRef<HTMLDivElement>(null);

  const playableSteps = useMemo(
    () =>
      sop.steps.map((step) => {
        const plainDesc = stripHtmlToPlainText(step.description);
        const script =
          step.narration_script?.trim() ||
          `${step.title}. ${plainDesc}`.trim();
        return {
          ...step,
          caption: script,
        };
      }),
    [sop.steps]
  );

  const currentStep = playableSteps[currentIndex];
  const isExpanded = isFullscreen || isTheaterMode;

  const stopSpeechAndTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    return () => {
      stopSpeechAndTimers();
    };
  }, [stopSpeechAndTimers]);

  // Sync native browser Fullscreen state
  useEffect(() => {
    const handleFsChange = () => {
      const fsEl =
        document.fullscreenElement ??
        (document as Document & { webkitFullscreenElement?: Element | null })
          .webkitFullscreenElement ??
        null;
      setIsFullscreen(Boolean(fsEl && fsEl === playerRef.current));
    };

    document.addEventListener("fullscreenchange", handleFsChange);
    document.addEventListener("webkitfullscreenchange", handleFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
      document.removeEventListener("webkitfullscreenchange", handleFsChange);
    };
  }, []);

  // Lock body scroll in theater fallback mode
  useEffect(() => {
    if (!isTheaterMode) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isTheaterMode]);

  useEffect(() => {
    stopSpeechAndTimers();
    if (!isPlaying || !currentStep) return;

    const advanceToNext = () => {
      setCurrentIndex((prev) => {
        if (prev >= playableSteps.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    };

    const spokenText = currentStep.caption;
    const estimatedMs =
      Math.min(
        11000,
        Math.max(4000, (spokenText.split(/\s+/).length / 2.3) * 1000 + 1400)
      ) / playbackRate;

    if (
      !isMuted &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.rate = playbackRate;
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find(
          (v) =>
            v.lang.startsWith("en") &&
            /natural|neural|google|samantha|aria|guy/i.test(v.name)
        ) ?? voices.find((v) => v.lang.startsWith("en"));
      if (preferredVoice) utterance.voice = preferredVoice;

      utterance.onend = () => {
        timerRef.current = window.setTimeout(advanceToNext, 650);
      };
      utterance.onerror = () => {
        timerRef.current = window.setTimeout(advanceToNext, estimatedMs);
      };

      window.speechSynthesis.speak(utterance);
      timerRef.current = window.setTimeout(
        advanceToNext,
        Math.max(estimatedMs + 3000, 12000)
      );
    } else {
      timerRef.current = window.setTimeout(advanceToNext, estimatedMs);
    }

    return () => {
      stopSpeechAndTimers();
    };
  }, [
    currentIndex,
    currentStep,
    isMuted,
    isPlaying,
    playableSteps.length,
    playbackRate,
    stopSpeechAndTimers,
  ]);

  const handleTogglePlay = useCallback(() => {
    if (!isPlaying && currentIndex >= playableSteps.length - 1) {
      setCurrentIndex(0);
    }
    setIsPlaying((prev) => !prev);
  }, [currentIndex, isPlaying, playableSteps.length]);

  const handleToggleFullscreen = useCallback(async () => {
    const el = playerRef.current as
      | (HTMLDivElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        })
      | null;
    if (!el) return;

    const docWithWebkit = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
      webkitFullscreenElement?: Element | null;
    };

    const currentFs =
      document.fullscreenElement ?? docWithWebkit.webkitFullscreenElement;

    if (currentFs === el) {
      if (document.exitFullscreen) {
        await document.exitFullscreen().catch(() => {});
      } else if (docWithWebkit.webkitExitFullscreen) {
        await Promise.resolve(docWithWebkit.webkitExitFullscreen());
      }
      setIsFullscreen(false);
      return;
    }

    if (isTheaterMode) {
      setIsTheaterMode(false);
      return;
    }

    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
        return;
      }
      if (el.webkitRequestFullscreen) {
        await Promise.resolve(el.webkitRequestFullscreen());
        return;
      }
    } catch {
      // Fallback cleanly to full-viewport Theater Mode (e.g. iOS Safari)
    }

    setIsTheaterMode(true);
  }, [isTheaterMode]);

  // Player keyboard controls when focused or expanded
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const inPlayer = Boolean(
        playerRef.current && activeEl && playerRef.current.contains(activeEl)
      );
      if (!isExpanded && !inPlayer) return;

      const tag = activeEl?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || activeEl?.isContentEditable) {
        return;
      }

      if (event.key === " ") {
        event.preventDefault();
        handleTogglePlay();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setCurrentIndex((prev) => Math.max(0, prev - 1));
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setCurrentIndex((prev) =>
          Math.min(playableSteps.length - 1, prev + 1)
        );
      } else if (event.key === "m" || event.key === "M") {
        event.preventDefault();
        setIsMuted((prev) => !prev);
      } else if (event.key === "c" || event.key === "C") {
        event.preventDefault();
        setShowCaptions((prev) => !prev);
      } else if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        void handleToggleFullscreen();
      } else if (event.key === "Escape" && isTheaterMode) {
        event.preventDefault();
        setIsTheaterMode(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    handleToggleFullscreen,
    handleTogglePlay,
    isExpanded,
    isTheaterMode,
    playableSteps.length,
  ]);

  const handleDownloadVideo = async () => {
    if (isExporting) return;
    setIsPlaying(false);
    stopSpeechAndTimers();
    setIsExporting(true);
    setExportProgress(0.05);
    setExportLabel("Preparing slides...");

    try {
      await exportSopWalkthroughVideo({
        title: sop.title,
        categoryName: sop.category_name,
        steps: playableSteps.map((s) => ({
          title: s.title,
          caption: s.caption,
          imageUrl: s.signed_image_url,
          imageHint: s.image_hint,
          calloutBox: s.callout_box,
        })),
        onProgress: (ratio, label) => {
          setExportProgress(ratio);
          setExportLabel(label);
        },
      });
      toast.success("Downloaded walkthrough video (.webm)");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Unable to export video in this browser."
      );
    } finally {
      setIsExporting(false);
      setExportProgress(0);
      setExportLabel("");
    }
  };

  if (!currentStep) return null;

  const isTopEdgeCallout = Boolean(
    currentStep.callout_box && currentStep.callout_box.y < 0.14
  );

  return (
    <div className="w-full max-w-3xl space-y-4">
      <div
        ref={playerRef}
        tabIndex={0}
        className={cn(
          "overflow-hidden bg-[#0B0B10] text-[#F5F5FA] ring-1 ring-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isTheaterMode
            ? "fixed inset-0 z-[80] flex flex-col justify-between pb-[env(safe-area-inset-bottom)]"
            : isFullscreen
              ? "flex h-full w-full flex-col justify-between"
              : "rounded-[12px] shadow-[0_12px_36px_var(--shadow-color-strong)]"
        )}
      >
        {/* Top Bar inside Player */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#13131C] px-3 py-2.5 sm:px-4 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="shrink-0 rounded bg-[var(--accent-indigo)]/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#DDD6FE]">
              Step {currentIndex + 1}/{playableSteps.length}
            </span>
            <h2 className="min-w-0 truncate text-xs font-semibold text-white sm:text-sm">
              {currentStep.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isExporting}
              onClick={() => void handleDownloadVideo()}
              className="h-8 px-2.5 text-xs"
            >
              {isExporting ? (
                <>
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>
                    {exportLabel ||
                      `Exporting ${Math.round(exportProgress * 100)}%`}
                  </span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Download Video (.webm)</span>
                  <span className="sm:hidden">Export</span>
                </>
              )}
            </Button>

            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              aria-label={
                isExpanded ? "Exit fullscreen view" : "Enter fullscreen view"
              }
              title={isExpanded ? "Exit fullscreen (F)" : "Fullscreen (F)"}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white/10 text-zinc-200 transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              {isExpanded ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* 16:9 Stage with Unobstructed Spotlight Highlight */}
        <div
          className={cn(
            "relative bg-[#0B0B10]",
            isExpanded
              ? "flex min-h-0 flex-1 items-center justify-center p-2 sm:p-4"
              : "w-full"
          )}
        >
          <div
            className={cn(
              "relative aspect-video overflow-hidden bg-[#0B0B10]",
              isExpanded ? "max-h-full w-full max-w-[1440px]" : "w-full"
            )}
          >
            {currentStep.signed_image_url ? (
              <StorageImage
                key={currentStep.id}
                src={currentStep.signed_image_url}
                alt={currentStep.title}
                width={1600}
                height={900}
                sizes={isExpanded ? "100vw" : "(max-width: 768px) 100vw, 768px"}
                priority
                className={cn(
                  "h-full w-full object-contain transition-transform duration-[4500ms] ease-out",
                  isPlaying ? "scale-[1.03]" : "scale-100"
                )}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#DDD6FE]">
                  Step {currentIndex + 1}
                </p>
                <p className="max-w-lg text-base font-semibold text-white sm:text-lg">
                  {currentStep.title}
                </p>
                {currentStep.image_hint && (
                  <p className="max-w-md text-xs text-zinc-400">
                    Visual placeholder: {currentStep.image_hint}
                  </p>
                )}
              </div>
            )}

            {/* Animated Spotlight Box */}
            {currentStep.callout_box && currentStep.signed_image_url && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute rounded-md border-2 border-accent-indigo bg-accent-indigo/15 shadow-[0_0_0_9999px_rgba(8,10,18,0.45)] transition-[transform,opacity] duration-200 [transition-timing-function:var(--ease-out)]"
                style={{
                  left: `${currentStep.callout_box.x * 100}%`,
                  top: `${currentStep.callout_box.y * 100}%`,
                  width: `${currentStep.callout_box.w * 100}%`,
                  height: `${currentStep.callout_box.h * 100}%`,
                }}
              >
                {currentStep.callout_box.label && (
                  <span
                    className={cn(
                      "absolute left-0 whitespace-nowrap rounded bg-accent-indigo px-2 py-0.5 text-[11px] font-semibold text-primary-foreground shadow",
                      isTopEdgeCallout ? "top-1 left-1" : "-top-6"
                    )}
                  >
                    {currentStep.callout_box.label}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Dedicated Caption Strip Below Video Stage (Never Covers Annotations) */}
        {showCaptions && (
          <div className="border-t border-white/10 bg-[#101018] px-3.5 py-2.5 sm:px-5 sm:py-3">
            <p className="mx-auto max-w-[65ch] text-center text-xs leading-relaxed text-[#E2E2EC] sm:text-sm">
              {currentStep.caption}
            </p>
          </div>
        )}

        {/* Interactive Scrubber & Mobile-Responsive Transport Controls */}
        <div className="space-y-3 border-t border-white/10 bg-[#13131C] px-3 py-3 sm:px-4 sm:py-3.5">
          {/* Step Segment Bar */}
          <div className="flex items-center gap-1.5">
            {playableSteps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Jump to Step ${idx + 1}: ${s.title}`}
                onClick={() => setCurrentIndex(idx)}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors cursor-pointer",
                  idx < currentIndex
                    ? "bg-accent-indigo"
                    : idx === currentIndex
                      ? "bg-[#DDD6FE]"
                      : "bg-white/15 hover:bg-white/30"
                )}
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleTogglePlay}
                className="min-h-[36px]"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">
                      {currentIndex >= playableSteps.length - 1
                        ? "Replay Walkthrough"
                        : "Play Voice-Over"}
                    </span>
                    <span className="sm:hidden">
                      {currentIndex >= playableSteps.length - 1
                        ? "Replay"
                        : "Play"}
                    </span>
                  </>
                )}
              </Button>

              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                aria-label="Previous step"
                className="flex h-9 w-9 items-center justify-center rounded-md text-zinc-300 transition-colors hover:bg-white/10 disabled:opacity-30 cursor-pointer"
              >
                <SkipBack className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={currentIndex >= playableSteps.length - 1}
                onClick={() =>
                  setCurrentIndex((prev) =>
                    Math.min(playableSteps.length - 1, prev + 1)
                  )
                }
                aria-label="Next step"
                className="flex h-9 w-9 items-center justify-center rounded-md text-zinc-300 transition-colors hover:bg-white/10 disabled:opacity-30 cursor-pointer"
              >
                <SkipForward className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setCurrentIndex(0);
                  setIsPlaying(true);
                }}
                aria-label="Restart from step 1"
                className="flex h-9 w-9 items-center justify-center rounded-md text-zinc-300 transition-colors hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowCaptions((prev) => !prev)}
                aria-pressed={showCaptions}
                aria-label={showCaptions ? "Hide captions" : "Show captions"}
                title="Toggle captions (C)"
                className={cn(
                  "inline-flex min-h-[36px] items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  showCaptions
                    ? "bg-[var(--indigo-badge-bg)] text-[#DDD6FE]"
                    : "bg-white/10 text-zinc-300 hover:bg-white/15"
                )}
              >
                <Captions className="h-3.5 w-3.5" aria-hidden="true" />
                <span>CC</span>
              </button>

              <button
                type="button"
                onClick={() => setIsMuted((prev) => !prev)}
                aria-pressed={isMuted}
                aria-label={isMuted ? "Unmute voice-over" : "Mute voice-over"}
                title="Toggle mute (M)"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/15 cursor-pointer"
              >
                {isMuted ? (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {isMuted ? "Muted" : "Voice On"}
                </span>
              </button>

              <div className="flex items-center rounded-md bg-white/10 p-0.5 text-[11px] font-mono">
                {[0.9, 1, 1.25, 1.5].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setPlaybackRate(rate)}
                    className={cn(
                      "rounded px-1.5 py-1.5 transition-colors sm:px-2 cursor-pointer",
                      playbackRate === rate
                        ? "bg-accent-indigo text-primary-foreground font-semibold"
                        : "text-zinc-300 hover:text-white"
                    )}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
