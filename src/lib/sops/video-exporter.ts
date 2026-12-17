"use client";

import type { StepCalloutBox } from "@/lib/types/database";

export interface WalkthroughVideoStep {
  title: string;
  caption: string;
  imageUrl: string | null;
  imageHint?: string | null;
  calloutBox?: StepCalloutBox | null;
}

const WIDTH = 1280;
const HEIGHT = 720;
const FPS = 30;

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

async function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function waitFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, Math.round(1000 / FPS));
  });
}

/**
 * Renders an animated 1280x720 WebM walkthrough video with Ken Burns zoom,
 * pulsing spotlight callout highlights, and synchronized bottom captions.
 */
export async function exportSopWalkthroughVideo(params: {
  title: string;
  categoryName: string;
  steps: WalkthroughVideoStep[];
  onProgress?: (ratio: number, label: string) => void;
}): Promise<void> {
  if (typeof MediaRecorder === "undefined") {
    throw new Error(
      "This browser does not support WebM recording. Watch interactively using Play Walkthrough instead."
    );
  }

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize video canvas.");
  }

  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : "video/webm";

  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 3_000_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  params.onProgress?.(0.05, "Loading screenshots...");
  const loadedImages = await Promise.all(
    params.steps.map((step) =>
      step.imageUrl ? loadImage(step.imageUrl) : Promise.resolve(null)
    )
  );

  const stepFrameCounts = params.steps.map((s) => {
    const words = s.caption.split(/\s+/).filter(Boolean).length;
    const secs = Math.min(8, Math.max(4.5, words / 2.4 + 2));
    return Math.round(secs * FPS);
  });

  const introFrames = Math.round(2.0 * FPS);
  const outroFrames = Math.round(1.6 * FPS);
  const totalFrames =
    introFrames +
    stepFrameCounts.reduce((a, b) => a + b, 0) +
    outroFrames;

  let renderedFrames = 0;

  recorder.start(250);

  // Intro Slide
  for (let f = 0; f < introFrames; f++) {
    const t = f / introFrames;
    ctx.fillStyle = "#0D0E12";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const alpha = Math.min(1, t * 2.5);
    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.fillStyle = "#6C72FF";
    ctx.font = "600 16px Inter, system-ui, sans-serif";
    ctx.fillText(
      `SOP WORKSPACE  ·  ${params.categoryName.toUpperCase()}`,
      88,
      240
    );

    ctx.fillStyle = "#F4F5F8";
    ctx.font = "700 46px Inter, system-ui, sans-serif";
    const titleLines = wrapLines(ctx, params.title, WIDTH - 176, 3);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, 88, 305 + idx * 58);
    });

    ctx.fillStyle = "#9BA1B2";
    ctx.font = "500 22px Inter, system-ui, sans-serif";
    ctx.fillText(
      `${params.steps.length} Guided ${
        params.steps.length === 1 ? "Step" : "Steps"
      }  ·  Walkthrough Overview`,
      88,
      305 + titleLines.length * 58 + 36
    );
    ctx.restore();

    renderedFrames++;
    if (f % 6 === 0) {
      params.onProgress?.(renderedFrames / totalFrames, "Recording intro...");
    }
    await waitFrame();
  }

  // Step Slides
  for (let idx = 0; idx < params.steps.length; idx++) {
    const step = params.steps[idx];
    const img = loadedImages[idx];
    const frames = stepFrameCounts[idx];

    for (let f = 0; f < frames; f++) {
      const progress = f / Math.max(1, frames - 1);
      ctx.fillStyle = "#0D0E12";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Top Header Strip
      ctx.fillStyle = "#161822";
      ctx.fillRect(0, 0, WIDTH, 68);
      ctx.fillStyle = "#2A2F3F";
      ctx.fillRect(0, 67, WIDTH, 1);

      // Step Pill
      ctx.fillStyle = "rgba(108, 114, 255, 0.2)";
      drawRoundedRect(ctx, 48, 18, 128, 32, 8);
      ctx.fill();
      ctx.fillStyle = "#9EA4FF";
      ctx.font = "600 15px Inter, system-ui, sans-serif";
      ctx.fillText(`Step ${idx + 1} of ${params.steps.length}`, 66, 39);

      // Step Title
      ctx.fillStyle = "#F4F5F8";
      ctx.font = "600 22px Inter, system-ui, sans-serif";
      const headerTitle =
        step.title.length > 62 ? `${step.title.slice(0, 60)}…` : step.title;
      ctx.fillText(headerTitle, 194, 41);

      // Main Visual Stage
      const stageX = 64;
      const stageY = 88;
      const stageW = WIDTH - 128;
      const stageH = 492;

      ctx.fillStyle = "#14161F";
      drawRoundedRect(ctx, stageX, stageY, stageW, stageH, 12);
      ctx.fill();

      if (img) {
        const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        const stageAspect = stageW / stageH;
        const baseScale =
          imgAspect > stageAspect
            ? stageW / img.naturalWidth
            : stageH / img.naturalHeight;
        const drawW = img.naturalWidth * baseScale;
        const drawH = img.naturalHeight * baseScale;
        const baseX = stageX + (stageW - drawW) / 2;
        const baseY = stageY + (stageH - drawH) / 2;

        // Subtle Ken Burns 1.00 -> 1.025
        const zoom = 1 + progress * 0.025;
        ctx.save();
        drawRoundedRect(ctx, stageX, stageY, stageW, stageH, 12);
        ctx.clip();
        ctx.translate(stageX + stageW / 2, stageY + stageH / 2);
        ctx.scale(zoom, zoom);
        ctx.translate(-(stageX + stageW / 2), -(stageY + stageH / 2));
        ctx.drawImage(img, baseX, baseY, drawW, drawH);

        // Pulsing Spotlight Callout Box
        if (step.calloutBox) {
          const pulse = 0.5 + 0.5 * Math.sin(progress * Math.PI * 6);
          const bx = baseX + step.calloutBox.x * drawW;
          const by = baseY + step.calloutBox.y * drawH;
          const bw = Math.max(24, step.calloutBox.w * drawW);
          const bh = Math.max(24, step.calloutBox.h * drawH);

          ctx.fillStyle = `rgba(108, 114, 255, ${0.12 + pulse * 0.1})`;
          drawRoundedRect(ctx, bx, by, bw, bh, 8);
          ctx.fill();

          ctx.strokeStyle = "#6C72FF";
          ctx.lineWidth = 3;
          drawRoundedRect(ctx, bx, by, bw, bh, 8);
          ctx.stroke();

          if (step.calloutBox.label) {
            ctx.font = "600 14px Inter, system-ui, sans-serif";
            const labelW = ctx.measureText(step.calloutBox.label).width + 20;
            const ly = Math.max(stageY + 8, by - 32);
            ctx.fillStyle = "#6C72FF";
            drawRoundedRect(ctx, bx, ly, labelW, 26, 6);
            ctx.fill();
            ctx.fillStyle = "#FFFFFF";
            ctx.fillText(step.calloutBox.label, bx + 10, ly + 18);
          }
        }
        ctx.restore();
      } else {
        ctx.fillStyle = "#9BA1B2";
        ctx.font = "500 20px Inter, system-ui, sans-serif";
        const hintLines = wrapLines(
          ctx,
          step.imageHint || step.title,
          stageW - 120,
          3
        );
        hintLines.forEach((line, lIdx) => {
          const w = ctx.measureText(line).width;
          ctx.fillText(line, stageX + (stageW - w) / 2, stageY + 230 + lIdx * 32);
        });
      }

      // Bottom Caption Strip
      ctx.fillStyle = "#161822";
      drawRoundedRect(ctx, 48, 594, WIDTH - 96, 98, 10);
      ctx.fill();
      ctx.strokeStyle = "#2A2F3F";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = "#F4F5F8";
      ctx.font = "500 20px Inter, system-ui, sans-serif";
      const captionLines = wrapLines(
        ctx,
        step.caption || step.title,
        WIDTH - 144,
        2
      );
      captionLines.forEach((line, cIdx) => {
        ctx.fillText(line, 72, 634 + cIdx * 30);
      });

      // Step Progress Bar along bottom edge
      ctx.fillStyle = "#6C72FF";
      ctx.fillRect(
        0,
        HEIGHT - 4,
        WIDTH * ((idx + progress) / params.steps.length),
        4
      );

      renderedFrames++;
      if (f % 10 === 0) {
        params.onProgress?.(
          renderedFrames / totalFrames,
          `Rendering step ${idx + 1} of ${params.steps.length}...`
        );
      }
      await waitFrame();
    }
  }

  // Outro Slide
  for (let f = 0; f < outroFrames; f++) {
    ctx.fillStyle = "#0D0E12";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.fillStyle = "#34D399";
    ctx.font = "600 18px Inter, system-ui, sans-serif";
    ctx.fillText("WALKTHROUGH COMPLETE", 88, 290);

    ctx.fillStyle = "#F4F5F8";
    ctx.font = "700 38px Inter, system-ui, sans-serif";
    ctx.fillText("Next: Complete the Knowledge Check", 88, 345);

    ctx.fillStyle = "#9BA1B2";
    ctx.font = "500 20px Inter, system-ui, sans-serif";
    ctx.fillText(params.title, 88, 392);

    renderedFrames++;
    if (f % 6 === 0) {
      params.onProgress?.(renderedFrames / totalFrames, "Finalizing video...");
    }
    await waitFrame();
  }

  const blob = await new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
    recorder.stop();
  });

  stream.getTracks().forEach((t) => t.stop());

  const url = URL.createObjectURL(blob);
  const slug =
    params.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "sop";

  const link = document.createElement("a");
  link.href = url;
  link.download = `${slug}-walkthrough.webm`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  params.onProgress?.(1, "Complete");
}
