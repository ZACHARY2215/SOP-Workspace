"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  Keyboard,
  LayoutDashboard,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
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
import { ContextMenuProvider } from "@/components/ui/context-menu";
import { MorphIcon } from "@/components/ui/interaction-kit";
import { NavLink } from "@/components/ui/nav-link";
import { StorageImage } from "@/components/ui/storage-image";
import { ThemeQuickToggle } from "@/components/ui/theme-toggle";
import { Tooltip } from "@/components/ui/tooltip";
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
  const [tourCardDismissed, setTourCardDismissed] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [hasUnreadChat, setHasUnreadChat] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { formatShortcut } = usePlatformShortcut();

  useEffect(() => {
    try {
      if (localStorage.getItem("sop_sidebar_collapsed") === "1") {
        setSidebarCollapsed(true);
      }
      if (localStorage.getItem("sop_tour_card_dismissed") === "1") {
        setTourCardDismissed(true);
      }
    } catch {
      // Ignore unavailable localStorage
    }
  }, []);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("sop_sidebar_collapsed", next ? "1" : "0");
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const dismissTourCard = () => {
    setTourCardDismissed(true);
    try {
      localStorage.setItem("sop_tour_card_dismissed", "1");
    } catch {
      // Ignore storage error
    }
  };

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

  const isDashboardActive =
    pathname === "/" ||
    (pathname.startsWith("/sops") && !pathname.startsWith("/sops/new"));
  const isNewSopActive = pathname.startsWith("/sops/new");
  const isTracksActive = pathname.startsWith("/tracks");
  const isRunsActive = pathname.startsWith("/runs");
  const isOpsActive = pathname.startsWith("/ops");
  const isChatActive = pathname.startsWith("/chat");
  const isCategoriesActive = pathname.startsWith("/categories");
  const isTeamActive = pathname.startsWith("/team");
  const isHelpActive = pathname.startsWith("/help");
  const isAccountActive = pathname.startsWith("/account");

  const isRailCompact = sidebarCollapsed && !mobileMenuOpen;

  const navItemClass = (active: boolean) =>
    cn(
      "flex h-9 items-center whitespace-nowrap rounded-lg text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      isRailCompact ? "justify-center px-0" : "justify-between px-3",
      active
        ? "bg-surface-hover font-medium text-foreground"
        : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
    );

  return (
    <ContextMenuProvider
      onOpenCommandPalette={() => setCommandOpen(true)}
      onOpenShortcuts={() => setShortcutsOpen(true)}
      canCreateSop={canCreate}
    >
      <div className="min-h-svh bg-background text-foreground flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3.5 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:ring-2 focus:ring-ring focus:shadow-[0_4px_12px_var(--shadow-color-strong)]"
      >
        Skip to main content
      </a>

      {/* Mobile Drawer Scrim */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="no-print fixed inset-0 z-40 bg-black/65 md:hidden"
        />
      )}

      {/* Google AI Studio Matte Sidebar */}
      <aside
        aria-label="Sidebar"
        className={cn(
          "no-print fixed inset-y-0 left-0 z-50 flex h-svh w-[240px] shrink-0 flex-col border-r border-border bg-surface transition-[width,transform] duration-200 ease-out md:sticky md:top-0 md:translate-x-0",
          isRailCompact ? "md:w-[64px]" : "md:w-[240px]",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Top Brand + Collapse Control */}
        <div
          className={cn(
            "flex items-center justify-between px-3.5 py-3.5",
            isRailCompact && "md:flex-col md:gap-2 md:px-2"
          )}
        >
          <Link
            href="/"
            title="SOP Workspace"
            className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark className="h-6 w-6 shrink-0" />
            <span
              className={cn(
                "whitespace-nowrap text-[14px] font-semibold tracking-tight text-foreground",
                isRailCompact && "md:hidden"
              )}
            >
              SOP Workspace
            </span>
          </Link>

          <div className="flex items-center gap-1">
            <Tooltip
              content={
                sidebarCollapsed
                  ? "Expand navigation rail"
                  : "Collapse navigation rail"
              }
              side="bottom"
            >
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                aria-label={
                  sidebarCollapsed
                    ? "Expand navigation rail"
                    : "Collapse navigation rail"
                }
                aria-pressed={sidebarCollapsed}
                className="hidden h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex cursor-pointer"
              >
                <MorphIcon stateKey={sidebarCollapsed ? "open" : "close"}>
                  {sidebarCollapsed ? (
                    <PanelLeftOpen className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                  ) : (
                    <PanelLeftClose className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
                  )}
                </MorphIcon>
              </button>
            </Tooltip>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Grouped Quiet Navigation (matches Google AI Studio flat active pill, zero left border line) */}
        <nav
          aria-label="Workspace navigation"
          className={cn(
            "flex-1 overflow-y-auto px-2.5 pb-3",
            isRailCompact && "md:px-2"
          )}
        >
          <div>
            {!isRailCompact && (
              <p className="mb-1.5 px-3 text-[11px] font-medium text-muted-foreground">
                Workspace
              </p>
            )}
            <div className="space-y-0.5">
              <NavLink
                href="/"
                title="Dashboard"
                aria-current={isDashboardActive ? "page" : undefined}
                className={navItemClass(isDashboardActive)}
              >
                <span className="flex items-center gap-2.5">
                  <LayoutDashboard
                    className="h-4 w-4 shrink-0 stroke-[1.5]"
                    aria-hidden="true"
                  />
                  <span className={cn(isRailCompact && "md:hidden")}>
                    Dashboard
                  </span>
                </span>
              </NavLink>

              {canCreate && (
                <NavLink
                  href="/sops/new"
                  title={canPublish ? "New SOP" : "Propose SOP"}
                  aria-current={isNewSopActive ? "page" : undefined}
                  className={navItemClass(isNewSopActive)}
                >
                  <span className="flex items-center gap-2.5">
                    <Plus
                      className="h-4 w-4 shrink-0 stroke-[1.75]"
                      aria-hidden="true"
                    />
                    <span className={cn(isRailCompact && "md:hidden")}>
                      {canPublish ? "New SOP" : "Propose SOP"}
                    </span>
                  </span>
                </NavLink>
              )}

              <NavLink
                href="/tracks"
                title="Training Tracks"
                aria-current={isTracksActive ? "page" : undefined}
                className={navItemClass(isTracksActive)}
              >
                <span className="flex items-center gap-2.5">
                  <GraduationCap
                    className="h-4 w-4 shrink-0 stroke-[1.5]"
                    aria-hidden="true"
                  />
                  <span className={cn(isRailCompact && "md:hidden")}>
                    Training Tracks
                  </span>
                </span>
              </NavLink>

              <NavLink
                href="/runs"
                title="SOP Runs"
                aria-current={isRunsActive ? "page" : undefined}
                className={navItemClass(isRunsActive)}
              >
                <span className="flex items-center gap-2.5">
                  <ClipboardList
                    className="h-4 w-4 shrink-0 stroke-[1.5]"
                    aria-hidden="true"
                  />
                  <span className={cn(isRailCompact && "md:hidden")}>
                    SOP Runs
                  </span>
                </span>
              </NavLink>
            </div>
          </div>

          <div className="mt-5">
            {!isRailCompact && (
              <p className="mb-1.5 px-3 text-[11px] font-medium text-muted-foreground">
                Operations
              </p>
            )}
            <div className="space-y-0.5">
              <NavLink
                href="/chat"
                title="Team Chat"
                aria-current={isChatActive ? "page" : undefined}
                className={navItemClass(isChatActive)}
              >
                <span className="flex items-center gap-2.5">
                  <span className="relative">
                    <MessageSquare
                      className="h-4 w-4 shrink-0 stroke-[1.5]"
                      aria-hidden="true"
                    />
                    {hasUnreadChat && isRailCompact && (
                      <span
                        aria-label="New chat messages"
                        className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-foreground"
                      />
                    )}
                  </span>
                  <span className={cn(isRailCompact && "md:hidden")}>
                    Team Chat
                  </span>
                </span>
                {hasUnreadChat && !isRailCompact && (
                  <span
                    aria-label="New chat messages"
                    className="h-1.5 w-1.5 rounded-full bg-foreground"
                  />
                )}
              </NavLink>

              {canPublish && (
                <NavLink
                  href="/ops"
                  title="Ops Hub"
                  aria-current={isOpsActive ? "page" : undefined}
                  className={navItemClass(isOpsActive)}
                >
                  <span className="flex items-center gap-2.5">
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 stroke-[1.5]"
                      aria-hidden="true"
                    />
                    <span className={cn(isRailCompact && "md:hidden")}>
                      Ops Hub
                    </span>
                  </span>
                </NavLink>
              )}
            </div>
          </div>

          <div className="mt-5">
            {!isRailCompact && (
              <p className="mb-1.5 px-3 text-[11px] font-medium text-muted-foreground">
                Manage
              </p>
            )}
            <div className="space-y-0.5">
              <NavLink
                href="/categories"
                title="Categories"
                aria-current={isCategoriesActive ? "page" : undefined}
                className={navItemClass(isCategoriesActive)}
              >
                <span className="flex items-center gap-2.5">
                  <FolderKanban
                    className="h-4 w-4 shrink-0 stroke-[1.5]"
                    aria-hidden="true"
                  />
                  <span className={cn(isRailCompact && "md:hidden")}>
                    Categories
                  </span>
                </span>
              </NavLink>

              {showTeamLink && (
                <NavLink
                  href="/team"
                  title="Team"
                  aria-current={isTeamActive ? "page" : undefined}
                  className={navItemClass(isTeamActive)}
                >
                  <span className="flex items-center gap-2.5">
                    <Users
                      className="h-4 w-4 shrink-0 stroke-[1.5]"
                      aria-hidden="true"
                    />
                    <span className={cn(isRailCompact && "md:hidden")}>
                      Team
                    </span>
                  </span>
                </NavLink>
              )}

              <NavLink
                href="/help"
                title="Help & Guide"
                aria-current={isHelpActive ? "page" : undefined}
                className={navItemClass(isHelpActive)}
              >
                <span className="flex items-center gap-2.5">
                  <HelpCircle
                    className="h-4 w-4 shrink-0 stroke-[1.5]"
                    aria-hidden="true"
                  />
                  <span className={cn(isRailCompact && "md:hidden")}>
                    Help &amp; Guide
                  </span>
                </span>
              </NavLink>
            </div>
          </div>
        </nav>

        {/* Subtle Dismissible Tour Callout Card (like Google AI Studio bottom card) */}
        {!tourCardDismissed && !isRailCompact && (
          <div className="mx-2.5 mb-2.5 rounded-lg bg-surface-elevated p-3 ring-1 ring-border">
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setTourOpen(true);
                }}
                className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded cursor-pointer"
              >
                <p className="text-xs font-medium text-foreground">
                  Product tour
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  Watch the 2-minute walkthrough
                </p>
              </button>
              <button
                type="button"
                onClick={dismissTourCard}
                aria-label="Dismiss product tour card"
                className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Quiet 4-Icon Utility Strip */}
        <div
          className={cn(
            "flex items-center border-t border-border px-2.5 py-2",
            isRailCompact ? "md:flex-col md:gap-1.5" : "justify-around"
          )}
        >
          <NotificationBellButton
            unreadCount={unreadCount}
            onClick={() => setInboxOpen(true)}
          />

          <Tooltip content={`Quick jump (${formatShortcut("K")})`}>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
              className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <Search className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
            </button>
          </Tooltip>

          {!isRailCompact && (
            <Tooltip content="Keyboard shortcuts (?)">
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                aria-label="Keyboard shortcuts"
                className="hidden h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex cursor-pointer"
              >
                <Keyboard className="h-4 w-4 stroke-[1.5]" aria-hidden="true" />
              </button>
            </Tooltip>
          )}

          <ThemeQuickToggle />
        </div>

        {/* Bottom Pinned Account Row */}
        <div className="border-t border-border p-2.5">
          <NavLink
            href="/account"
            title={`${displayName} (${roleMeta.label})`}
            aria-current={isAccountActive ? "page" : undefined}
            className={cn(
              "flex min-w-0 items-center gap-2.5 rounded-lg p-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isRailCompact && "md:justify-center",
              isAccountActive
                ? "bg-surface-hover"
                : "hover:bg-surface-elevated"
            )}
          >
            {profile.signedAvatarUrl ? (
              <StorageImage
                src={profile.signedAvatarUrl}
                alt={displayName}
                width={28}
                height={28}
                sizes="28px"
                className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-border"
              />
            ) : (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-[11px] font-medium text-foreground ring-1 ring-border">
                {getInitials(profile.full_name, profile.email)}
              </div>
            )}

            <div className={cn("min-w-0 flex-1", isRailCompact && "md:hidden")}>
              <p className="truncate text-xs font-medium text-foreground">
                {displayName}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {roleMeta.label}
              </p>
            </div>
          </NavLink>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header (compositor-safe solid background, 44px+ touch targets) */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background px-3 md:hidden">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              aria-expanded={mobileMenuOpen}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <Link
              href="/"
              className="flex items-center gap-2 whitespace-nowrap rounded-md px-1 py-1 text-sm font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BrandMark className="h-5 w-5" />
              <span>SOP Workspace</span>
            </Link>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTourOpen(true)}
              aria-label="Watch product tour"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <PlayCircle className="h-5 w-5" aria-hidden="true" />
            </button>
            <NotificationBellButton
              unreadCount={unreadCount}
              onClick={() => setInboxOpen(true)}
            />
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open quick jump"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            "flex-1 min-w-0 focus:outline-none",
            !isChatActive &&
              "pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0"
          )}
        >
          {children}
        </main>
      </div>

      {/* Mobile Thumb-Zone Bottom Navigation (Home, Runs, + New / Tracks, Chat, Profile) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-border bg-surface px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <NavLink
          href="/"
          aria-current={isDashboardActive ? "page" : undefined}
          className="flex min-h-[60px] min-w-0 flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className={cn(
              "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
              isDashboardActive
                ? "bg-surface-hover text-foreground"
                : "text-muted-foreground"
            )}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
          </span>
          <span
            className={
              isDashboardActive
                ? "font-medium text-foreground"
                : "text-muted-foreground"
            }
          >
            Home
          </span>
        </NavLink>

        <NavLink
          href="/runs"
          aria-current={isRunsActive ? "page" : undefined}
          className="flex min-h-[60px] min-w-0 flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className={cn(
              "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
              isRunsActive
                ? "bg-surface-hover text-foreground"
                : "text-muted-foreground"
            )}
          >
            <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
          </span>
          <span
            className={
              isRunsActive
                ? "font-medium text-foreground"
                : "text-muted-foreground"
            }
          >
            Runs
          </span>
        </NavLink>

        {canCreate ? (
          <NavLink
            href="/sops/new"
            aria-label={canPublish ? "Create new SOP" : "Propose SOP"}
            className="flex min-h-[60px] min-w-0 flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex h-8 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Plus className="h-4 w-4 stroke-[2]" aria-hidden="true" />
            </span>
            <span>New</span>
          </NavLink>
        ) : (
          <NavLink
            href="/tracks"
            aria-current={isTracksActive ? "page" : undefined}
            className="flex min-h-[60px] min-w-0 flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className={cn(
                "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                isTracksActive
                  ? "bg-surface-hover text-foreground"
                  : "text-muted-foreground"
              )}
            >
              <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />
            </span>
            <span
              className={
                isTracksActive
                  ? "font-medium text-foreground"
                  : "text-muted-foreground"
              }
            >
              Tracks
            </span>
          </NavLink>
        )}

        <NavLink
          href="/chat"
          aria-current={isChatActive ? "page" : undefined}
          className="flex min-h-[60px] min-w-0 flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className={cn(
              "relative flex h-7 w-11 items-center justify-center rounded-full transition-colors",
              isChatActive
                ? "bg-surface-hover text-foreground"
                : "text-muted-foreground"
            )}
          >
            <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
            {hasUnreadChat && (
              <span
                aria-label="New chat messages"
                className="absolute right-2 top-1 h-2 w-2 rounded-full bg-foreground"
              />
            )}
          </span>
          <span
            className={
              isChatActive
                ? "font-medium text-foreground"
                : "text-muted-foreground"
            }
          >
            Chat
          </span>
        </NavLink>

        <NavLink
          href="/account"
          aria-current={isAccountActive ? "page" : undefined}
          className="flex min-h-[60px] min-w-0 flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className={cn(
              "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
              isAccountActive && "bg-surface-hover"
            )}
          >
            {profile.signedAvatarUrl ? (
              <StorageImage
                src={profile.signedAvatarUrl}
                alt={displayName}
                width={24}
                height={24}
                sizes="24px"
                className={cn(
                  "h-6 w-6 rounded-full object-cover ring-1",
                  isAccountActive ? "ring-accent-indigo" : "ring-border"
                )}
              />
            ) : (
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full bg-surface-elevated text-[10px] font-semibold text-foreground ring-1",
                  isAccountActive ? "ring-accent-indigo" : "ring-border"
                )}
              >
                {getInitials(profile.full_name, profile.email)}
              </span>
            )}
          </span>
          <span
            className={
              isAccountActive
                ? "font-medium text-foreground"
                : "text-muted-foreground"
            }
          >
            Profile
          </span>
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
    </ContextMenuProvider>
  );
}
