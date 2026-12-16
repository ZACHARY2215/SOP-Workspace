"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  FolderKanban,
  LayoutDashboard,
  Moon,
  Plus,
  Search,
  Sun,
  User,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "@/lib/theme";
import type { SopStatus } from "@/lib/types/database";
import { cn } from "@/lib/utils";

export interface CommandSopItem {
  id: string;
  title: string;
  category_name: string;
  status: SopStatus;
}

export interface CommandCategoryItem {
  id: string;
  name: string;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  sops: CommandSopItem[];
  categories: CommandCategoryItem[];
  canCreate: boolean;
  canManageTeam: boolean;
}

interface CommandOption {
  id: string;
  label: string;
  subtitle?: string;
  badge?: string;
  group: "Actions" | "SOPs" | "Categories";
  icon: typeof FileText;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
  sops,
  categories,
  canCreate,
  canManageTeam,
}: CommandPaletteProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { resolvedTheme, toggleQuick } = useTheme();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setQuery("");
      setActiveIndex(0);
      dialog.showModal();
      inputRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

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

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    const go = (href: string) => {
      onClose();
      router.push(href);
    };

    const actionItems: CommandOption[] = [
      ...(canCreate
        ? [
            {
              id: "action-new-sop",
              label: "Create new SOP",
              subtitle: "Open the step-by-step SOP builder",
              group: "Actions" as const,
              icon: Plus,
              onSelect: () => go("/sops/new"),
            },
          ]
        : []),
      {
        id: "action-dashboard",
        label: "Go to Dashboard",
        group: "Actions",
        icon: LayoutDashboard,
        onSelect: () => go("/"),
      },
      {
        id: "action-categories",
        label: "Go to Categories",
        group: "Actions",
        icon: FolderKanban,
        onSelect: () => go("/categories"),
      },
      ...(canManageTeam
        ? [
            {
              id: "action-team",
              label: "Go to Team & Audit Log",
              group: "Actions" as const,
              icon: Users,
              onSelect: () => go("/team"),
            },
          ]
        : []),
      {
        id: "action-account",
        label: "Go to Account Settings",
        group: "Actions",
        icon: User,
        onSelect: () => go("/account"),
      },
      {
        id: "action-theme",
        label:
          resolvedTheme === "dark"
            ? "Switch to Light mode"
            : "Switch to Dark mode",
        subtitle: "Toggle color theme",
        group: "Actions",
        icon: resolvedTheme === "dark" ? Sun : Moon,
        onSelect: () => {
          toggleQuick();
          onClose();
        },
      },
    ];

    const sopItems: CommandOption[] = sops.map((sop) => ({
      id: `sop-${sop.id}`,
      label: sop.title,
      subtitle: sop.category_name,
      badge: sop.status === "draft" ? "Draft" : undefined,
      group: "SOPs",
      icon: FileText,
      onSelect: () => go(`/sops/${sop.id}`),
    }));

    const categoryItems: CommandOption[] = categories.map((cat) => ({
      id: `cat-${cat.id}`,
      label: cat.name,
      subtitle: "Category",
      group: "Categories",
      icon: FolderKanban,
      onSelect: () => go(`/categories`),
    }));

    const combined = [...actionItems, ...sopItems, ...categoryItems];
    if (!q) return combined.slice(0, 14);

    return combined
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.subtitle && item.subtitle.toLowerCase().includes(q))
      )
      .slice(0, 14);
  }, [
    canCreate,
    canManageTeam,
    categories,
    onClose,
    query,
    resolvedTheme,
    router,
    sops,
    toggleQuick,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) =>
        options.length === 0 ? 0 : (prev + 1) % options.length
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) =>
        options.length === 0
          ? 0
          : (prev - 1 + options.length) % options.length
      );
    } else if (event.key === "Enter") {
      const selected = options[activeIndex];
      if (selected) {
        event.preventDefault();
        selected.onSelect();
      }
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="Command palette"
      onClose={onClose}
      {...({ closedby: "any" } as Record<string, string>)}
      className="mt-20 mx-auto w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl border border-border bg-surface p-0 text-foreground shadow-2xl"
    >
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Search
          className="h-4 w-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search SOPs, categories, or commands..."
          aria-label="Search SOPs, categories, or commands"
          className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        <kbd className="rounded border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          ESC
        </kbd>
      </div>

      <div className="max-h-[360px] overflow-y-auto p-2">
        {options.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            No matching SOPs or commands.
          </p>
        ) : (
          <ul role="listbox" aria-label="Results" className="space-y-0.5">
            {options.map((option, index) => {
              const Icon = option.icon;
              const isActive = index === activeIndex;

              return (
                <li key={option.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={option.onSelect}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors cursor-pointer",
                      isActive
                        ? "bg-surface-hover text-foreground"
                        : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          isActive
                            ? "text-accent-indigo"
                            : "text-muted-foreground"
                        )}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-foreground">
                        {option.label}
                      </span>
                      {option.badge && (
                        <Badge variant="draft">{option.badge}</Badge>
                      )}
                    </span>

                    {option.subtitle && (
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {option.subtitle}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </dialog>
  );
}
