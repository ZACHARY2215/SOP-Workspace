"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clipboard,
  Copy,
  ExternalLink,
  HelpCircle,
  Image as ImageIcon,
  Keyboard,
  Link2,
  Moon,
  Plus,
  RotateCw,
  Scissors,
  Search,
  Sparkles,
  Sun,
  TextSelect,
} from "lucide-react";
import { toast } from "sonner";
import { usePlatformShortcut } from "@/lib/hooks/use-platform-shortcut";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export interface ContextMenuActionItem {
  type: "item";
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  destructive?: boolean;
  onSelect: () => void;
}

export interface ContextMenuSeparator {
  type: "separator";
  id: string;
}

export interface ContextMenuLabel {
  type: "label";
  id: string;
  label: string;
}

export interface ContextMenuSwatchOption {
  id: string;
  label: string;
  swatchColor: string;
  isNone?: boolean;
  selected: boolean;
  onSelect: () => void;
}

export interface ContextMenuSwatches {
  type: "swatches";
  id: string;
  label: string;
  options: ReadonlyArray<ContextMenuSwatchOption>;
}

export type ContextMenuEntry =
  | ContextMenuActionItem
  | ContextMenuSeparator
  | ContextMenuLabel
  | ContextMenuSwatches;

interface ContextMenuState {
  open: boolean;
  x: number;
  y: number;
  title?: string;
  entries: ContextMenuEntry[];
}

interface ContextMenuContextValue {
  openContextMenu: (
    event: React.MouseEvent | MouseEvent,
    entries: ContextMenuEntry[],
    title?: string
  ) => void;
  closeContextMenu: () => void;
}

const NOOP_CONTEXT: ContextMenuContextValue = {
  openContextMenu: () => {},
  closeContextMenu: () => {},
};

const ContextMenuContext =
  createContext<ContextMenuContextValue>(NOOP_CONTEXT);

export function useContextMenu() {
  return useContext(ContextMenuContext);
}

interface ContextMenuProviderProps {
  children: React.ReactNode;
  onOpenCommandPalette?: () => void;
  onOpenShortcuts?: () => void;
  canCreateSop?: boolean;
}

const VIEWPORT_PADDING = 10;

const NON_TEXT_INPUT_TYPES = new Set([
  "checkbox",
  "radio",
  "button",
  "submit",
  "reset",
  "range",
  "file",
  "color",
  "hidden",
  "image",
]);

function isTextControl(
  el: HTMLElement | null
): el is HTMLInputElement | HTMLTextAreaElement {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) {
    return !NON_TEXT_INPUT_TYPES.has((el.type || "text").toLowerCase());
  }
  return false;
}

function setControlledFieldValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  nextValue: string
) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  if (descriptor?.set) {
    descriptor.set.call(el, nextValue);
  } else {
    el.value = nextValue;
  }
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

async function copyTextSafely(text: string, successMessage?: string) {
  try {
    await navigator.clipboard.writeText(text);
    if (successMessage) {
      toast.success(successMessage);
    }
    return true;
  } catch {
    toast.error("Unable to access clipboard from your browser.");
    return false;
  }
}

export function ContextMenuProvider({
  children,
  onOpenCommandPalette,
  onOpenShortcuts,
  canCreateSop = false,
}: ContextMenuProviderProps) {
  const router = useRouter();
  const { formatShortcut } = usePlatformShortcut();
  const { resolvedTheme, toggleQuick } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [menuState, setMenuState] = useState<ContextMenuState>({
    open: false,
    x: 0,
    y: 0,
    entries: [],
  });
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
    originClass: string;
    ready: boolean;
  }>({
    top: 0,
    left: 0,
    originClass: "origin-top-left",
    ready: false,
  });

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const closeContextMenu = useCallback(() => {
    setMenuState((prev) => (prev.open ? { ...prev, open: false } : prev));
    setActiveIndex(-1);
    setPosition((prev) => ({ ...prev, ready: false }));
  }, []);

  const openContextMenu = useCallback(
    (
      event: React.MouseEvent | MouseEvent,
      entries: ContextMenuEntry[],
      title?: string
    ) => {
      if (event.shiftKey) return;
      event.preventDefault();
      event.stopPropagation();

      setActiveIndex(-1);
      setPosition({
        top: event.clientY,
        left: event.clientX,
        originClass: "origin-top-left",
        ready: false,
      });
      setMenuState({
        open: true,
        x: event.clientX,
        y: event.clientY,
        title,
        entries,
      });
    },
    []
  );

  // Measure and clamp viewport position immediately upon open
  useLayoutEffect(() => {
    if (!menuState.open || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const flipX = menuState.x + rect.width > vw - VIEWPORT_PADDING;
    const flipY = menuState.y + rect.height > vh - VIEWPORT_PADDING;

    const left = Math.max(
      VIEWPORT_PADDING,
      Math.min(
        flipX ? menuState.x - rect.width : menuState.x,
        vw - rect.width - VIEWPORT_PADDING
      )
    );
    const top = Math.max(
      VIEWPORT_PADDING,
      Math.min(
        flipY ? menuState.y - rect.height : menuState.y,
        vh - rect.height - VIEWPORT_PADDING
      )
    );

    const originClass = flipY
      ? flipX
        ? "origin-bottom-right"
        : "origin-bottom-left"
      : flipX
        ? "origin-top-right"
        : "origin-top-left";

    setPosition({
      top: Math.round(top),
      left: Math.round(left),
      originClass,
      ready: true,
    });
  }, [menuState.open, menuState.x, menuState.y, menuState.entries]);

  const actionableItems = useMemo(
    () =>
      menuState.entries.filter(
        (entry): entry is ContextMenuActionItem =>
          entry.type === "item" && !entry.disabled
      ),
    [menuState.entries]
  );

  // Close on outside pointer, scroll, resize, blur, and handle keyboard navigation
  useEffect(() => {
    if (!menuState.open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-workspace-context-menu]")) return;
      closeContextMenu();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeContextMenu();
        return;
      }

      if (actionableItems.length === 0) return;

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % actionableItems.length);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) =>
          prev <= 0 ? actionableItems.length - 1 : prev - 1
        );
      } else if (
        (event.key === "Enter" || event.key === " ") &&
        activeIndex >= 0
      ) {
        event.preventDefault();
        const item = actionableItems[activeIndex];
        if (item) {
          closeContextMenu();
          item.onSelect();
        }
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", closeContextMenu, true);
    window.addEventListener("resize", closeContextMenu);
    window.addEventListener("blur", closeContextMenu);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", closeContextMenu, true);
      window.removeEventListener("resize", closeContextMenu);
      window.removeEventListener("blur", closeContextMenu);
    };
  }, [activeIndex, actionableItems, closeContextMenu, menuState.open]);

  // Global fallback contextmenu handler (desktop mouse/trackpad, preserves Shift+Right-click)
  useEffect(() => {
    const handleGlobalContextMenu = (event: MouseEvent) => {
      if (event.defaultPrevented || event.shiftKey) return;

      const isTouchOnly =
        window.matchMedia("(pointer: coarse)").matches &&
        !window.matchMedia("(pointer: fine)").matches;
      if (isTouchOnly) return;

      const target = event.target as HTMLElement | null;
      if (!target) return;

      // Ignore clicks inside our own context menu
      if (target.closest("[data-workspace-context-menu]")) {
        event.preventDefault();
        return;
      }

      const entries: ContextMenuEntry[] = [];
      let title = "Workspace";

      // 1. Standard input / textarea
      if (isTextControl(target)) {
        title = "Text field";
        const start = target.selectionStart ?? 0;
        const end = target.selectionEnd ?? 0;
        const selected = target.value.slice(start, end);
        const hasSelection = end > start;
        const editable = !target.readOnly && !target.disabled;

        entries.push(
          {
            type: "item",
            id: "field-cut",
            label: "Cut",
            icon: <Scissors className="h-3.5 w-3.5" aria-hidden="true" />,
            shortcut: formatShortcut("X"),
            disabled: !hasSelection || !editable,
            onSelect: () => {
              void copyTextSafely(selected).then((ok) => {
                if (!ok) return;
                const next =
                  target.value.slice(0, start) + target.value.slice(end);
                setControlledFieldValue(target, next);
                target.focus();
                target.setSelectionRange(start, start);
              });
            },
          },
          {
            type: "item",
            id: "field-copy",
            label: "Copy",
            icon: <Copy className="h-3.5 w-3.5" aria-hidden="true" />,
            shortcut: formatShortcut("C"),
            disabled: !hasSelection,
            onSelect: () => {
              void copyTextSafely(selected, "Copied text");
            },
          },
          {
            type: "item",
            id: "field-paste",
            label: "Paste",
            icon: <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />,
            shortcut: formatShortcut("V"),
            disabled: !editable,
            onSelect: () => {
              void navigator.clipboard
                .readText()
                .then((clip) => {
                  const curStart = target.selectionStart ?? 0;
                  const curEnd = target.selectionEnd ?? 0;
                  const next =
                    target.value.slice(0, curStart) +
                    clip +
                    target.value.slice(curEnd);
                  setControlledFieldValue(target, next);
                  const cursor = curStart + clip.length;
                  target.focus();
                  target.setSelectionRange(cursor, cursor);
                })
                .catch(() => {
                  toast.error(
                    `Clipboard read blocked — press ${formatShortcut("V")} to paste.`
                  );
                });
            },
          },
          { type: "separator", id: "field-sep" },
          {
            type: "item",
            id: "field-select-all",
            label: "Select all",
            icon: <TextSelect className="h-3.5 w-3.5" aria-hidden="true" />,
            shortcut: formatShortcut("A"),
            onSelect: () => {
              target.focus();
              target.select();
            },
          }
        );

        openContextMenu(event, entries, title);
        return;
      }

      // 2. Image element
      const imgEl =
        target instanceof HTMLImageElement ? target : target.closest("img");
      if (imgEl && imgEl.src) {
        title = "Image";
        entries.push(
          {
            type: "item",
            id: "img-open",
            label: "Open image in new tab",
            icon: <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />,
            onSelect: () =>
              window.open(imgEl.src, "_blank", "noopener,noreferrer"),
          },
          {
            type: "item",
            id: "img-copy-url",
            label: "Copy image link",
            icon: <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />,
            onSelect: () =>
              void copyTextSafely(imgEl.src, "Copied image link"),
          },
          { type: "separator", id: "img-sep" },
          {
            type: "item",
            id: "img-copy-page",
            label: "Copy page link",
            icon: <Link2 className="h-3.5 w-3.5" aria-hidden="true" />,
            onSelect: () =>
              void copyTextSafely(window.location.href, "Copied page link"),
          }
        );

        openContextMenu(event, entries, title);
        return;
      }

      // 3. Anchor link
      const linkEl = target.closest("a[href]") as HTMLAnchorElement | null;
      if (linkEl && linkEl.href) {
        title = "Link";
        entries.push(
          {
            type: "item",
            id: "link-open",
            label: "Open link",
            icon: <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />,
            onSelect: () => {
              try {
                const url = new URL(linkEl.href);
                if (url.origin === window.location.origin) {
                  router.push(url.pathname + url.search + url.hash);
                  return;
                }
              } catch {
                // Fallback to direct location navigation
              }
              window.location.href = linkEl.href;
            },
          },
          {
            type: "item",
            id: "link-open-tab",
            label: "Open in new tab",
            icon: <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />,
            onSelect: () =>
              window.open(linkEl.href, "_blank", "noopener,noreferrer"),
          },
          {
            type: "item",
            id: "link-copy",
            label: "Copy link address",
            icon: <Link2 className="h-3.5 w-3.5" aria-hidden="true" />,
            onSelect: () =>
              void copyTextSafely(linkEl.href, "Copied link address"),
          }
        );

        openContextMenu(event, entries, title);
        return;
      }

      // 4. Selected page text + Workspace fallback
      const selectedText = window.getSelection()?.toString().trim() ?? "";
      if (selectedText) {
        title = "Selection";
        entries.push(
          {
            type: "item",
            id: "selection-copy",
            label: "Copy",
            icon: <Copy className="h-3.5 w-3.5" aria-hidden="true" />,
            shortcut: formatShortcut("C"),
            onSelect: () =>
              void copyTextSafely(selectedText, "Copied selection"),
          },
          { type: "separator", id: "selection-sep" }
        );
      }

      entries.push(
        {
          type: "item",
          id: "nav-back",
          label: "Back",
          icon: <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />,
          onSelect: () => router.back(),
        },
        {
          type: "item",
          id: "nav-forward",
          label: "Forward",
          icon: <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />,
          onSelect: () => window.history.forward(),
        },
        {
          type: "item",
          id: "nav-reload",
          label: "Reload",
          icon: <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />,
          onSelect: () => window.location.reload(),
        },
        { type: "separator", id: "nav-sep" }
      );

      if (onOpenCommandPalette) {
        entries.push({
          type: "item",
          id: "ws-quick-jump",
          label: "Quick Jump",
          icon: <Search className="h-3.5 w-3.5" aria-hidden="true" />,
          shortcut: formatShortcut("K"),
          onSelect: onOpenCommandPalette,
        });
      }

      if (canCreateSop) {
        entries.push({
          type: "item",
          id: "ws-new-sop",
          label: "New SOP",
          icon: <Plus className="h-3.5 w-3.5" aria-hidden="true" />,
          onSelect: () => router.push("/sops/new"),
        });
      }

      entries.push(
        {
          type: "item",
          id: "ws-copy-page",
          label: "Copy page link",
          icon: <Link2 className="h-3.5 w-3.5" aria-hidden="true" />,
          onSelect: () =>
            void copyTextSafely(window.location.href, "Copied page link"),
        },
        { type: "separator", id: "ws-prefs-sep" },
        {
          type: "item",
          id: "ws-toggle-theme",
          label:
            resolvedTheme === "dark"
              ? "Switch to Light mode"
              : "Switch to Dark mode",
          icon:
            resolvedTheme === "dark" ? (
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
            ),
          onSelect: () => {
            toggleQuick();
          },
        }
      );

      entries.push({
        type: "item",
        id: "ws-help",
        label: "Help & Guide",
        icon: <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />,
        onSelect: () => router.push("/help"),
      });

      if (onOpenShortcuts) {
        entries.push({
          type: "item",
          id: "ws-shortcuts",
          label: "Keyboard shortcuts",
          icon: <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />,
          shortcut: "?",
          onSelect: onOpenShortcuts,
        });
      }

      openContextMenu(event, entries, title);
    };

    document.addEventListener("contextmenu", handleGlobalContextMenu);
    return () => {
      document.removeEventListener("contextmenu", handleGlobalContextMenu);
    };
  }, [
    canCreateSop,
    formatShortcut,
    onOpenCommandPalette,
    onOpenShortcuts,
    openContextMenu,
    resolvedTheme,
    router,
    toggleQuick,
  ]);

  let currentActionableCursor = -1;

  return (
    <ContextMenuContext.Provider value={{ openContextMenu, closeContextMenu }}>
      {children}

      {mounted &&
        menuState.open &&
        createPortal(
          <div
            ref={menuRef}
            data-workspace-context-menu
            role="menu"
            aria-label={menuState.title || "Context menu"}
            onMouseDown={(event) => event.preventDefault()}
            onContextMenu={(event) => {
              if (!event.shiftKey) event.preventDefault();
            }}
            style={{
              top: `${position.top}px`,
              left: `${position.left}px`,
              visibility: position.ready ? "visible" : "hidden",
            }}
            className={cn(
              "animate-context-menu-in fixed z-[70] min-w-[224px] max-w-[280px] select-none rounded-lg bg-surface-elevated py-1 shadow-[0_14px_40px_var(--shadow-color-strong)] ring-1 ring-border",
              position.originClass
            )}
          >
            {menuState.title && (
              <div className="flex items-center gap-1.5 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                <span className="truncate">{menuState.title}</span>
              </div>
            )}

            <div className="max-h-[75svh] overflow-y-auto">
              {menuState.entries.map((entry) => {
                if (entry.type === "separator") {
                  return (
                    <div
                      key={entry.id}
                      role="separator"
                      className="my-1 border-t border-border/70"
                    />
                  );
                }

                if (entry.type === "label") {
                  return (
                    <div
                      key={entry.id}
                      className="px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground"
                    >
                      {entry.label}
                    </div>
                  );
                }

                if (entry.type === "swatches") {
                  return (
                    <div key={entry.id} className="px-3 py-1.5 space-y-1.5">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                        {entry.label}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {entry.options.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            role="menuitem"
                            title={opt.label}
                            aria-label={`${entry.label}: ${opt.label}`}
                            onClick={() => {
                              closeContextMenu();
                              opt.onSelect();
                            }}
                            className={cn(
                              "relative flex h-6 w-6 items-center justify-center rounded-md transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                              opt.selected
                                ? "ring-2 ring-accent-indigo"
                                : "ring-1 ring-border/70"
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                "relative h-4 w-4 overflow-hidden rounded-sm ring-1 ring-border",
                                opt.isNone && "bg-surface"
                              )}
                              style={
                                opt.isNone
                                  ? undefined
                                  : { backgroundColor: opt.swatchColor }
                              }
                            >
                              {opt.isNone && (
                                <span className="absolute inset-0 bg-[linear-gradient(135deg,transparent_44%,var(--destructive-text)_44%,var(--destructive-text)_56%,transparent_56%)]" />
                              )}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                }

                const actionableIdx = !entry.disabled
                  ? ++currentActionableCursor
                  : -1;
                const isKeyboardHighlighted =
                  actionableIdx >= 0 && actionableIdx === activeIndex;

                const buttonClassName = cn(
                  "flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left text-xs font-medium transition-colors focus-visible:outline-none cursor-pointer disabled:pointer-events-none disabled:opacity-40",
                  entry.destructive
                    ? "text-[var(--destructive-text)] hover:bg-[var(--destructive-bg)]"
                    : "text-foreground hover:bg-surface-hover",
                  isKeyboardHighlighted &&
                    (entry.destructive
                      ? "bg-[var(--destructive-bg)]"
                      : "bg-surface-hover")
                );

                const handleMouseEnter = () => {
                  if (actionableIdx >= 0) setActiveIndex(actionableIdx);
                };

                const handleClick = () => {
                  if (entry.disabled) return;
                  closeContextMenu();
                  entry.onSelect();
                };

                const buttonBody = (
                  <>
                    <span className="flex min-w-0 items-center gap-2">
                      {entry.icon && (
                        <span
                          className={cn(
                            "shrink-0",
                            entry.destructive
                              ? "text-[var(--destructive-text)]"
                              : entry.checked
                                ? "text-accent-indigo"
                                : "text-muted-foreground"
                          )}
                        >
                          {entry.icon}
                        </span>
                      )}
                      <span className="truncate">{entry.label}</span>
                    </span>

                    <span className="flex shrink-0 items-center gap-1.5">
                      {entry.checked && (
                        <Check
                          className="h-3.5 w-3.5 text-accent-indigo"
                          aria-hidden="true"
                        />
                      )}
                      {entry.shortcut && (
                        <kbd className="font-mono text-[10px] font-medium text-muted-foreground">
                          {entry.shortcut}
                        </kbd>
                      )}
                    </span>
                  </>
                );

                if (typeof entry.checked === "boolean") {
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={entry.checked}
                      disabled={entry.disabled}
                      onMouseEnter={handleMouseEnter}
                      onClick={handleClick}
                      className={buttonClassName}
                    >
                      {buttonBody}
                    </button>
                  );
                }

                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="menuitem"
                    disabled={entry.disabled}
                    onMouseEnter={handleMouseEnter}
                    onClick={handleClick}
                    className={buttonClassName}
                  >
                    {buttonBody}
                  </button>
                );
              })}
            </div>

            <div className="mt-1 border-t border-border/60 px-3 py-1 text-[10px] text-muted-foreground/80">
              Shift + Right-click for browser menu
            </div>
          </div>,
          document.body
        )}
    </ContextMenuContext.Provider>
  );
}
