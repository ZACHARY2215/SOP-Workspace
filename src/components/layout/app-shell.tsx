"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  FolderKanban,
  GraduationCap,
  Keyboard,
  LayoutDashboard,
  Menu,
  MessageSquare,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
  User,
  Users,
  X,
} from "lucide-react";
import { CommandPalette } from "@/components/layout/command-palette";
import { KeyboardShortcutsDialog } from "@/components/layout/keyboard-shortcuts-dialog";
import {
  NotificationBellButton,
  NotificationInboxDialog,
  useWorkspaceNotifications,
} from "@/components/layout/notification-bell";
import { TourVideoModal } from "@/components/layout/tour-video-modal";
import { BrandMark } from "@/components/ui/brand-mark";
import { NavLink } from "@/components/ui/nav-link";
import { ThemeQuickToggle } from "@/components/ui/theme-toggle";
import {
  canAuthorDraftSop,
  canCreateOrEditSop,
  canManageTeam,
  getInitials,
  ROLE_META,
} from "@/lib/auth/permissions";
import type { AuthenticatedProfile } from "@/lib/auth/session";
import { usePlatformShortcut } from "@/lib/hooks/use-platform-shortcut";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface AppShellProps {
  profile: AuthenticatedProfile;
  children: React.ReactNode;
}

export function AppShell({ profile, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [hasUnreadChat, setHasUnreadChat] = useState(false);
  const { formatShortcut } = usePlatformShortcut();

  const {
    notifications,
    unreadCount,
    handleOpenItem,
    handleMarkAllRead,
  } = useWorkspaceNotifications(profile.id);

  const canCreate = canAuthorDraftSop(profile.role);
  const canPublish = canCreateOrEditSop(profile.role);
  const showTeamLink = canManageTeam(profile.role);
  const displayName = profile.full_name?.trim() || profile.email || "Account";
  const roleMeta = ROLE_META[profile.role];

  useEffect(() => {
    setMobileMenuOpen(false);
    if (pathname.startsWith("/chat")) {
      setHasUnreadChat(false);
    }
  }, [pathname]);

  // Listen lazily for incoming chat messages when user is not inside /chat
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`sidebar-chat-badge-${profile.id}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload) => {
          const row = payload.new as { sender_id?: string | null };
          if (
            row.sender_id &&
            row.sender_id !== profile.id &&
            !window.location.pathname.startsWith("/chat")
          ) {
            setHasUnreadChat(true);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [profile.id]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (
        event.key === "?" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        const target = event.target as HTMLElement | null;
        const tag = target?.tagName;
        const isEditable =
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          Boolean(target?.isContentEditable);
        if (!isEditable && !document.querySelector("dialog[open]")) {
          event.preventDefault();
          setShortcutsOpen((prev) => !prev);
        }
      } else if (event.key === "Escape" && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const isDashboardActive = pathname === "/" || pathname.startsWith("/sops");
  const isTracksActive = pathname.startsWith("/tracks");
  const isRunsActive = pathname.startsWith("/runs");
  const isOpsActive = pathname.startsWith("/ops");
  const isChatActive = pathname.startsWith("/chat");
  const isCategoriesActive = pathname.startsWith("/categories");
  const isTeamActive = pathname.startsWith("/team");
  const isAccountActive = pathname.startsWith("/account");

  return (
    <div className="min-h-svh bg-background text-foreground flex">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="no-print fixed inset-0 z-40 bg-[#080A12]/72 md:hidden"
        />
      )}

      {/* Left Sidebar (240px fixed desktop, slide-over drawer on mobile) */}
      <aside
        aria-label="Sidebar"
        className={cn(
          "no-print fixed inset-y-0 left-0 z-50 flex h-svh w-[240px] shrink-0 flex-col border-r border-border bg-surface transition-transform duration-200 ease-out md:sticky md:top-0 md:translate-x-0",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Top Brand + New SOP + Quick Search */}
        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between px-1">
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BrandMark className="h-6 w-6" />
              <span className="whitespace-nowrap text-sm font-semibold tracking-tight text-foreground">
                SOP Workspace
              </span>
            </Link>

            <div className="flex items-center gap-1">
              <NotificationBellButton
                unreadCount={unreadCount}
                onClick={() => setInboxOpen(true)}
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {canCreate && (
            <NavLink
              href="/sops/new"
              className="inline-flex h-9 w-full items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground shadow-[0_1px_2px_var(--shadow-color-soft),0_2px_8px_var(--shadow-color-soft)] transition-[background-color,transform] duration-150 hover:bg-primary-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              <Plus className="h-4 w-4 stroke-[2.25]" aria-hidden="true" />
              <span>{canPublish ? "New SOP" : "Propose SOP"}</span>
            </NavLink>
          )}

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Open command palette"
            className="flex h-8 w-full items-center justify-between whitespace-nowrap rounded-md bg-surface-elevated px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quick jump...</span>
            </span>
            <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
              {formatShortcut("K")}
            </kbd>
          </button>
        </div>

        {/* Navigation Links (active highlight signal passes past text via full-bleed left indicator) */}
        <nav
          aria-label="Workspace navigation"
          className="flex-1 space-y-1 overflow-y-auto px-3 py-1"
        >
          <NavLink
            href="/"
            aria-current={isDashboardActive ? "page" : undefined}
            className={cn(
              "relative flex items-center justify-between whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isDashboardActive
                ? "bg-surface-hover text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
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
            href="/tracks"
            aria-current={isTracksActive ? "page" : undefined}
            className={cn(
              "relative flex items-center justify-between whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isTracksActive
                ? "bg-surface-hover text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-2.5">
              <GraduationCap
                className={cn(
                  "h-4 w-4 shrink-0",
                  isTracksActive
                    ? "text-accent-indigo"
                    : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span>Training Tracks</span>
            </span>
          </NavLink>

          <NavLink
            href="/runs"
            aria-current={isRunsActive ? "page" : undefined}
            className={cn(
              "relative flex items-center justify-between whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isRunsActive
                ? "bg-surface-hover text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-2.5">
              <ClipboardList
                className={cn(
                  "h-4 w-4 shrink-0",
                  isRunsActive ? "text-accent-indigo" : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span>SOP Runs</span>
            </span>
          </NavLink>

          {canPublish && (
            <NavLink
              href="/ops"
              aria-current={isOpsActive ? "page" : undefined}
              className={cn(
                "relative flex items-center justify-between whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isOpsActive
                  ? "bg-surface-hover text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                  : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
              )}
            >
              <span className="flex items-center gap-2.5">
                <ShieldCheck
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isOpsActive
                      ? "text-accent-indigo"
                      : "text-muted-foreground"
                  )}
                  aria-hidden="true"
                />
                <span>Ops Hub</span>
              </span>
            </NavLink>
          )}

          <NavLink
            href="/chat"
            aria-current={isChatActive ? "page" : undefined}
            className={cn(
              "relative flex items-center justify-between whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isChatActive
                ? "bg-surface-hover text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-2.5">
              <MessageSquare
                className={cn(
                  "h-4 w-4 shrink-0",
                  isChatActive ? "text-accent-indigo" : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span>Team Chat</span>
            </span>
            {hasUnreadChat && (
              <span
                aria-label="New chat messages"
                className="h-2 w-2 rounded-full bg-accent-indigo"
              />
            )}
          </NavLink>

          <NavLink
            href="/categories"
            aria-current={isCategoriesActive ? "page" : undefined}
            className={cn(
              "relative flex items-center justify-between whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isCategoriesActive
                ? "bg-surface-hover text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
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
          </NavLink>

          {showTeamLink && (
            <NavLink
              href="/team"
              aria-current={isTeamActive ? "page" : undefined}
              className={cn(
                "relative flex items-center justify-between whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isTeamActive
                  ? "bg-surface-hover text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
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

        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="flex w-full items-center justify-between whitespace-nowrap rounded-md bg-surface-elevated/80 px-3 py-2 text-xs font-medium text-foreground ring-1 ring-border/70 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <PlayCircle
                className="h-4 w-4 shrink-0 text-accent-indigo"
                aria-hidden="true"
              />
              <span>Watch 2-Min Tour</span>
            </span>
            <span className="rounded bg-[var(--indigo-badge-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--indigo-badge-text)]">
              3D
            </span>
          </button>
        </div>

        {/* Bottom Pinned Account Link + Quick Theme Toggle */}
        <div className="flex items-center gap-2 border-t border-border/70 p-3">
          <NavLink
            href="/account"
            aria-current={isAccountActive ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 items-center gap-2.5 rounded-md p-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
                className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-border"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-hover text-xs font-semibold text-foreground">
                {getInitials(profile.full_name, profile.email)}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-foreground">
                {displayName}
              </p>
              <span
                className={cn(
                  "mt-0.5 inline-block rounded px-1.5 py-0.5 text-[11px] font-medium leading-none",
                  roleMeta.badgeClass
                )}
              >
                {roleMeta.label}
              </span>
            </div>
          </NavLink>

          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex cursor-pointer"
          >
            <Keyboard className="h-4 w-4" aria-hidden="true" />
          </button>

          <ThemeQuickToggle />
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header (compositor-safe solid background) */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background px-4 md:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation"
            aria-expanded={mobileMenuOpen}
            className="-ml-2 rounded-md p-2 text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <Link
            href="/"
            className="flex items-center gap-2 whitespace-nowrap rounded-md px-1 py-0.5 text-sm font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark className="h-5 w-5" />
            <span>SOP Workspace</span>
          </Link>

          <div className="flex items-center gap-1.5">
            <NotificationBellButton
              unreadCount={unreadCount}
              onClick={() => setInboxOpen(true)}
            />
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open quick jump"
              className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            {canCreate && (
              <Link
                href="/sops/new"
                aria-label="Create new SOP"
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New</span>
              </Link>
            )}
          </div>
        </header>

        <main
          className={cn(
            "flex-1 min-w-0",
            !isChatActive && "pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0"
          )}
        >
          {children}
        </main>
      </div>

      {/* Mobile Thumb-Zone Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <NavLink
          href="/"
          aria-current={isDashboardActive ? "page" : undefined}
          className={cn(
            "relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isDashboardActive
              ? "text-accent-indigo before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:rounded-full before:bg-accent-indigo"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Home</span>
        </NavLink>

        <NavLink
          href="/chat"
          aria-current={isChatActive ? "page" : undefined}
          className={cn(
            "relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isChatActive
              ? "text-accent-indigo before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:rounded-full before:bg-accent-indigo"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <span className="relative">
            <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
            {hasUnreadChat && (
              <span
                aria-label="New chat messages"
                className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-accent-indigo"
              />
            )}
          </span>
          <span>Chat</span>
        </NavLink>

        <NavLink
          href="/categories"
          aria-current={isCategoriesActive ? "page" : undefined}
          className={cn(
            "relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isCategoriesActive
              ? "text-accent-indigo before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:rounded-full before:bg-accent-indigo"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <FolderKanban className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Categories</span>
        </NavLink>

        {showTeamLink && (
          <NavLink
            href="/team"
            aria-current={isTeamActive ? "page" : undefined}
            className={cn(
              "relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isTeamActive
                ? "text-accent-indigo before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:rounded-full before:bg-accent-indigo"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Team</span>
          </NavLink>
        )}

        <NavLink
          href="/account"
          aria-current={isAccountActive ? "page" : undefined}
          className={cn(
            "relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isAccountActive
              ? "text-accent-indigo before:absolute before:inset-x-4 before:top-0 before:h-0.5 before:rounded-full before:bg-accent-indigo"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <User className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Account</span>
        </NavLink>
      </nav>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenTour={() => setTourOpen(true)}
        canCreate={canCreate}
        canManageTeam={showTeamLink}
        canAccessOps={canPublish}
      />

      <TourVideoModal
        open={tourOpen}
        onClose={() => setTourOpen(false)}
      />

      <KeyboardShortcutsDialog
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <NotificationInboxDialog
        open={inboxOpen}
        onClose={() => setInboxOpen(false)}
        notifications={notifications}
        unreadCount={unreadCount}
        onOpenItem={handleOpenItem}
        onMarkAllRead={handleMarkAllRead}
      />
    </div>
  );
}
