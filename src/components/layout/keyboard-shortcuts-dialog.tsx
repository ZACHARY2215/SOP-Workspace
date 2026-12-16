"use client";

import { useEffect, useId, useRef } from "react";
import { Keyboard, X } from "lucide-react";
import { usePlatformShortcut } from "@/lib/hooks/use-platform-shortcut";

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
}

export function KeyboardShortcutsDialog({
  open,
  onClose,
}: KeyboardShortcutsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { isMac, formatShortcut } = usePlatformShortcut();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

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

  const sections = [
    {
      heading: "Global",
      items: [
        { label: "Open quick jump palette", keys: [formatShortcut("K")] },
        { label: "Show keyboard shortcuts", keys: ["?"] },
        { label: "Close dialogs & menus", keys: ["Esc"] },
      ],
    },
    {
      heading: "Dashboard",
      items: [
        { label: "Focus SOP search", keys: ["/"] },
        { label: "Move down / up SOP list", keys: ["J", "K"] },
        { label: "Move with arrow keys", keys: ["↓", "↑"] },
        { label: "Open highlighted SOP", keys: ["Enter"] },
      ],
    },
    {
      heading: "SOP Builder & Chat",
      items: [
        { label: "Save current SOP as draft", keys: [formatShortcut("S")] },
        { label: "Paste screenshot into card or chat", keys: [formatShortcut("V")] },
        { label: "Mention teammate in chat", keys: ["@"] },
        { label: "Send message / new line in chat", keys: ["Enter", "Shift+Enter"] },
      ],
    },
  ];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      {...({ closedby: "any" } as Record<string, string>)}
      className="animate-popover-in mt-16 mx-auto w-[calc(100%-2rem)] max-w-lg rounded-[10px] bg-surface p-0 text-foreground shadow-[0_18px_48px_var(--shadow-color-strong)] ring-1 ring-border"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Keyboard
            className="h-4 w-4 text-accent-indigo"
            aria-hidden="true"
          />
          <h1 id={titleId} className="text-sm font-semibold text-foreground">
            Keyboard shortcuts
          </h1>
          <span className="rounded bg-surface-elevated px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            {isMac ? "macOS" : "Windows / Linux"}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close keyboard shortcuts"
          className="rounded-md p-1 text-muted-foreground hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[440px] space-y-5 overflow-y-auto p-5">
        {sections.map((section) => (
          <div key={section.heading} className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              {section.heading}
            </h2>
            <ul className="divide-y divide-border/70 rounded-lg bg-surface-elevated/60 px-3">
              {section.items.map((item) => (
                <li
                  key={item.label}
                  className="flex items-center justify-between gap-4 py-2.5 text-xs"
                >
                  <span className="text-foreground">{item.label}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {item.keys.map((key) => (
                      <kbd
                        key={key}
                        className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground ring-1 ring-border"
                      >
                        {key}
                      </kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </dialog>
  );
}
