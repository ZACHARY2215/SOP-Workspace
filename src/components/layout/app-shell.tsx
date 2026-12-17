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
  MoreHorizontal,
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
import {
  MagneticButton,
  MorphIcon,
} from "@/components/ui/interaction-kit";
import { NavLink } from "@/components/ui/nav-link";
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
  const [inboxOpen, setInboxOpen] = useState(false);
  const [hasUnreadChat, setHasUnreadChat] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { formatShortcut } = usePlatformShortcut();

  useEffect(() => {
    try {
      if (localStorage.getItem("sop_sidebar_collapsed") === "1") {
        setSidebarCollapsed(true);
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

  const isRailCompact = sidebarCollapsed && !mobileMenuOpen;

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

      {/* Left Sidebar (Google AI Studio collapsible rail on desktop, slide-over drawer on mobile) */}
      <aside
        aria-label="Sidebar"
        className={cn(
          "no-print fixed inset-y-0 left-0 z-50 flex h-svh w-[248px] shrink-0 flex-col border-r border-border bg-surface transition-[width,transform] duration-200 ease-out md:sticky md:top-0 md:translate-x-0",
          isRailCompact ? "md:w-[72px]" : "md:w-[248px]",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Top Brand + Collapse + New SOP + Quick Search */}
        <div className={cn("space-y-3 p-3.5", isRailCompact && "md:px-2.5")}>
          <div
            className={cn(
              "flex items-center justify-between gap-1 px-1",
              isRailCompact && "md:flex-col md:gap-2"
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
                  "whitespace-nowrap text-sm font-semibold tracking-tight text-foreground",
                  isRailCompact && "md:hidden"
                )}
              >
                SOP Workspace
              </span>
            </Link>

            <div className="flex items-center gap-1">
              {!isRailCompact && (
                <NotificationBellButton
                  unreadCount={unreadCount}
                  onClick={() => setInboxOpen(true)}
                />
              )}
              <Tooltip
                content={sidebarCollapsed ? "Expand navigation rail" : "Collapse navigation rail"}
              >
                <button
                  type="button"
                  onClick={toggleSidebarCollapsed}
                  aria-label={sidebarCollapsed ? "Expand navigation rail" : "Collapse navigation rail"}
                  aria-pressed={sidebarCollapsed}
                  className="hidden h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex cursor-pointer"
                >
                  <MorphIcon stateKey={sidebarCollapsed ? "open" : "close"}>
                    {sidebarCollapsed ? (
                      <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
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

          {canCreate && (
            <MagneticButton className="w-full" disabled={isRailCompact}>
              <NavLink
                href="/sops/new"
                title={canPublish ? "New SOP" : "Propose SOP"}
                className={cn(
                  "inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary text-sm font-semibold text-primary-foreground shadow-[0_1px_2px_var(--shadow-color-soft),0_2px_8px_var(--shadow-color-soft)] transition-[background-color,padding,transform] duration-150 hover:bg-primary-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                  isRailCompact ? "px-0" : "px-3.5"
                )}
              >
                <Plus className="h-4 w-4 shrink-0 stroke-[2.25]" aria-hidden="true" />
                <span className={cn(isRailCompact && "md:hidden")}>
                  {canPublish ? "New SOP" : "Propose SOP"}
                </span>
              </NavLink>
            </MagneticButton>
          )}

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            title={`Quick jump (${formatShortcut("K")})`}
            aria-label="Open command palette"
            className={cn(
              "flex h-9 w-full items-center whitespace-nowrap rounded-lg bg-surface-elevated text-xs font-medium text-muted-foreground ring-1 ring-inset ring-border/70 transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
              isRailCompact ? "justify-center px-0" : "justify-between px-2.5"
            )}
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className={cn(isRailCompact && "md:hidden")}>Quick jump...</span>
            </span>
            <kbd
              className={cn(
                "rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground",
                isRailCompact && "md:hidden"
              )}
            >
              {formatShortcut("K")}
            </kbd>
          </button>
        </div>

        {/* Navigation Links (Google AI Studio tonal Material 3 pill + full-bleed left indicator) */}
        <nav
          aria-label="Workspace navigation"
          className={cn("flex-1 space-y-1 overflow-y-auto px-3 py-1", isRailCompact && "md:px-2")}
        >
          <NavLink
            href="/"
            title="Dashboard"
            aria-current={isDashboardActive ? "page" : undefined}
            className={cn(
              "relative flex items-center whitespace-nowrap rounded-lg py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isRailCompact ? "justify-center px-0" : "justify-between px-3",
              isDashboardActive
                ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)] font-semibold before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-2.5">
              <LayoutDashboard
                className={cn(
                  "h-4 w-4 shrink-0",
                  isDashboardActive
                    ? "text-[var(--indigo-badge-text)]"
                    : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span className={cn(isRailCompact && "md:hidden")}>Dashboard</span>
            </span>
          </NavLink>

          <NavLink
            href="/tracks"
            title="Training Tracks"
            aria-current={isTracksActive ? "page" : undefined}
            className={cn(
              "relative flex items-center whitespace-nowrap rounded-lg py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isRailCompact ? "justify-center px-0" : "justify-between px-3",
              isTracksActive
                ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)] font-semibold before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-2.5">
              <GraduationCap
                className={cn(
                  "h-4 w-4 shrink-0",
                  isTracksActive
                    ? "text-[var(--indigo-badge-text)]"
                    : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span className={cn(isRailCompact && "md:hidden")}>Training Tracks</span>
            </span>
          </NavLink>

          <NavLink
            href="/runs"
            title="SOP Runs"
            aria-current={isRunsActive ? "page" : undefined}
            className={cn(
              "relative flex items-center whitespace-nowrap rounded-lg py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isRailCompact ? "justify-center px-0" : "justify-between px-3",
              isRunsActive
                ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)] font-semibold before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-2.5">
              <ClipboardList
                className={cn(
                  "h-4 w-4 shrink-0",
                  isRunsActive ? "text-[var(--indigo-badge-text)]" : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span className={cn(isRailCompact && "md:hidden")}>SOP Runs</span>
            </span>
          </NavLink>

          {canPublish && (
            <NavLink
              href="/ops"
              title="Ops Hub"
              aria-current={isOpsActive ? "page" : undefined}
              className={cn(
                "relative flex items-center whitespace-nowrap rounded-lg py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isRailCompact ? "justify-center px-0" : "justify-between px-3",
                isOpsActive
                  ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)] font-semibold before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                  : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
              )}
            >
              <span className="flex items-center gap-2.5">
                <ShieldCheck
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isOpsActive
                      ? "text-[var(--indigo-badge-text)]"
                      : "text-muted-foreground"
                  )}
                  aria-hidden="true"
                />
                <span className={cn(isRailCompact && "md:hidden")}>Ops Hub</span>
              </span>
            </NavLink>
          )}

          <NavLink
            href="/chat"
            title="Team Chat"
            aria-current={isChatActive ? "page" : undefined}
            className={cn(
              "relative flex items-center whitespace-nowrap rounded-lg py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isRailCompact ? "justify-center px-0" : "justify-between px-3",
              isChatActive
                ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)] font-semibold before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-2.5">
              <span className="relative">
                <MessageSquare
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isChatActive ? "text-[var(--indigo-badge-text)]" : "text-muted-foreground"
                  )}
                  aria-hidden="true"
                />
                {hasUnreadChat && isRailCompact && (
                  <span
                    aria-label="New chat messages"
                    className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-accent-indigo"
                  />
                )}
              </span>
              <span className={cn(isRailCompact && "md:hidden")}>Team Chat</span>
            </span>
            {hasUnreadChat && !isRailCompact && (
              <span
                aria-label="New chat messages"
                className="h-2 w-2 rounded-full bg-accent-indigo"
              />
            )}
          </NavLink>

          <NavLink
            href="/categories"
            title="Categories"
            aria-current={isCategoriesActive ? "page" : undefined}
            className={cn(
              "relative flex items-center whitespace-nowrap rounded-lg py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isRailCompact ? "justify-center px-0" : "justify-between px-3",
              isCategoriesActive
                ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)] font-semibold before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
            )}
          >
            <span className="flex items-center gap-2.5">
              <FolderKanban
                className={cn(
                  "h-4 w-4 shrink-0",
                  isCategoriesActive
                    ? "text-[var(--indigo-badge-text)]"
                    : "text-muted-foreground"
                )}
                aria-hidden="true"
              />
              <span className={cn(isRailCompact && "md:hidden")}>Categories</span>
            </span>
          </NavLink>

          {showTeamLink && (
            <NavLink
              href="/team"
              title="Team"
              aria-current={isTeamActive ? "page" : undefined}
              className={cn(
                "relative flex items-center whitespace-nowrap rounded-lg py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isRailCompact ? "justify-center px-0" : "justify-between px-3",
                isTeamActive
                  ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)] font-semibold before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-indigo"
                  : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground"
              )}
            >
              <span className="flex items-center gap-2.5">
                <Users
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isTeamActive
                      ? "text-[var(--indigo-badge-text)]"
                      : "text-muted-foreground"
                  )}
                  aria-hidden="true"
                />
                <span className={cn(isRailCompact && "md:hidden")}>Team</span>
              </span>
            </NavLink>
          )}
        </nav>

        <div className={cn("px-3 pb-2", isRailCompact && "md:px-2")}>
          <button
            type="button"
            title="Watch 2-Min 3D Product Tour"
            onClick={() => {
              setMobileMenuOpen(false);
              setTourOpen(true);
            }}
            className={cn(
              "flex w-full items-center whitespace-nowrap rounded-lg bg-surface-elevated/80 py-2 text-xs font-medium text-foreground ring-1 ring-border/70 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
              isRailCompact ? "justify-center px-0" : "justify-between px-3"
            )}
          >
            <span className="flex items-center gap-2">
              <PlayCircle
                className="h-4 w-4 shrink-0 text-accent-indigo"
                aria-hidden="true"
              />
              <span className={cn(isRailCompact && "md:hidden")}>Watch 2-Min Tour</span>
            </span>
            <span
              className={cn(
                "rounded bg-[var(--indigo-badge-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--indigo-badge-text)]",
                isRailCompact && "md:hidden"
              )}
            >
              3D
            </span>
          </button>
        </div>

        {/* Bottom Pinned Account Link + Quick Theme Toggle */}
        <div
          className={cn(
            "flex items-center gap-2 border-t border-border/70 p-3",
            isRailCompact && "md:flex-col md:px-2"
          )}
        >
          <NavLink
            href="/account"
            title={`${displayName} (${roleMeta.label})`}
            aria-current={isAccountActive ? "page" : undefined}
            className={cn(
              "flex min-w-0 items-center gap-2.5 rounded-lg p-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isRailCompact ? "justify-center" : "flex-1",
              isAccountActive
                ? "bg-[var(--indigo-badge-bg)]"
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

            <div className={cn("min-w-0 flex-1", isRailCompact && "md:hidden")}>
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

          {!isRailCompact && (
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex cursor-pointer"
            >
              <Keyboard className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <ThemeQuickToggle />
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
              aria-label="Watch 2-Min Tour"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-accent-indigo transition-colors hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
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
          className={cn(
            "flex-1 min-w-0",
            !isChatActive && "pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0"
          )}
        >
          {children}
        </main>
      </div>

      {/* Mobile Thumb-Zone Bottom Navigation (Home, Runs, + New / Tracks, Chat, More) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-border bg-surface px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <NavLink
          href="/"
          aria-current={isDashboardActive ? "page" : undefined}
          className="flex min-h-[60px] min-w-[56px] flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className={cn(
              "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
              isDashboardActive
                ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)]"
                : "text-muted-foreground"
            )}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
          </span>
          <span className={isDashboardActive ? "font-semibold text-foreground" : "text-muted-foreground"}>
            Home
          </span>
        </NavLink>

        <NavLink
          href="/runs"
          aria-current={isRunsActive ? "page" : undefined}
          className="flex min-h-[60px] min-w-[56px] flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className={cn(
              "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
              isRunsActive
                ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)]"
                : "text-muted-foreground"
            )}
          >
            <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
          </span>
          <span className={isRunsActive ? "font-semibold text-foreground" : "text-muted-foreground"}>
            Runs
          </span>
        </NavLink>

        {canCreate ? (
          <NavLink
            href="/sops/new"
            aria-label={canPublish ? "Create new SOP" : "Propose SOP"}
            className="flex min-h-[60px] min-w-[60px] flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-1.5 text-[11px] font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex h-8 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_2px_8px_var(--shadow-accent-color)]">
              <Plus className="h-4 w-4 stroke-[2.25]" aria-hidden="true" />
            </span>
            <span>New</span>
          </NavLink>
        ) : (
          <NavLink
            href="/tracks"
            aria-current={isTracksActive ? "page" : undefined}
            className="flex min-h-[60px] min-w-[56px] flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span
              className={cn(
                "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                isTracksActive
                  ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)]"
                  : "text-muted-foreground"
              )}
            >
              <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />
            </span>
            <span className={isTracksActive ? "font-semibold text-foreground" : "text-muted-foreground"}>
              Tracks
            </span>
          </NavLink>
        )}

        <NavLink
          href="/chat"
          aria-current={isChatActive ? "page" : undefined}
          className="flex min-h-[60px] min-w-[56px] flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className={cn(
              "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors",
              isChatActive
                ? "bg-[var(--indigo-badge-bg)] text-[var(--indigo-badge-text)]"
                : "text-muted-foreground"
            )}
          >
            <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
            {hasUnreadChat && (
              <span
                aria-label="New chat messages"
                className="absolute right-2.5 top-1 h-2 w-2 rounded-full bg-accent-indigo"
              />
            )}
          </span>
          <span className={isChatActive ? "font-semibold text-foreground" : "text-muted-foreground"}>
            Chat
          </span>
        </NavLink>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open more workspace tools"
          aria-expanded={mobileMenuOpen}
          className="flex min-h-[60px] min-w-[56px] flex-1 flex-col items-center justify-center gap-1 whitespace-nowrap px-1 py-1.5 text-[11px] font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <span className="flex h-7 w-12 items-center justify-center rounded-full">
            <MoreHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
          </span>
          <span>More</span>
        </button>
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
