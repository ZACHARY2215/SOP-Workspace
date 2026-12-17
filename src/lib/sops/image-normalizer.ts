"use client";

export interface NormalizedScreenshotResult {
  file: File;
  previewUrl: string;
  width: number;
  height: number;
  wasNormalized: boolean;
}

const TARGET_WIDTH = 1600;
const TARGET_HEIGHT = 900;

/**
 * Automatically normalizes any uploaded or pasted screenshot into a crisp 16:9
 * 1600x900 WebP studio frame without cropping any part of the original image.
 * Animated GIFs are preserved as-is.
 */
export async function normalizeSopScreenshot(
  file: File
): Promise<NormalizedScreenshotResult> {
  if (file.type === "image/gif") {
    return {
      file,
      previewUrl: URL.createObjectURL(file),
      width: 0,
      height: 0,
      wasNormalized: false,
    };
  }

  const rawUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image."));
      el.src = rawUrl;
    });

    const srcW = img.naturalWidth || TARGET_WIDTH;
    const srcH = img.naturalHeight || TARGET_HEIGHT;

    const canvas = document.createElement("canvas");
    canvas.width = TARGET_WIDTH;
    canvas.height = TARGET_HEIGHT;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        file,
        previewUrl: rawUrl,
        width: srcW,
        height: srcH,
        wasNormalized: false,
      };
    }

    // Cool Slate-Ink studio backdrop so portrait, mobile, or ultrawide captures sit cleanly
    ctx.fillStyle = "#12141B";
    ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);

    // Subtle radial depth behind screenshot without banding
    const grad = ctx.createRadialGradient(
      TARGET_WIDTH / 2,
      TARGET_HEIGHT / 2,
      120,
      TARGET_WIDTH / 2,
      TARGET_HEIGHT / 2,
      900
    );
    grad.addColorStop(0, "#191C26");
    grad.addColorStop(1, "#101218");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);

    const srcAspect = srcW / srcH;
    const targetAspect = TARGET_WIDTH / TARGET_HEIGHT;
    const near16x9 = Math.abs(srcAspect - targetAspect) < 0.08;
    const padding = near16x9 ? 16 : 44;

    const maxDrawW = TARGET_WIDTH - padding * 2;
    const maxDrawH = TARGET_HEIGHT - padding * 2;
    const scale = Math.min(maxDrawW / srcW, maxDrawH / srcH);
    const drawW = Math.round(srcW * scale);
    const drawH = Math.round(srcH * scale);
    const drawX = Math.round((TARGET_WIDTH - drawW) / 2);
    const drawY = Math.round((TARGET_HEIGHT - drawH) / 2);

    // Crisp drop shadow + 1px hairline border around the screenshot
    ctx.save();
    ctx.shadowColor = "rgba(4, 6, 12, 0.55)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = "#161822";
    ctx.fillRect(drawX, drawY, drawW, drawH);
    ctx.restore();

    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(drawX + 0.5, drawY + 0.5, drawW - 1, drawH - 1);

    const webpBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/webp", 0.9);
    });

    if (!webpBlob) {
      return {
        file,
        previewUrl: rawUrl,
        width: srcW,
        height: srcH,
        wasNormalized: false,
      };
    }

    URL.revokeObjectURL(rawUrl);

    const baseName = file.name.replace(/\.[^.]+$/, "") || "screenshot";
    const normalizedFile = new File([webpBlob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });

    return {
      file: normalizedFile,
      previewUrl: URL.createObjectURL(normalizedFile),
      width: TARGET_WIDTH,
      height: TARGET_HEIGHT,
      wasNormalized: true,
    };
  } catch {
    return {
      file,
      previewUrl: rawUrl,
      width: 0,
      height: 0,
      wasNormalized: false,
    };
  }
}
