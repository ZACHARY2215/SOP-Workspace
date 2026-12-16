"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  FolderKanban,
  Keyboard,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Sun,
  User,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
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
  onOpenShortcuts: () => void;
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

const INDEX_CACHE_TTL_MS = 30_000;

export function CommandPalette({
  open,
  onClose,
  onOpenShortcuts,
  canCreate,
  canManageTeam,
}: CommandPaletteProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastFetchedRef = useRef<number>(0);
  const { resolvedTheme, toggleQuick } = useTheme();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [sops, setSops] = useState<CommandSopItem[]>([]);
  const [categories, setCategories] = useState<CommandCategoryItem[]>([]);
  const [isLoadingIndex, setIsLoadingIndex] = useState(false);

  // Lazy-fetch SOPs & categories when Command Palette opens, with 30s TTL cache
  useEffect(() => {
    if (!open) return;
    const now = Date.now();
    if (
      lastFetchedRef.current > 0 &&
      now - lastFetchedRef.current < INDEX_CACHE_TTL_MS
    ) {
      return;
    }

    let cancelled = false;
    setIsLoadingIndex(true);

    const supabase = createClient();
    Promise.all([
      supabase
        .from("categories")
        .select("id, name")
        .order("name", { ascending: true }),
      supabase
        .from("sops")
        .select("id, title, category_id, status")
        .order("updated_at", { ascending: false })
        .limit(100),
    ])
      .then(([{ data: categoriesData }, { data: sopsData }]) => {
        if (cancelled) return;
        const cats: CommandCategoryItem[] = (categoriesData ?? []).map((c) => ({
          id: c.id,
          name: c.name,
        }));
        const catMap = new Map(cats.map((c) => [c.id, c.name]));

        const loadedSops: CommandSopItem[] = (sopsData ?? []).map((s) => ({
          id: s.id,
          title: s.title,
          category_name: catMap.get(s.category_id) ?? "Uncategorized",
          status: s.status as SopStatus,
        }));

        setCategories(cats);
        setSops(loadedSops);
        lastFetchedRef.current = Date.now();
      })
      .finally(() => {
        if (!cancelled) setIsLoadingIndex(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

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
              subtitle: "Open builder",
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
        id: "action-chat",
        label: "Go to Team Chat",
        subtitle: "Channels & Direct Messages",
        group: "Actions",
        icon: MessageSquare,
        onSelect: () => go("/chat"),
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
        id: "action-shortcuts",
        label: "Keyboard shortcuts",
        subtitle: "Press ? anytime",
        group: "Actions",
        icon: Keyboard,
        onSelect: () => {
          onClose();
          onOpenShortcuts();
        },
      },
      {
        id: "action-theme",
        label:
          resolvedTheme === "dark"
            ? "Switch to Light mode"
            : "Switch to Dark mode",
        subtitle: "Toggle theme",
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
    onOpenShortcuts,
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
      className="mt-20 mx-auto w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-[10px] bg-surface p-0 text-foreground shadow-[0_18px_48px_var(--shadow-color-strong)] ring-1 ring-border"
    >
      <div className="flex items-center gap-3 border-b border-border/80 px-4 py-3 focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring">
        {isLoadingIndex ? (
          <Loader2
            className="h-4 w-4 shrink-0 animate-spin text-accent-indigo"
            aria-hidden="true"
          />
        ) : (
          <Search
            className="h-4 w-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        )}
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search SOPs, categories, or commands..."
          aria-label="Search SOPs, categories, or commands"
          className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none"
        />
        <kbd className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
          ESC
        </kbd>
      </div>

      <div className="max-h-[360px] overflow-y-auto p-2">
        {options.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            {isLoadingIndex
              ? "Loading workspace index..."
              : "No matching SOPs or commands."}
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
                      "relative flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? "bg-surface-hover text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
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
                      <span className="shrink-0 whitespace-nowrap text-xs text-muted-foreground">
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
