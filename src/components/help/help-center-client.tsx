"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  HelpCircle,
  Keyboard,
  Lock,
  MousePointerClick,
  PlayCircle,
  Search,
  Shield,
  Sparkles,
  X,
} from "lucide-react";
import { GuideIllustration } from "@/components/help/guide-illustration";
import { TourVideoModal } from "@/components/layout/tour-video-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  EmptyStateGuide,
  SlidingPillTabs,
} from "@/components/ui/interaction-kit";
import { canCreateOrEditSop, canManageTeam, ROLE_META } from "@/lib/auth/permissions";
import {
  FAQ_CATEGORIES,
  FAQ_ITEMS,
  type FaqCategory,
  GUIDE_FEATURES,
  GUIDE_ROLE_FILTERS,
  type GuideFeatureItem,
  type GuideRoleFilter,
  RBAC_MATRIX,
} from "@/lib/help/guide-content";
import { usePlatformShortcut } from "@/lib/hooks/use-platform-shortcut";
import type { UserRole } from "@/lib/types/database";
import { cn } from "@/lib/utils";

interface HelpCenterClientProps {
  userRole: UserRole;
}

type HelpTab = "guide" | "faq" | "roles";

function canOpenRouteForRole(
  minRole: GuideFeatureItem["minRole"],
  userRole: UserRole
): boolean {
  if (!minRole || minRole === "worker") return true;
  if (minRole === "manager") return canCreateOrEditSop(userRole);
  if (minRole === "ceo") return canManageTeam(userRole);
  return true;
}

function getRestrictedLabel(minRole: GuideFeatureItem["minRole"]): string {
  if (minRole === "ceo") return "CEO only";
  if (minRole === "manager") return "Manager & CEO";
  return "";
}

export function HelpCenterClient({ userRole }: HelpCenterClientProps) {
  const { isMac, formatShortcut } = usePlatformShortcut();
  const [activeTab, setActiveTab] = useState<HelpTab>("guide");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<GuideRoleFilter>("all");
  const [faqCategory, setFaqCategory] = useState<FaqCategory>("all");
  const [openGuideIds, setOpenGuideIds] = useState<Record<string, boolean>>({
    "dashboard-search": true,
    "sop-reader": true,
  });
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({
    "faq-modes": true,
  });
  const [highlightedGuideId, setHighlightedGuideId] = useState<string | null>(
    null
  );
  const [tourOpen, setTourOpen] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const roleMeta = ROLE_META[userRole];

  const filteredGuides = useMemo(() => {
    return GUIDE_FEATURES.filter((item) => {
      const matchesRole =
        roleFilter === "all" || item.roles.includes(roleFilter);
      if (!matchesRole) return false;

      if (!normalizedQuery) return true;
      const haystack = [
        item.title,
        item.summary,
        item.badge,
        ...item.steps,
        ...item.tips,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [normalizedQuery, roleFilter]);

  const filteredFaqs = useMemo(() => {
    return FAQ_ITEMS.filter((item) => {
      const matchesCat =
        faqCategory === "all" || item.category === faqCategory;
      if (!matchesCat) return false;

      if (!normalizedQuery) return true;
      const haystack = `${item.question} ${item.answer}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [faqCategory, normalizedQuery]);

  const toggleGuide = (id: string) => {
    setOpenGuideIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleFaq = (id: string) => {
    setOpenFaqIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allVisibleFaqsExpanded =
    filteredFaqs.length > 0 && filteredFaqs.every((f) => Boolean(openFaqIds[f.id]));

  const toggleAllFaqs = () => {
    if (allVisibleFaqsExpanded) {
      setOpenFaqIds((prev) => {
        const next = { ...prev };
        for (const f of filteredFaqs) next[f.id] = false;
        return next;
      });
      return;
    }
    setOpenFaqIds((prev) => {
      const next = { ...prev };
      for (const f of filteredFaqs) next[f.id] = true;
      return next;
    });
  };

  const shortcutSections = useMemo(
    () => [
      {
        heading: "Global",
        items: [
          { label: "Open Quick Jump & Ask AI", keys: [formatShortcut("K")] },
          { label: "View keyboard shortcuts modal", keys: ["?"] },
          { label: "Close dialogs & menus", keys: ["Esc"] },
        ],
      },
      {
        heading: "Dashboard",
        items: [
          { label: "Focus live SOP search", keys: ["/"] },
          { label: "Move down / up SOP rows", keys: ["J", "K"] },
          { label: "Move with arrow keys", keys: ["↓", "↑"] },
          { label: "Open highlighted SOP", keys: ["Enter"] },
        ],
      },
      {
        heading: "SOP Builder & Formatting",
        items: [
          { label: "Save draft SOP", keys: [formatShortcut("S")] },
          { label: "Paste screenshot or text", keys: [formatShortcut("V")] },
          { label: "Bold / Italic / Underline", keys: [formatShortcut("B"), formatShortcut("I"), formatShortcut("U")] },
          { label: "Paste as plain text (editor)", keys: [isMac ? "⇧⌘V" : "Ctrl+Shift+V"] },
        ],
      },
    ],
    [formatShortcut, isMac]
  );

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 pb-24 sm:px-8 sm:py-9">
      {/* Header Row */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              Help &amp; Feature Guide
            </h1>
            <Badge variant="default" className={roleMeta.badgeClass}>
              {roleMeta.label}
            </Badge>
          </div>
          <p className="max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
            Step-by-step walkthroughs for every tool in SOP Workspace, plus
            answers to common questions and role permissions.
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          onClick={() => setTourOpen(true)}
          className="h-10 shrink-0 self-start sm:h-9"
        >
          <PlayCircle className="h-4 w-4" aria-hidden="true" />
          <span>Watch Product Tour</span>
        </Button>
      </header>

      {/* Search + Mode Switcher */}
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search guides and FAQs"
            placeholder="Search guides, features, or questions (e.g., AI Draft, Quiz, Right-click)..."
            className="h-11 w-full rounded-lg bg-surface pl-10 pr-10 text-sm text-foreground ring-1 ring-inset ring-border placeholder:text-muted-foreground transition-shadow duration-150 focus:outline-none focus:ring-2 focus:ring-ring"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <p className="sr-only" aria-live="polite">
          {activeTab === "guide"
            ? `${filteredGuides.length} feature guides matching filter`
            : activeTab === "faq"
              ? `${filteredFaqs.length} FAQ answers matching filter`
              : "Viewing roles matrix and keyboard shortcuts"}
        </p>

        <SlidingPillTabs
          ariaLabel="Help sections"
          showCheck={false}
          value={activeTab}
          onChange={setActiveTab}
          items={[
            {
              id: "guide",
              label: "Feature Guide",
              icon: <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />,
              count: filteredGuides.length,
            },
            {
              id: "faq",
              label: "FAQ",
              icon: <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />,
              count: filteredFaqs.length,
            },
            {
              id: "roles",
              label: "Roles & Shortcuts",
              icon: <Shield className="h-3.5 w-3.5" aria-hidden="true" />,
            },
          ]}
        />
      </div>

      {/* Tab 1: Interactive Feature Guide */}
      {activeTab === "guide" && (
        <section aria-label="Feature walkthroughs" className="space-y-4">
          <div
            role="group"
            aria-label="Filter guides by role"
            className="flex flex-wrap items-center gap-1.5"
          >
            {GUIDE_ROLE_FILTERS.map((filter) => {
              const selected = roleFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setRoleFilter(filter.id)}
                  className={cn(
                    "inline-flex min-h-[34px] items-center whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                    selected
                      ? "bg-surface-hover text-foreground ring-1 ring-inset ring-border-strong"
                      : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                  )}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>

          {filteredGuides.length === 0 ? (
            <EmptyStateGuide
              icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
              title="No matching feature guides"
              description="Try clearing your search or switching back to All roles to browse every workspace workflow."
              action={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setRoleFilter("all");
                  }}
                >
                  Reset filters
                </Button>
              }
            />
          ) : (
            <div className="stage-focus-stack space-y-3">
              {filteredGuides.map((item) => {
                const isOpen = Boolean(normalizedQuery || openGuideIds[item.id]);
                const contentId = `guide-panel-${item.id}`;
                const canOpenRoute = canOpenRouteForRole(
                  item.minRole,
                  userRole
                );
                const restrictedLabel = getRestrictedLabel(item.minRole);

                return (
                  <article
                    key={item.id}
                    data-stage-item="true"
                    data-stage-focused={
                      highlightedGuideId === item.id ? "true" : "false"
                    }
                    className="rounded-lg bg-surface ring-1 ring-inset ring-border/80 shadow-[0_1px_2px_var(--shadow-color-soft)]"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={contentId}
                      onClick={() => toggleGuide(item.id)}
                      className="flex min-h-[56px] w-full items-start justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-surface-elevated/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring rounded-lg cursor-pointer"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
                            {item.title}
                          </h2>
                          <span className="rounded bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-muted-foreground ring-1 ring-inset ring-border/70">
                            {item.badge}
                          </span>
                          {!canOpenRoute && restrictedLabel && (
                            <span className="inline-flex items-center gap-1 rounded bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              <span>{restrictedLabel}</span>
                            </span>
                          )}
                        </div>
                        <p className="max-w-[65ch] text-xs leading-relaxed text-muted-foreground">
                          {item.summary}
                        </p>
                      </div>

                      <ChevronDown
                        className={cn(
                          "mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 [transition-timing-function:var(--ease-out)]",
                          isOpen && "rotate-180"
                        )}
                        aria-hidden="true"
                      />
                    </button>

                    <div
                      id={contentId}
                      className={cn(
                        "grid transition-[grid-template-rows,opacity] duration-200 [transition-timing-function:var(--ease-out)]",
                        isOpen
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0"
                      )}
                    >
                      <div className="overflow-hidden">
                        <div className="grid gap-5 border-t border-border/70 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
                          <div className="order-first lg:order-last">
                            <GuideIllustration
                              featureId={item.id}
                              title={item.title}
                              caption={item.visualCaption}
                              badge={item.badge}
                              steps={item.steps}
                              tips={item.tips}
                              onHighlightChange={(active) =>
                                setHighlightedGuideId(active ? item.id : null)
                              }
                            />
                          </div>

                          <div className="space-y-4">
                            <div className="space-y-2">
                              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                                How to use it
                              </p>
                              <ol className="space-y-2">
                                {item.steps.map((stepText, idx) => (
                                  <li
                                    key={idx}
                                    className="flex max-w-[65ch] items-start gap-2.5 text-sm leading-relaxed text-[var(--foreground-body)]"
                                  >
                                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-elevated font-mono text-[11px] font-semibold tabular-nums text-foreground">
                                      {idx + 1}
                                    </span>
                                    <span>{stepText}</span>
                                  </li>
                                ))}
                              </ol>
                            </div>

                            {item.tips.length > 0 && (
                              <div className="rounded-md bg-surface-elevated/70 p-3.5 ring-1 ring-inset ring-border/70 space-y-1.5">
                                <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                  <Sparkles
                                    className="h-3.5 w-3.5 text-accent-indigo"
                                    aria-hidden="true"
                                  />
                                  <span>Tips</span>
                                </p>
                                <ul className="space-y-1">
                                  {item.tips.map((tip, idx) => (
                                    <li
                                      key={idx}
                                      className="max-w-[65ch] text-xs leading-relaxed text-muted-foreground"
                                    >
                                      • {tip}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {item.route && item.routeLabel && (
                              <div className="flex items-center justify-start pt-1 lg:justify-end">
                                {canOpenRoute ? (
                                  <Link
                                    href={item.route}
                                    className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-surface-elevated px-3.5 text-xs font-medium text-foreground ring-1 ring-inset ring-border transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    <span>Open {item.routeLabel}</span>
                                    <ArrowRight
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  </Link>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                                    <Lock
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>
                                      {restrictedLabel} access required
                                    </span>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Frequently Asked Questions */}
      {activeTab === "faq" && (
        <section aria-label="Frequently asked questions" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Filter FAQs by topic"
              className="flex flex-wrap items-center gap-1.5"
            >
              {FAQ_CATEGORIES.map((cat) => {
                const selected = faqCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setFaqCategory(cat.id)}
                    className={cn(
                      "inline-flex min-h-[34px] items-center whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                      selected
                        ? "bg-surface-hover text-foreground ring-1 ring-inset ring-border-strong"
                        : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
                    )}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {filteredFaqs.length > 0 && !normalizedQuery && (
              <button
                type="button"
                onClick={toggleAllFaqs}
                className="min-h-[34px] whitespace-nowrap rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                {allVisibleFaqsExpanded ? "Collapse all" : "Expand all"}
              </button>
            )}
          </div>

          {filteredFaqs.length === 0 ? (
            <EmptyStateGuide
              icon={<HelpCircle className="h-5 w-5" aria-hidden="true" />}
              title="No matching FAQ questions"
              description="Try another keyword or reset to All topics."
              action={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setFaqCategory("all");
                  }}
                >
                  Show all FAQs
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-border/70 rounded-lg bg-surface ring-1 ring-inset ring-border/80 shadow-[0_1px_2px_var(--shadow-color-soft)]">
              {filteredFaqs.map((faq) => {
                const isOpen = Boolean(normalizedQuery || openFaqIds[faq.id]);
                const panelId = `faq-answer-${faq.id}`;
                return (
                  <div key={faq.id}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggleFaq(faq.id)}
                      className="flex min-h-[48px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-surface-elevated/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring cursor-pointer"
                    >
                      <span className="text-sm font-medium text-foreground">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 [transition-timing-function:var(--ease-out)]",
                          isOpen && "rotate-180"
                        )}
                        aria-hidden="true"
                      />
                    </button>

                    <div
                      id={panelId}
                      className={cn(
                        "grid transition-[grid-template-rows,opacity] duration-200 [transition-timing-function:var(--ease-out)]",
                        isOpen
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0"
                      )}
                    >
                      <div className="overflow-hidden">
                        <p className="max-w-[65ch] px-5 pb-4 text-sm leading-relaxed text-[var(--foreground-body)]">
                          {faq.answer}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Roles Matrix & Keyboard / Right-Click Reference */}
      {activeTab === "roles" && (
        <section
          aria-label="Roles and shortcuts reference"
          className="space-y-6"
        >
          {/* RBAC Matrix */}
          <div className="space-y-2.5">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-foreground">
                Role-Based Access Control (RBAC)
              </h2>
              <p className="max-w-[65ch] text-xs text-muted-foreground">
                Enforced both inside PostgreSQL Row Level Security policies and
                across every screen.
              </p>
            </div>

            {/* Mobile stacked capability cards (zero horizontal scroll) */}
            <div className="space-y-2.5 sm:hidden">
              {RBAC_MATRIX.map((row) => (
                <div
                  key={row.action}
                  className="rounded-lg bg-surface p-3.5 ring-1 ring-inset ring-border/80 space-y-2.5"
                >
                  <p className="text-xs font-semibold text-foreground">
                    {row.action}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    {(
                      [
                        { key: "worker", val: row.worker },
                        { key: "manager", val: row.manager },
                        { key: "ceo", val: row.ceo },
                      ] as const
                    ).map(({ key, val }) => {
                      const isMe = userRole === key;
                      return (
                        <div
                          key={key}
                          className={cn(
                            "rounded-md px-2 py-1.5 ring-1 ring-inset",
                            isMe
                              ? "bg-[var(--indigo-badge-bg)] ring-[var(--accent-indigo)]"
                              : "bg-surface-elevated/70 ring-border/60"
                          )}
                        >
                          <p className="font-semibold text-muted-foreground">
                            {ROLE_META[key].label}
                          </p>
                          <p
                            className={cn(
                              "mt-0.5 font-medium break-words",
                              val === "No"
                                ? "text-muted-foreground/70"
                                : "text-foreground"
                            )}
                          >
                            {val}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop full RBAC table */}
            <div className="hidden sm:block rounded-lg bg-surface ring-1 ring-inset ring-border/80 shadow-[0_1px_2px_var(--shadow-color-soft)]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border/80 bg-surface-elevated/60 text-muted-foreground">
                    <th className="px-4 py-3 font-semibold">Capability</th>
                    {(["worker", "manager", "ceo"] as const).map((roleKey) => {
                      const isCurrent = userRole === roleKey;
                      return (
                        <th
                          key={roleKey}
                          className={cn(
                            "px-4 py-3 font-semibold whitespace-nowrap",
                            isCurrent && "text-foreground"
                          )}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span>{ROLE_META[roleKey].label}</span>
                            {isCurrent && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-[var(--emerald-badge-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--emerald-badge-text)]">
                                <Check className="h-2.5 w-2.5" aria-hidden="true" />
                                <span>You</span>
                              </span>
                            )}
                          </span>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {RBAC_MATRIX.map((row) => (
                    <tr
                      key={row.action}
                      className="transition-colors hover:bg-surface-elevated/40"
                    >
                      <td className="px-4 py-3 font-medium text-foreground">
                        {row.action}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3 whitespace-nowrap",
                          row.worker === "No"
                            ? "text-muted-foreground/70"
                            : "text-[var(--foreground-body)]"
                        )}
                      >
                        {row.worker}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3 whitespace-nowrap",
                          row.manager === "No"
                            ? "text-muted-foreground/70"
                            : "text-[var(--foreground-body)]"
                        )}
                      >
                        {row.manager}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-medium text-foreground">
                        {row.ceo}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Keyboard Shortcuts Grid */}
          <div className="space-y-2.5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Keyboard
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span>Keyboard Shortcuts</span>
            </h2>

            <div className="grid gap-3 md:grid-cols-3">
              {shortcutSections.map((group) => (
                <div
                  key={group.heading}
                  className="rounded-lg bg-surface p-4 ring-1 ring-inset ring-border/80 space-y-2.5"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    {group.heading}
                  </p>
                  <ul className="space-y-2">
                    {group.items.map((shortcut) => (
                      <li
                        key={shortcut.label}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-[var(--foreground-body)]">
                          {shortcut.label}
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                          {shortcut.keys.map((k) => (
                            <kbd
                              key={k}
                              className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground ring-1 ring-inset ring-border"
                            >
                              {k}
                            </kbd>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Custom Right-Click Context Menu Card */}
          <div className="rounded-lg bg-surface p-4 ring-1 ring-inset ring-border/80 space-y-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <MousePointerClick
                className="h-4 w-4 text-accent-indigo"
                aria-hidden="true"
              />
              <span>Smart Right-Click Context Menu</span>
            </p>
            <p className="max-w-[65ch] text-xs leading-relaxed text-muted-foreground">
              Right-click inside the Step Instructions editor for clipboard
              actions, formatting toggles, and highlight/text color swatches;
              right-click any SOP row, reader step card, image, or link for
              instant shortcuts. Hold{" "}
              <kbd className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground ring-1 ring-inset ring-border">
                Shift
              </kbd>{" "}
              + Right-click anytime to access your browser&apos;s standard menu.
            </p>
          </div>
        </section>
      )}

      <TourVideoModal open={tourOpen} onClose={() => setTourOpen(false)} />
    </div>
  );
}
