"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { StorageImage } from "@/components/ui/storage-image";

interface ImageLightboxProps {
  imageUrl: string | null;
  caption?: string;
  onClose: () => void;
}

export function ImageLightbox({
  imageUrl,
  caption,
  onClose,
}: ImageLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const isOpen = Boolean(imageUrl);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
      closeButtonRef.current?.focus();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event)) {
        onClose();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={caption ? `Full preview: ${caption}` : "Full step image preview"}
      onClose={onClose}
      {...({ closedby: "any" } as Record<string, string>)}
      className="m-auto max-h-[94svh] max-w-[94vw] overflow-visible bg-transparent p-0 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {imageUrl && (
        <div className="relative flex flex-col items-center gap-3">
          <button
            ref={closeButtonRef}
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close image preview"
            className="self-end rounded-md bg-surface p-2 text-muted-foreground shadow-[0_6px_20px_var(--shadow-color-strong)] ring-1 ring-border transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          <StorageImage
            src={imageUrl}
            alt={caption || "Step visual full preview"}
            width={1600}
            height={900}
            sizes="90vw"
            priority
            className="h-auto w-auto max-h-[82svh] max-w-[90vw] rounded-[10px] bg-background object-contain shadow-[0_18px_48px_var(--shadow-color-strong)]"
          />

          {caption && (
            <p className="max-w-xl rounded-md bg-surface px-4 py-1.5 text-center text-xs font-medium text-muted-foreground shadow-[0_4px_14px_var(--shadow-color-strong)]">
              {caption}
            </p>
          )}
        </div>
      )}
    </dialog>
  );
}
