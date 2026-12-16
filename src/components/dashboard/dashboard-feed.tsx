"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { deleteSopAction } from "@/app/(workspace)/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import {
  canCreateOrEditSop,
  canDeleteSop,
  formatRelativeDate,
} from "@/lib/auth/permissions";
import type { SopStatus, UserRole } from "@/lib/types/database";
import { cn } from "@/lib/utils";

export interface DashboardCategory {
  id: string;
  name: string;
}

export interface DashboardSop {
  id: string;
  title: string;
  category_id: string;
  status: SopStatus;
  created_by: string | null;
  author_name: string;
  updated_at: string;
  step_count: number;
  searchable_step_text: string;
}

interface DashboardFeedProps {
  categories: DashboardCategory[];
  initialSops: DashboardSop[];
  currentUserId: string;
  userRole: UserRole;
}

export function DashboardFeed({
  categories,
  initialSops,
  currentUserId,
  userRole,
}: DashboardFeedProps) {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [sops, setSops] = useState<DashboardSop[]>(initialSops);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [sopToDelete, setSopToDelete] = useState<DashboardSop | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  const canCreateOrEdit = canCreateOrEditSop(userRole);

  useEffect(() => {
    setSops(initialSops);
  }, [initialSops]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName;
      if (
        tagName === "INPUT" ||
        tagName === "TEXTAREA" ||
        tagName === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const filteredSops = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return sops.filter((sop) => {
      if (
        selectedCategoryId !== "all" &&
        sop.category_id !== selectedCategoryId
      ) {
        return false;
      }
      if (!query) return true;
      return (
        sop.title.toLowerCase().includes(query) ||
        sop.searchable_step_text.toLowerCase().includes(query)
      );
    });
  }, [sops, searchQuery, selectedCategoryId]);

  const groupedSections = useMemo(() => {
    const hasQuery = searchQuery.trim().length > 0;
    return categories
      .map((category) => ({
        category,
        items: filteredSops.filter((sop) => sop.category_id === category.id),
      }))
      .filter((section) => {
        if (selectedCategoryId !== "all") {
          return section.category.id === selectedCategoryId;
        }
        if (hasQuery) {
          return section.items.length > 0;
        }
        return true;
      });
  }, [categories, filteredSops, searchQuery, selectedCategoryId]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedCategoryId !== "all";

  const handleConfirmDelete = () => {
    if (!sopToDelete) return;
    const target = sopToDelete;

    startDeleteTransition(async () => {
      const result = await deleteSopAction(target.id);
      if (result.error) {
        toast.error(result.error);
        setSopToDelete(null);
        return;
      }

      setSops((prev) => prev.filter((item) => item.id !== target.id));
      setSopToDelete(null);
      toast.success(`Deleted "${target.title}"`);
      router.refresh();
    });
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-8 sm:px-8 space-y-8">
      {/* Top Bar: Title + Search + Category Filter Pills */}
      <header className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-[#F5F5F5]">
              Workspace SOPs
            </h1>
            <p className="text-sm text-[#A1A1AA]">
              Standard operating procedures organized by category.
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]"
              aria-hidden="true"
            />
            <Input
              ref={searchInputRef}
              type="search"
              aria-label="Search SOPs"
              enterKeyHint="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search SOPs or step content..."
              className="pl-10 pr-9"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#A1A1AA] transition-colors hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Pills */}
        <div
          role="group"
          aria-label="Filter by category"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          <button
            type="button"
            aria-pressed={selectedCategoryId === "all"}
            onClick={() => setSelectedCategoryId("all")}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] cursor-pointer",
              selectedCategoryId === "all"
                ? "border-[#F5F5F5] bg-[#F5F5F5] text-[#0F0F0F]"
                : "border-[#2A2A2A] bg-[#171717] text-[#A1A1AA] hover:border-[#3A3A3A] hover:text-[#F5F5F5]"
            )}
          >
            All ({sops.length})
          </button>

          {categories.map((category) => {
            const isSelected = selectedCategoryId === category.id;
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedCategoryId(category.id)}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] cursor-pointer",
                  isSelected
                    ? "border-[#F5F5F5] bg-[#F5F5F5] text-[#0F0F0F]"
                    : "border-[#2A2A2A] bg-[#171717] text-[#A1A1AA] hover:border-[#3A3A3A] hover:text-[#F5F5F5]"
                )}
              >
                {category.name}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content (Category-Grouped Feed or Empty States) */}
      {sops.length === 0 && categories.length === 0 ? (
        <div className="rounded-2xl border border-[#2A2A2A] bg-[#171717] px-6 py-16 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E]">
            <FileText className="h-5 w-5 text-[#A1A1AA]" aria-hidden="true" />
          </div>
          <h2 className="text-base font-medium text-[#F5F5F5]">
            Your workspace is empty
          </h2>
          <p className="mx-auto max-w-sm text-sm text-[#A1A1AA]">
            {canCreateOrEdit
              ? "Create your first category and standard operating procedure to start documenting workflows."
              : "Published SOPs from your team will appear here once created."}
          </p>
          {canCreateOrEdit && (
            <div className="pt-2">
              <Link
                href="/sops/new"
                className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full bg-[#F5F5F5] px-5 text-sm font-medium text-[#0F0F0F] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>New SOP</span>
              </Link>
            </div>
          )}
        </div>
      ) : groupedSections.length === 0 ||
        (hasActiveFilters && filteredSops.length === 0) ? (
        <div className="rounded-2xl border border-[#2A2A2A] bg-[#171717] px-6 py-16 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E]">
            <Search className="h-5 w-5 text-[#A1A1AA]" aria-hidden="true" />
          </div>
          <h2 className="text-base font-medium text-[#F5F5F5]">
            No matching SOPs
          </h2>
          <p className="mx-auto max-w-sm text-sm text-[#A1A1AA]">
            {searchQuery.trim()
              ? `No procedures matched "${searchQuery.trim()}". Try another keyword or clear your filters.`
              : "No SOPs exist in this category yet."}
          </p>
          <div className="pt-2 flex items-center justify-center gap-2.5">
            {hasActiveFilters && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategoryId("all");
                }}
              >
                Clear filters
              </Button>
            )}
            {canCreateOrEdit && !searchQuery.trim() && (
              <Link
                href="/sops/new"
                className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl bg-[#F5F5F5] px-4 text-sm font-medium text-[#0F0F0F] transition-colors hover:bg-white"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>New SOP</span>
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-9">
          {groupedSections.map(({ category, items }) => (
            <section key={category.id} className="space-y-3.5">
              {/* Category Header with Full-Width Horizontal Divider Line */}
              <div className="flex items-center gap-4">
                <h2 className="shrink-0 text-sm font-medium text-[#F5F5F5]">
                  {category.name}
                </h2>
                <div className="h-px flex-1 bg-[#2A2A2A]" aria-hidden="true" />
                <span className="shrink-0 text-xs tabular-nums text-[#A1A1AA]">
                  {items.length} {items.length === 1 ? "SOP" : "SOPs"}
                </span>
              </div>

              {items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#2A2A2A] px-5 py-4 text-xs text-[#A1A1AA]">
                  No SOPs in this category yet.
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {items.map((sop) => {
                    const showDelete = canDeleteSop(
                      userRole,
                      sop.created_by,
                      currentUserId
                    );

                    return (
                      <li
                        key={sop.id}
                        className="group relative flex flex-col justify-between gap-3 rounded-xl border border-[#2A2A2A] bg-[#1E1E1E] px-5 py-4 transition-[background-color,border-color,transform] duration-150 hover:-translate-y-[1px] hover:border-[#3A3A3A] hover:bg-[#242424] sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/sops/${sop.id}`}
                              className="truncate text-[15px] font-medium text-[#F5F5F5] focus-visible:outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-[#6366F1]"
                            >
                              {sop.title}
                            </Link>
                            {sop.status === "draft" && (
                              <Badge variant="draft">Draft</Badge>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#A1A1AA]">
                            <span>By {sop.author_name}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              Updated {formatRelativeDate(sop.updated_at)}
                            </span>
                          </div>
                        </div>

                        <div className="relative z-10 flex shrink-0 items-center justify-between gap-2.5 sm:justify-end">
                          <span className="rounded-full border border-[#2A2A2A] bg-[#171717] px-2.5 py-1 text-xs font-medium tabular-nums text-[#A1A1AA]">
                            {sop.step_count}{" "}
                            {sop.step_count === 1 ? "step" : "steps"}
                          </span>

                          {canCreateOrEdit && (
                            <div className="flex items-center gap-1 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                              <Link
                                href={`/sops/${sop.id}/edit`}
                                aria-label={`Edit ${sop.title}`}
                                className="rounded-lg p-2 text-[#A1A1AA] transition-colors hover:bg-[#2A2A2E] hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </Link>
                              {showDelete && (
                                <button
                                  type="button"
                                  onClick={() => setSopToDelete(sop)}
                                  aria-label={`Delete ${sop.title}`}
                                  className="rounded-lg p-2 text-[#A1A1AA] transition-colors hover:bg-red-500/10 hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] cursor-pointer"
                                >
                                  <Trash2
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(sopToDelete)}
        title="Delete SOP"
        description={
          sopToDelete
            ? `Are you sure you want to permanently delete "${sopToDelete.title}"? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete SOP"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setSopToDelete(null);
        }}
      />
    </div>
  );
}
