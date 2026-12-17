"use client";

import { useEffect, useRef, useState } from "react";
import { PlayCircle, X } from "lucide-react";
import { TOUR_CHAPTERS, TOUR_DURATION_SECONDS } from "@/lib/tour/chapters";
import { cn } from "@/lib/utils";

interface TourVideoModalProps {
  open: boolean;
  onClose: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export function TourVideoModal({ open, onClose }: TourVideoModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setCurrentTime(0);
      dialog.showModal();
      const video = videoRef.current;
      if (video) {
        video.currentTime = 0;
        void video.play().catch(() => {
          // Browser may block autoplay with audio; user can press play directly
        });
      }
    } else if (!open && dialog.open) {
      videoRef.current?.pause();
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    videoRef.current?.pause();
    onClose();
  };

  const handleJumpChapter = (startSeconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = startSeconds;
    setCurrentTime(startSeconds);
    void video.play().catch(() => {});
  };

  const activeChapterIdx = TOUR_CHAPTERS.reduce((best, ch, idx) => {
    if (currentTime >= ch.startSeconds) return idx;
    return best;
  }, 0);

  return (
    <dialog
      ref={dialogRef}
      aria-label="SOP Workspace 2-Minute Product Tour"
      onClose={handleClose}
      {...({ closedby: "any" } as Record<string, string>)}
      className="mx-auto my-auto w-[calc(100%-2rem)] max-w-4xl overflow-hidden rounded-[12px] bg-surface p-0 text-foreground shadow-[0_24px_64px_var(--shadow-color-strong)] ring-1 ring-border"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border/80 bg-surface-elevated/70 px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <PlayCircle
            className="h-4 w-4 shrink-0 text-accent-indigo"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-foreground">
              SOP Workspace Tour ({formatClock(TOUR_DURATION_SECONDS)})
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              Friendly walkthrough of every feature for your team
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClose}
          aria-label="Close product tour"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="bg-[#07080D]">
        <video
          ref={videoRef}
          controls
          preload="metadata"
          playsInline
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          src="/tour/sop-workspace-tour.mp4"
          className="aspect-video w-full bg-[#07080D]"
        />
      </div>

      <div className="space-y-2.5 border-t border-border/80 bg-surface p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
          Jump to Chapter
        </p>
        <div className="flex flex-wrap gap-1.5">
          {TOUR_CHAPTERS.map((chapter, idx) => {
            const isActive = idx === activeChapterIdx;
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => handleJumpChapter(chapter.startSeconds)}
                className={cn(
                  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                  isActive
                    ? "bg-accent-indigo text-white"
                    : "bg-surface-elevated text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                )}
              >
                <span className="font-mono text-[11px] opacity-80 tabular-nums">
                  {formatClock(chapter.startSeconds)}
                </span>
                <span>{chapter.title}</span>
              </button>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}
