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
  Users,
  X,
} from "lucide-react";
import {
  canCreateOrEditSop,
  canManageTeam,
  getInitials,
  ROLE_META,
} from "@/lib/auth/permissions";
import type { AuthenticatedProfile } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

interface AppShellProps {
  profile: AuthenticatedProfile;
  categoryCount: number;
  children: React.ReactNode;
}

export function AppShell({
  profile,
  categoryCount,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const canCreate = canCreateOrEditSop(profile.role);
  const showTeamLink = canManageTeam(profile.role);
  const displayName = profile.full_name?.trim() || profile.email || "Account";
  const roleMeta = ROLE_META[profile.role];

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const isDashboardActive = pathname === "/" || pathname.startsWith("/sops");
  const isCategoriesActive = pathname.startsWith("/categories");
  const isTeamActive = pathname.startsWith("/team");
  const isAccountActive = pathname.startsWith("/account");

  return (
    <div className="min-h-[100dvh] bg-[#0F0F0F] text-[#F5F5F5] flex">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs md:hidden"
        />
      )}

      {/* Left Sidebar (240px fixed desktop, slide-over drawer on mobile) */}
      <aside
        aria-label="Sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-[240px] shrink-0 flex-col border-r border-[#2A2A2A] bg-[#171717] transition-transform duration-200 ease-out md:sticky md:top-0 md:translate-x-0",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Top Brand + + New SOP */}
        <div className="space-y-4 p-4">
          <div className="flex items-center justify-between px-1">
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#2A2A2A] bg-[#1E1E1E]">
                <Layers className="h-4 w-4 text-[#F5F5F5]" aria-hidden="true" />
              </div>
              <span className="text-sm font-semibold tracking-tight text-[#F5F5F5]">
                SOP Workspace
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="rounded-lg p-1.5 text-[#A1A1AA] transition-colors hover:bg-[#1E1E1E] hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] md:hidden cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {canCreate && (
            <Link
              href="/sops/new"
              className="inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#F5F5F5] px-4 text-sm font-medium text-[#0F0F0F] shadow-xs transition-[background-color,transform] duration-150 hover:bg-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#171717]"
            >
              <Plus className="h-4 w-4 stroke-[2.25]" aria-hidden="true" />
              <span>New SOP</span>
            </Link>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Workspace navigation"
          className="flex-1 space-y-1 overflow-y-auto px-3 py-1"
        >
          <Link
            href="/"
            aria-current={isDashboardActive ? "page" : undefined}
            className={cn(
              "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]",
              isDashboardActive
                ? "bg-[#242424] text-[#F5F5F5]"
                : "text-[#A1A1AA] hover:bg-[#1E1E1E] hover:text-[#F5F5F5]"
            )}
          >
            <span className="flex items-center gap-2.5">
              <LayoutDashboard
                className={cn(
                  "h-4 w-4 shrink-0",
                  isDashboardActive ? "text-[#6366F1]" : "text-[#A1A1AA]"
                )}
                aria-hidden="true"
              />
              <span>Dashboard</span>
            </span>
          </Link>

          <Link
            href="/categories"
            aria-current={isCategoriesActive ? "page" : undefined}
            className={cn(
              "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]",
              isCategoriesActive
                ? "bg-[#242424] text-[#F5F5F5]"
                : "text-[#A1A1AA] hover:bg-[#1E1E1E] hover:text-[#F5F5F5]"
            )}
          >
            <span className="flex items-center gap-2.5">
              <FolderKanban
                className={cn(
                  "h-4 w-4 shrink-0",
                  isCategoriesActive ? "text-[#6366F1]" : "text-[#A1A1AA]"
                )}
                aria-hidden="true"
              />
              <span>Categories</span>
            </span>
            <span className="rounded-md border border-[#2A2A2A] bg-[#1E1E1E] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-[#A1A1AA]">
              {categoryCount}
            </span>
          </Link>

          {showTeamLink && (
            <Link
              href="/team"
              aria-current={isTeamActive ? "page" : undefined}
              className={cn(
                "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]",
                isTeamActive
                  ? "bg-[#242424] text-[#F5F5F5]"
                  : "text-[#A1A1AA] hover:bg-[#1E1E1E] hover:text-[#F5F5F5]"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Users
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isTeamActive ? "text-[#6366F1]" : "text-[#A1A1AA]"
                  )}
                  aria-hidden="true"
                />
                <span>Team</span>
              </span>
            </Link>
          )}
        </nav>

        {/* Bottom Pinned Account Link */}
        <div className="border-t border-[#2A2A2A] p-3">
          <Link
            href="/account"
            aria-current={isAccountActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl p-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]",
              isAccountActive
                ? "bg-[#242424]"
                : "hover:bg-[#1E1E1E]"
            )}
          >
            {profile.signedAvatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.signedAvatarUrl}
                alt={displayName}
                className="h-9 w-9 shrink-0 rounded-full border border-[#2A2A2A] object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#2A2A2A] bg-[#242424] text-xs font-semibold text-[#F5F5F5]">
                {getInitials(profile.full_name, profile.email)}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-[#F5F5F5]">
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
          </Link>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#2A2A2A] bg-[#0F0F0F]/90 px-4 backdrop-blur-md md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation"
            aria-expanded={mobileMenuOpen}
            className="-ml-2 rounded-lg p-2 text-[#A1A1AA] transition-colors hover:bg-[#1E1E1E] hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Link
            href="/"
            className="text-sm font-semibold tracking-tight text-[#F5F5F5]"
          >
            SOP Workspace
          </Link>

          {canCreate ? (
            <Link
              href="/sops/new"
              aria-label="Create new SOP"
              className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-full bg-[#F5F5F5] px-3 text-xs font-medium text-[#0F0F0F] transition-colors hover:bg-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New</span>
            </Link>
          ) : (
            <div className="w-8" aria-hidden="true" />
          )}
        </header>

        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
