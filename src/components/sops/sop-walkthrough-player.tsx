"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Loader2,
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
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportLabel, setExportLabel] = useState("");
  const timerRef = useRef<number | null>(null);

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
    const estimatedMs = Math.min(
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
      // Safety fallback if browser speech synthesis hangs silently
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

  const handleTogglePlay = () => {
    if (!isPlaying && currentIndex >= playableSteps.length - 1) {
      setCurrentIndex(0);
    }
    setIsPlaying((prev) => !prev);
  };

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

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 pb-24 sm:px-8 space-y-5">
      <div className="overflow-hidden rounded-[12px] bg-[#0D0E12] text-[#F4F5F8] shadow-[0_12px_36px_var(--shadow-color-strong)] ring-1 ring-border">
        {/* Top Bar inside Player */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#14161E] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="shrink-0 rounded bg-accent-indigo/20 px-2 py-0.5 font-mono text-xs font-semibold text-[#9EA4FF]">
              Step {currentIndex + 1} / {playableSteps.length}
            </span>
            <h2 className="truncate text-sm font-semibold text-white">
              {currentStep.title}
            </h2>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isExporting}
            onClick={() => void handleDownloadVideo()}
            className="h-8 text-xs"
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
                <span>Download Video (.webm)</span>
              </>
            )}
          </Button>
        </div>

        {/* 16:9 Stage with Subtle Motion + Spotlight Highlight */}
        <div className="relative aspect-video w-full overflow-hidden bg-[#0D0E12]">
          {currentStep.signed_image_url ? (
            <StorageImage
              key={currentStep.id}
              src={currentStep.signed_image_url}
              alt={currentStep.title}
              width={1600}
              height={900}
              sizes="(max-width: 768px) 100vw, 896px"
              priority
              className={cn(
                "h-full w-full object-contain transition-transform duration-[4500ms] ease-out",
                isPlaying ? "scale-[1.03]" : "scale-100"
              )}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-8 text-center space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#9EA4FF]">
                Step {currentIndex + 1}
              </p>
              <p className="max-w-lg text-lg font-semibold text-white">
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
              className="pointer-events-none absolute rounded-md border-2 border-accent-indigo bg-accent-indigo/15 shadow-[0_0_0_9999px_rgba(8,10,18,0.42)] transition-[transform,opacity] duration-200 [transition-timing-function:var(--ease-out)]"
              style={{
                left: `${currentStep.callout_box.x * 100}%`,
                top: `${currentStep.callout_box.y * 100}%`,
                width: `${currentStep.callout_box.w * 100}%`,
                height: `${currentStep.callout_box.h * 100}%`,
              }}
            >
              {currentStep.callout_box.label && (
                <span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-accent-indigo px-2 py-0.5 text-[11px] font-semibold text-primary-foreground shadow">
                  {currentStep.callout_box.label}
                </span>
              )}
            </div>
          )}

          {/* Synchronized Bottom Caption Strip */}
          <div className="eased-scrim-bottom pointer-events-none absolute inset-x-0 bottom-0 px-6 pb-4 pt-12">
            <p className="mx-auto max-w-2xl rounded-lg bg-[#0D0E12]/85 px-4 py-2.5 text-center text-sm leading-snug text-white ring-1 ring-white/10">
              {currentStep.caption}
            </p>
          </div>
        </div>

        {/* Interactive Scrubber & Transport Controls */}
        <div className="space-y-3 border-t border-white/10 bg-[#14161E] px-4 py-3.5">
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
                      ? "bg-[#9EA4FF]"
                      : "bg-white/15 hover:bg-white/30"
                )}
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleTogglePlay}
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {currentIndex >= playableSteps.length - 1
                        ? "Replay Walkthrough"
                        : "Play Voice-Over Walkthrough"}
                    </span>
                  </>
                )}
              </Button>

              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                aria-label="Previous step"
                className="rounded-md p-2 text-zinc-300 transition-colors hover:bg-white/10 disabled:opacity-30 cursor-pointer"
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
                className="rounded-md p-2 text-zinc-300 transition-colors hover:bg-white/10 disabled:opacity-30 cursor-pointer"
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
                className="rounded-md p-2 text-zinc-300 transition-colors hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMuted((prev) => !prev)}
                aria-label={isMuted ? "Unmute voice-over" : "Mute voice-over"}
                className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/15 cursor-pointer"
              >
                {isMuted ? (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isMuted ? "Muted" : "Voice On"}</span>
              </button>

              <div className="flex items-center rounded-md bg-white/10 p-0.5 text-[11px] font-mono">
                {[0.9, 1, 1.25, 1.5].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setPlaybackRate(rate)}
                    className={cn(
                      "rounded px-2 py-1 transition-colors cursor-pointer",
                      playbackRate === rate
                        ? "bg-accent-indigo text-white"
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
