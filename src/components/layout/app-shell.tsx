"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FolderKanban,
  Layers,
  LayoutDashboard,
  Menu,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import {
  CommandPalette,
  type CommandCategoryItem,
  type CommandSopItem,
} from "@/components/layout/command-palette";
import { SopCoachmark } from "@/components/sops/sop-coachmark";
import { NavLink } from "@/components/ui/nav-link";
import { ThemeQuickToggle } from "@/components/ui/theme-toggle";
import {
  canCreateOrEditSop,
  canManageTeam,
  getInitials,
  ROLE_META,
} from "@/lib/auth/permissions";
import type { AuthenticatedProfile } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

const NEW_SOP_COACHMARK_KEY = "sop_coachmark_new_sop_dismissed";

interface AppShellProps {
  profile: AuthenticatedProfile;
  categoryCount: number;
  totalSopCount: number;
  commandSops: CommandSopItem[];
  commandCategories: CommandCategoryItem[];
  children: React.ReactNode;
}

export function AppShell({
  profile,
  categoryCount,
  totalSopCount,
  commandSops,
  commandCategories,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [showNewSopCoachmark, setShowNewSopCoachmark] = useState(false);

  const canCreate = canCreateOrEditSop(profile.role);
  const showTeamLink = canManageTeam(profile.role);
  const displayName = profile.full_name?.trim() || profile.email || "Account";
  const roleMeta = ROLE_META[profile.role];

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!canCreate || totalSopCount > 0 || pathname !== "/") {
      setShowNewSopCoachmark(false);
      return;
    }
    try {
      const dismissed = localStorage.getItem(NEW_SOP_COACHMARK_KEY);
      if (!dismissed) {
        setShowNewSopCoachmark(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, [canCreate, pathname, totalSopCount]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (event.key === "Escape" && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const dismissNewSopCoachmark = () => {
    setShowNewSopCoachmark(false);
    try {
      localStorage.setItem(NEW_SOP_COACHMARK_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  };

  const isDashboardActive = pathname === "/" || pathname.startsWith("/sops");
  const isCategoriesActive = pathname.startsWith("/categories");
  const isTeamActive = pathname.startsWith("/team");
  const isAccountActive = pathname.startsWith("/account");

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="no-print fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden"
        />
      )}

      {/* Left Sidebar (240px fixed desktop, slide-over drawer on mobile) */}
      <aside
        aria-label="Sidebar"
        className={cn(
          "no-print fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-[240px] shrink-0 flex-col border-r border-border bg-surface transition-transform duration-200 ease-out md:sticky md:top-0 md:translate-x-0",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Top Brand + + New SOP + Quick Search */}
        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between px-1">
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface-elevated">
                <Layers className="h-4 w-4 text-foreground" aria-hidden="true" />
              </div>
              <span className="text-sm font-semibold tracking-tight text-foreground">
                SOP Workspace
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {canCreate && (
            <div className="relative">
              <NavLink
                href="/sops/new"
                className="inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-xs transition-[background-color,transform] duration-150 hover:bg-primary-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                <Plus className="h-4 w-4 stroke-[2.25]" aria-hidden="true" />
                <span>New SOP</span>
              </NavLink>

              {showNewSopCoachmark && (
                <SopCoachmark
                  title="Create your first SOP"
                  description="Click here to open the step-by-step builder, upload or paste screenshots, and publish guides for your team."
                  arrowSide="top"
                  onNext={dismissNewSopCoachmark}
                  onSkip={dismissNewSopCoachmark}
                  className="hidden md:block absolute left-0 top-full mt-2.5"
                />
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Open command palette"
            className="flex h-9 w-full items-center justify-between rounded-xl border border-border bg-surface-elevated px-3 text-xs text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quick jump...</span>
            </span>
            <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Workspace navigation"
          className="flex-1 space-y-1 overflow-y-auto px-3 py-1"
        >
          <NavLink
            href="/"
            aria-current={isDashboardActive ? "page" : undefined}
            className={cn(
              "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isDashboardActive
                ? "bg-surface-hover text-foreground"
                : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-2.5">
              <LayoutDashboard
                className={cn(
                  "h-4 w-4 shrink-0",
                  isDashboardActive
                    ? "text-accent-indigo"
                    : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span>Dashboard</span>
            </span>
          </NavLink>

          <NavLink
            href="/categories"
            aria-current={isCategoriesActive ? "page" : undefined}
            className={cn(
              "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isCategoriesActive
                ? "bg-surface-hover text-foreground"
                : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-2.5">
              <FolderKanban
                className={cn(
                  "h-4 w-4 shrink-0",
                  isCategoriesActive
                    ? "text-accent-indigo"
                    : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span>Categories</span>
            </span>
            <span className="rounded-md border border-border bg-surface-elevated px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
              {categoryCount}
            </span>
          </NavLink>

          {showTeamLink && (
            <NavLink
              href="/team"
              aria-current={isTeamActive ? "page" : undefined}
              className={cn(
                "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isTeamActive
                  ? "bg-surface-hover text-foreground"
                  : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Users
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isTeamActive
                      ? "text-accent-indigo"
                      : "text-muted-foreground"
                  )}
                  aria-hidden="true"
                />
                <span>Team</span>
              </span>
            </NavLink>
          )}
        </nav>

        {/* Bottom Pinned Account Link + Quick Theme Toggle */}
        <div className="flex items-center gap-2 border-t border-border p-3">
          <NavLink
            href="/account"
            aria-current={isAccountActive ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isAccountActive
                ? "bg-surface-hover"
                : "hover:bg-surface-elevated"
            )}
          >
            {profile.signedAvatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.signedAvatarUrl}
                alt={displayName}
                className="h-8 w-8 shrink-0 rounded-full border border-border object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-hover text-xs font-semibold text-foreground">
                {getInitials(profile.full_name, profile.email)}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-foreground">
                {displayName}
              </p>
              <span
                className={cn(
                  "mt-0.5 inline-block rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none",
                  roleMeta.badgeClass
                )}
              >
                {roleMeta.label}
              </span>
            </div>
          </NavLink>

          <ThemeQuickToggle />
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-md md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation"
            aria-expanded={mobileMenuOpen}
            className="-ml-2 rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Link
            href="/"
            className="text-sm font-semibold tracking-tight text-foreground"
          >
            SOP Workspace
          </Link>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open quick jump"
              className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground cursor-pointer"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            {canCreate && (
              <Link
                href="/sops/new"
                aria-label="Create new SOP"
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New</span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        sops={commandSops}
        categories={commandCategories}
        canCreate={canCreate}
        canManageTeam={showTeamLink}
      />
    </div>
  );
}
