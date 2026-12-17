"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ClipboardList,
  FileText,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  Keyboard,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  Moon,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  Users,
} from "lucide-react";
import { askWorkspaceAiAction } from "@/app/(workspace)/sops/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AskWorkspaceAiResult } from "@/lib/sops/ai-generator";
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
  onOpenTour?: () => void;
  canCreate: boolean;
  canManageTeam: boolean;
  canAccessOps?: boolean;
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
  onOpenTour,
  canCreate,
  canManageTeam,
  canAccessOps = false,
}: CommandPaletteProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastFetchedRef = useRef<number>(0);
  const { resolvedTheme, toggleQuick } = useTheme();

  const [mode, setMode] = useState<"search" | "ai">("search");
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [sops, setSops] = useState<CommandSopItem[]>([]);
  const [categories, setCategories] = useState<CommandCategoryItem[]>([]);
  const [isLoadingIndex, setIsLoadingIndex] = useState(false);

  const [aiResult, setAiResult] = useState<AskWorkspaceAiResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isAskingAi, setIsAskingAi] = useState(false);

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
      setMode("search");
      setQuery("");
      setActiveIndex(0);
      setAiResult(null);
      setAiError(null);
      dialog.showModal();
      inputRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const runAskAi = useCallback(
    async (rawQuestion?: string) => {
      const q = (rawQuestion ?? query).trim();
      if (q.length < 3) {
        setAiError("Ask a full question (at least 3 characters).");
        return;
      }
      setMode("ai");
      setAiError(null);
      setAiResult(null);
      setIsAskingAi(true);
      try {
        const response = await askWorkspaceAiAction({ question: q });
        if (response.error || !response.result) {
          setAiError(
            response.error ?? "Unable to get an answer from Workspace AI."
          );
        } else {
          setAiResult(response.result);
        }
      } finally {
        setIsAskingAi(false);
      }
    },
    [query]
  );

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
        id: "action-tracks",
        label: "Go to Training Tracks",
        subtitle: "Role onboarding & quizzes",
        group: "Actions",
        icon: GraduationCap,
        onSelect: () => go("/tracks"),
      },
      {
        id: "action-runs",
        label: "Go to SOP Runs",
        subtitle: "Tracked execution checklists",
        group: "Actions",
        icon: ClipboardList,
        onSelect: () => go("/runs"),
      },
      ...(canAccessOps
        ? [
            {
              id: "action-ops",
              label: "Go to Ops Hub",
              subtitle: "Draft approvals & quiz struggles",
              group: "Actions" as const,
              icon: ShieldCheck,
              onSelect: () => go("/ops"),
            },
          ]
        : []),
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
        id: "action-help",
        label: "Help & Feature Guide",
        subtitle: "Walkthroughs, FAQ & roles",
        group: "Actions",
        icon: HelpCircle,
        onSelect: () => go("/help"),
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
      ...(onOpenTour
        ? [
            {
              id: "action-tour",
              label: "Watch 2-Min Product Tour",
              subtitle: "3D animated overview",
              group: "Actions" as const,
              icon: PlayCircle,
              onSelect: () => {
                onClose();
                onOpenTour();
              },
            },
          ]
        : []),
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

    const matched = combined
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.subtitle && item.subtitle.toLowerCase().includes(q))
      )
      .slice(0, 12);

    const trimmedQuery = query.trim();
    if (trimmedQuery.length >= 3) {
      matched.push({
        id: "action-ask-ai-query",
        label: `Ask Workspace AI: "${trimmedQuery}"`,
        subtitle: "Answer strictly from SOPs",
        group: "Actions",
        icon: Sparkles,
        onSelect: () => {
          void runAskAi(trimmedQuery);
        },
      });
    }

    return matched;
  }, [
    canAccessOps,
    canCreate,
    canManageTeam,
    categories,
    onClose,
    onOpenShortcuts,
    onOpenTour,
    query,
    resolvedTheme,
    router,
    runAskAi,
    sops,
    toggleQuick,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (mode === "ai") {
      if (event.key === "Enter") {
        event.preventDefault();
        void runAskAi();
      }
      return;
    }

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
      className="mt-20 mx-auto w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-[10px] bg-surface p-0 text-foreground shadow-[0_18px_48px_var(--shadow-color-strong)] ring-1 ring-border"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-surface-elevated/60 px-3 py-2">
        <div
          role="tablist"
          aria-label="Command palette mode"
          className="inline-flex items-center gap-1 rounded-md bg-background/70 p-0.5 ring-1 ring-border/70"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "search"}
            onClick={() => {
              setMode("search");
              inputRef.current?.focus();
            }}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
              mode === "search"
                ? "bg-surface-elevated text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Search className="h-3 w-3" aria-hidden="true" />
            <span>Search &amp; Jump</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === "ai"}
            onClick={() => {
              setMode("ai");
              inputRef.current?.focus();
            }}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
              mode === "ai"
                ? "bg-accent-indigo text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>Ask Workspace AI</span>
          </button>
        </div>

        <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
          ESC
        </kbd>
      </div>

      <div className="flex items-center gap-3 border-b border-border/80 px-4 py-3 focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring">
        {isLoadingIndex || isAskingAi ? (
          <Loader2
            className="h-4 w-4 shrink-0 animate-spin text-accent-indigo"
            aria-hidden="true"
          />
        ) : mode === "ai" ? (
          <Sparkles
            className="h-4 w-4 shrink-0 text-accent-indigo"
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
          placeholder={
            mode === "ai"
              ? "Ask a how-to question across published SOPs..."
              : "Search SOPs, categories, tracks, or ask a question..."
          }
          aria-label={
            mode === "ai"
              ? "Ask Workspace AI a question"
              : "Search SOPs, categories, or commands"
          }
          className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none"
        />
        {mode === "ai" && (
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={isAskingAi || query.trim().length < 3}
            onClick={() => void runAskAi()}
            className="h-7 px-3 text-xs"
          >
            {isAskingAi ? "Thinking..." : "Ask"}
          </Button>
        )}
      </div>

      {mode === "ai" ? (
        <div className="max-h-[380px] space-y-4 overflow-y-auto p-4">
          {!aiResult && !aiError && !isAskingAi && (
            <div className="space-y-2 py-6 text-center">
              <p className="text-sm font-medium text-foreground">
                Answers strictly grounded in your team&apos;s published SOPs
              </p>
              <p className="text-xs text-muted-foreground">
                Ask e.g. &ldquo;How do we issue a client refund?&rdquo; and jump
                straight to the cited step.
              </p>
            </div>
          )}

          {isAskingAi && (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
              <Loader2
                className="h-4 w-4 animate-spin text-accent-indigo"
                aria-hidden="true"
              />
              <span>Checking published SOPs and extracting citations...</span>
            </div>
          )}

          {aiError && (
            <div className="rounded-lg bg-[var(--destructive-bg)] px-3.5 py-2.5 text-xs text-[var(--destructive-text)]">
              {aiError}
            </div>
          )}

          {aiResult && (
            <div className="space-y-4">
              {aiResult.notCovered && (
                <div className="inline-flex items-center gap-1.5 rounded bg-[var(--draft-bg)] px-2.5 py-1 text-xs font-medium text-[var(--draft-text)]">
                  <span>Not covered in published SOPs</span>
                </div>
              )}

              <div className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                {aiResult.answer}
              </div>

              {aiResult.citations.length > 0 && (
                <div className="space-y-2 border-t border-border/70 pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Sources ({aiResult.citations.length})
                  </p>
                  <ul className="space-y-1.5">
                    {aiResult.citations.map((citation, idx) => {
                      const href = citation.stepNumber
                        ? `/sops/${citation.sopId}#step-${citation.stepNumber}`
                        : `/sops/${citation.sopId}`;

                      return (
                        <li key={`${citation.sopId}-${idx}`}>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              router.push(href);
                            }}
                            className="group flex w-full items-center justify-between gap-3 rounded-lg bg-surface-elevated px-3 py-2 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="truncate text-xs font-semibold text-foreground">
                                {citation.sopTitle}
                                {citation.stepNumber
                                  ? ` · Step ${citation.stepNumber}${citation.stepTitle ? `: ${citation.stepTitle}` : ""}`
                                  : ""}
                              </p>
                              {citation.excerpt && (
                                <p className="truncate text-[11px] text-muted-foreground">
                                  &ldquo;{citation.excerpt}&rdquo;
                                </p>
                              )}
                            </div>
                            <ArrowRight
                              className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-foreground"
                              aria-hidden="true"
                            />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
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
                        ? "bg-surface-hover text-foreground ring-1 ring-inset ring-border-strong"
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
      )}
    </dialog>
  );
}
