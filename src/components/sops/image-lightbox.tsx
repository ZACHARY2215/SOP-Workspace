"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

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

  // Fallback light-dismiss for browsers without <dialog closedby="any">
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
      className="m-auto max-h-[94dvh] max-w-[94vw] overflow-visible bg-transparent p-0 text-[#F5F5F5] outline-none"
    >
      {imageUrl && (
        <div className="relative flex flex-col items-center gap-3">
          <button
            ref={closeButtonRef}
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close image preview"
            className="self-end rounded-full border border-[#2A2A2A] bg-[#171717] p-2.5 text-[#A1A1AA] shadow-xl transition-colors hover:bg-[#242424] hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={caption || "Step visual full preview"}
            className="max-h-[82dvh] max-w-[90vw] rounded-2xl border border-[#2A2A2A] bg-[#0F0F0F] object-contain shadow-2xl"
          />

          {caption && (
            <p className="max-w-xl rounded-full border border-[#2A2A2A] bg-[#171717]/95 px-4 py-1.5 text-center text-xs text-[#A1A1AA]">
              {caption}
            </p>
          )}
        </div>
      )}
    </dialog>
  );
}
