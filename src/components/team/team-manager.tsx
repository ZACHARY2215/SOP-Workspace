"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Activity,
  AlertCircle,
  Check,
  Clock,
  Copy,
  Download,
  Link2,
  Loader2,
  MailCheck,
  RefreshCw,
  Trash2,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  generateInviteLinkAction,
  inviteTeamMemberAction,
  reinviteTeamMemberAction,
  removeTeamMemberAction,
  revokeInviteAction,
  updateTeamMemberRoleAction,
} from "@/app/(workspace)/team/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StorageImage } from "@/components/ui/storage-image";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatRelativeDate,
  getInitials,
  ROLE_META,
} from "@/lib/auth/permissions";
import { useErrorShake } from "@/lib/hooks/use-shake";
import { downloadCsv } from "@/lib/utils/csv";
import type { UserRole } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import {
  inviteUserSchema,
  type InviteUserInput,
} from "@/lib/validations/account";

export interface TeamMember {
  id: string;
  full_name: string | null;
  email: string | null;
  role: UserRole;
  created_at: string;
  signed_avatar_url: string | null;
}

export interface PendingInvite {
  id: string;
  full_name: string | null;
  email: string;
  role: UserRole;
  invited_at: string;
}

export interface AuditLogEntry {
  id: string;
  actor_name: string;
  action: string;
  summary: string;
  created_at: string;
}

interface TeamManagerProps {
  initialMembers: TeamMember[];
  initialPendingInvites: PendingInvite[];
  auditLogs: AuditLogEntry[];
  currentUserId: string;
  serviceRoleConfigured: boolean;
}

export function TeamManager({
  initialMembers,
  initialPendingInvites,
  auditLogs,
  currentUserId,
  serviceRoleConfigured,
}: TeamManagerProps) {
  const router = useRouter();
  const [members, setMembers] = useState<TeamMember[]>(initialMembers);
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>(
    initialPendingInvites
  );
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [reinvitingId, setReinvitingId] = useState<string | null>(null);
  const [copyingLinkId, setCopyingLinkId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(null);
  const [generatedInviteBanner, setGeneratedInviteBanner] = useState<{
    email: string;
    url: string;
    notice?: string;
  } | null>(null);
  const [copiedBannerLink, setCopiedBannerLink] = useState(false);
  const [inviteDeliveryMode, setInviteDeliveryMode] = useState<
    "email" | "link" | null
  >(null);
  const [isRemovingMember, startRemoveTransition] = useTransition();
  const [isInviting, startInviteTransition] = useTransition();
  const { isShaking: isInviteShaking, triggerShake: triggerInviteShake } =
    useErrorShake();

  useEffect(() => {
    setMembers(initialMembers);
  }, [initialMembers]);

  useEffect(() => {
    setPendingInvites(initialPendingInvites);
  }, [initialPendingInvites]);

  const inviteForm = useForm<InviteUserInput>({
    resolver: zodResolver(inviteUserSchema),
    mode: "onTouched",
    defaultValues: {
      fullName: "",
      email: "",
      role: "worker",
    },
  });

  const submitInvite = (
    values: InviteUserInput,
    delivery: "email" | "link"
  ) => {
    setInviteDeliveryMode(delivery);
    startInviteTransition(async () => {
      const result = await inviteTeamMemberAction({ ...values, delivery });
      setInviteDeliveryMode(null);

      if (result.error) {
        triggerInviteShake();
        toast.error(result.error);
        return;
      }

      if (result.pendingInvite) {
        const invited = result.pendingInvite;
        setPendingInvites((prev) => {
          const exists = prev.some((m) => m.id === invited.id);
          if (exists) {
            return prev.map((m) => (m.id === invited.id ? invited : m));
          }
          return [invited, ...prev];
        });
      }

      inviteForm.reset({ fullName: "", email: "", role: "worker" });

      if (result.inviteUrl) {
        setGeneratedInviteBanner({
          email: values.email.toLowerCase(),
          url: result.inviteUrl,
          notice: result.fallbackNotice,
        });
        setCopiedBannerLink(false);
        try {
          await navigator.clipboard.writeText(result.inviteUrl);
          setCopiedBannerLink(true);
        } catch {
          // User can copy from the inline banner box
        }
        if (result.fallbackNotice) {
          toast.info(result.fallbackNotice);
        } else {
          toast.success(`Direct invite link ready for ${values.email}`);
        }
      } else {
        setGeneratedInviteBanner(null);
        toast.success(`Invitation sent to ${values.email}`);
      }

      router.refresh();
    });
  };

  const handleReinvite = async (invite: PendingInvite) => {
    setReinvitingId(invite.id);
    const result = await reinviteTeamMemberAction(invite.id);
    setReinvitingId(null);

    if (result.error || !result.pendingInvite) {
      toast.error(result.error ?? "Unable to resend invitation.");
      return;
    }

    const updated = result.pendingInvite;
    setPendingInvites((prev) =>
      prev.map((item) =>
        item.id === (result.replacedUserId ?? invite.id) ||
        item.id === invite.id
          ? updated
          : item
      )
    );

    if (result.inviteUrl) {
      setGeneratedInviteBanner({
        email: updated.email,
        url: result.inviteUrl,
        notice: result.fallbackNotice,
      });
      setCopiedBannerLink(false);
      try {
        await navigator.clipboard.writeText(result.inviteUrl);
        setCopiedBannerLink(true);
      } catch {
        // Fallback to manual copy input
      }
      toast.info(
        result.fallbackNotice ?? `Direct invite link ready for ${updated.email}`
      );
    } else {
      toast.success(`Invitation resent to ${updated.email}`);
    }
    router.refresh();
  };

  const handleCopyInviteLink = async (invite: PendingInvite) => {
    setCopyingLinkId(invite.id);
    const result = await generateInviteLinkAction(invite.id);
    setCopyingLinkId(null);

    if (result.error || !result.inviteUrl) {
      toast.error(result.error ?? "Unable to generate invite link.");
      return;
    }

    try {
      await navigator.clipboard.writeText(result.inviteUrl);
      setCopiedLinkId(invite.id);
      window.setTimeout(() => {
        setCopiedLinkId((prev) => (prev === invite.id ? null : prev));
      }, 2200);
      toast.success(`Copied invite link for ${invite.email}`);
    } catch {
      toast.error("Clipboard access blocked by browser.");
    }
  };

  const handleRevokeInvite = async (invite: PendingInvite) => {
    setRevokingId(invite.id);
    const result = await revokeInviteAction(invite.id);
    setRevokingId(null);

    if (result.error) {
      toast.error(result.error);
      return;
    }

    setPendingInvites((prev) => prev.filter((item) => item.id !== invite.id));
    toast.success(`Revoked invitation for ${invite.email}`);
    router.refresh();
  };

  const handleConfirmRemoveMember = () => {
    if (!memberToRemove) return;
    const target = memberToRemove;

    startRemoveTransition(async () => {
      const result = await removeTeamMemberAction(target.id);
      if (result.error) {
        toast.error(result.error);
        setMemberToRemove(null);
        return;
      }

      setMembers((prev) => prev.filter((m) => m.id !== target.id));
      setMemberToRemove(null);
      toast.success(
        `Removed ${target.full_name || target.email || "member"} from workspace`
      );
      router.refresh();
    });
  };

  const handleRoleChange = async (member: TeamMember, nextRole: UserRole) => {
    if (member.role === nextRole) return;

    const previousRole = member.role;
    setUpdatingUserId(member.id);
    setMembers((prev) =>
      prev.map((m) => (m.id === member.id ? { ...m, role: nextRole } : m))
    );

    const result = await updateTeamMemberRoleAction({
      userId: member.id,
      role: nextRole,
    });

    setUpdatingUserId(null);

    if (result.error) {
      setMembers((prev) =>
        prev.map((m) => (m.id === member.id ? { ...m, role: previousRole } : m))
      );
      toast.error(result.error);
      return;
    }

    toast.success(
      `Updated ${member.full_name || member.email || "member"} to ${nextRole.toUpperCase()}`
    );
    router.refresh();
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 pb-20 sm:px-8 space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Team
        </h1>
        <p className="text-sm text-muted-foreground">
          Invite teammates, track pending email confirmations, manage roles, and
          review workspace activity.
        </p>
      </header>

      {!serviceRoleConfigured && (
        <div
          role="status"
          className="rounded-[10px] bg-surface px-5 py-4 text-xs leading-relaxed text-muted-foreground shadow-[0_1px_2px_var(--shadow-color-soft)] ring-1 ring-border"
        >
          <span className="font-medium text-foreground">
            Service role key required:
          </span>{" "}
          Add{" "}
          <code className="font-mono text-foreground">
            SUPABASE_SERVICE_ROLE_KEY
          </code>{" "}
          to <code className="font-mono text-foreground">.env.local</code> to
          enable teammate invitations and role updates.
        </div>
      )}

      {/* Invite User Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invite team member</CardTitle>
          <CardDescription>
            Invited teammates stay in Pending Invitations until they click their
            email confirmation link and sign in.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <form
            onSubmit={inviteForm.handleSubmit(
              (vals) => submitInvite(vals, "email"),
              () => triggerInviteShake()
            )}
            noValidate
            className="space-y-4"
          >
            <div
              className={cn(
                "grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end",
                isInviteShaking && "animate-field-shake"
              )}
            >
              <div className="space-y-2 sm:col-span-4">
                <Label htmlFor="invite-full-name">Full name</Label>
                <Input
                  id="invite-full-name"
                  type="text"
                  placeholder="Maya Lin"
                  disabled={isInviting || !serviceRoleConfigured}
                  aria-invalid={
                    inviteForm.formState.errors.fullName ? "true" : "false"
                  }
                  aria-describedby={
                    inviteForm.formState.errors.fullName
                      ? "invite-name-error"
                      : undefined
                  }
                  {...inviteForm.register("fullName")}
                />
              </div>

              <div className="space-y-2 sm:col-span-5">
                <Label htmlFor="invite-email">Email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  spellCheck={false}
                  placeholder="maya@company.com"
                  disabled={isInviting || !serviceRoleConfigured}
                  aria-invalid={
                    inviteForm.formState.errors.email ? "true" : "false"
                  }
                  aria-describedby={
                    inviteForm.formState.errors.email
                      ? "invite-email-error"
                      : undefined
                  }
                  {...inviteForm.register("email")}
                />
              </div>

              <div className="space-y-2 sm:col-span-3">
                <Label htmlFor="invite-role">Role</Label>
                <select
                  id="invite-role"
                  disabled={isInviting || !serviceRoleConfigured}
                  className="h-9 w-full rounded-md bg-surface-elevated px-3 text-sm text-foreground ring-1 ring-inset ring-border transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  {...inviteForm.register("role")}
                >
                  <option value="worker">Worker</option>
                  <option value="manager">Manager</option>
                  <option value="ceo">CEO</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                Use <span className="font-medium text-foreground">Create Link</span>{" "}
                to share directly without using email quota.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isInviting || !serviceRoleConfigured}
                  onClick={() =>
                    void inviteForm.handleSubmit(
                      (vals) => submitInvite(vals, "link"),
                      () => triggerInviteShake()
                    )()
                  }
                >
                  {isInviting && inviteDeliveryMode === "link" ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Creating</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-4 w-4" aria-hidden="true" />
                      <span>Create Link</span>
                    </>
                  )}
                </Button>

                <Button
                  type="submit"
                  disabled={isInviting || !serviceRoleConfigured}
                >
                  {isInviting && inviteDeliveryMode === "email" ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Sending</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      <span>Send Email Invite</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            {(inviteForm.formState.errors.fullName ||
              inviteForm.formState.errors.email) && (
              <div className="flex flex-wrap gap-4 text-xs text-[var(--destructive-text)]">
                {inviteForm.formState.errors.fullName && (
                  <p
                    id="invite-name-error"
                    className="flex items-center gap-1.5"
                  >
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{inviteForm.formState.errors.fullName.message}</span>
                  </p>
                )}
                {inviteForm.formState.errors.email && (
                  <p
                    id="invite-email-error"
                    className="flex items-center gap-1.5"
                  >
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{inviteForm.formState.errors.email.message}</span>
                  </p>
                )}
              </div>
            )}
          </form>

          {generatedInviteBanner && (
            <div
              role="status"
              className="rounded-lg bg-surface-elevated p-3.5 ring-1 ring-accent-indigo/40 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-foreground">
                    Direct invite link ready for {generatedInviteBanner.email}
                  </p>
                  {generatedInviteBanner.notice && (
                    <p className="text-xs text-muted-foreground">
                      {generatedInviteBanner.notice}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setGeneratedInviteBanner(null)}
                  aria-label="Dismiss invite link"
                  className="rounded p-1 text-muted-foreground hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  readOnly
                  value={generatedInviteBanner.url}
                  aria-label="Direct invite link URL"
                  onFocus={(e) => e.currentTarget.select()}
                  className="font-mono text-xs bg-surface"
                />
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        generatedInviteBanner.url
                      );
                      setCopiedBannerLink(true);
                      toast.success("Invite link copied");
                    } catch {
                      toast.error("Select the URL field and copy manually.");
                    }
                  }}
                >
                  {copiedBannerLink ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pending Invitations (not confirmed / signed in yet) */}
      {pendingInvites.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <MailCheck
                  className="h-4 w-4 text-accent-indigo"
                  aria-hidden="true"
                />
                <CardTitle className="text-base">Pending invitations</CardTitle>
              </div>
              <Badge variant="draft" className="tabular-nums">
                {pendingInvites.length} invited
              </Badge>
            </div>
            <CardDescription>
              Waiting for email verification and password setup before joining
              the active workspace list. Share{" "}
              <span className="font-medium text-foreground">Copy link</span>{" "}
              directly or click Reinvite to email again (each new link replaces
              earlier ones).
            </CardDescription>
          </CardHeader>

          <CardContent>
            <ul className="divide-y divide-border">
              {pendingInvites.map((invite) => {
                const isResending = reinvitingId === invite.id;
                const isCopying = copyingLinkId === invite.id;
                const isCopied = copiedLinkId === invite.id;
                const isRevoking = revokingId === invite.id;
                const roleMeta = ROLE_META[invite.role];

                return (
                  <li
                    key={invite.id}
                    className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium text-foreground">
                          {invite.email}
                        </span>
                        <Badge variant="draft">Invited</Badge>
                        <span
                          className={cn(
                            "inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium",
                            roleMeta.badgeClass
                          )}
                        >
                          {roleMeta.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {invite.full_name?.trim() && (
                          <>
                            <span>{invite.full_name}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          Invited {formatRelativeDate(invite.invited_at)}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={
                          isResending || isRevoking || !serviceRoleConfigured
                        }
                        onClick={() => void handleReinvite(invite)}
                      >
                        {isResending ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Reinvite</span>
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={
                          isCopying || isRevoking || !serviceRoleConfigured
                        }
                        onClick={() => void handleCopyInviteLink(invite)}
                      >
                        {isCopying ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : isCopied ? (
                          <Check
                            className="h-3.5 w-3.5 text-accent-indigo"
                            aria-hidden="true"
                          />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isCopied ? "Copied" : "Copy link"}</span>
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={
                          isRevoking || isResending || !serviceRoleConfigured
                        }
                        onClick={() => void handleRevokeInvite(invite)}
                        aria-label={`Revoke invitation for ${invite.email}`}
                        className="text-muted-foreground hover:bg-[var(--destructive-bg)] hover:text-[var(--destructive-text)]"
                      >
                        {isRevoking ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Revoke</span>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Workspace Members Table (Confirmed & Signed In Only) */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle id="team-members-heading" className="text-base">
              Workspace members
            </CardTitle>
            <Badge variant="muted" className="tabular-nums">
              {members.length} active
            </Badge>
          </div>
          <CardDescription>
            Active members who have verified their email and signed into the
            workspace.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="team-members-heading"
            className="team-table-wrapper rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <table className="team-table w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border text-xs font-medium text-muted-foreground">
                  <th scope="col" className="pb-3 pr-4">
                    Member
                  </th>
                  <th scope="col" className="pb-3 px-4">
                    Email
                  </th>
                  <th scope="col" className="pb-3 px-4">
                    Joined
                  </th>
                  <th scope="col" className="pb-3 pl-4 text-right">
                    Role &amp; Access
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {members.map((member) => {
                  const displayName =
                    member.full_name?.trim() || member.email || "Team member";
                  const isSelf = member.id === currentUserId;
                  const isRowUpdating = updatingUserId === member.id;

                  return (
                    <tr key={member.id} className="text-sm">
                      <th scope="row" className="py-3.5 pr-4 font-normal">
                        <div className="flex items-center gap-3">
                          {member.signed_avatar_url ? (
                            <StorageImage
                              src={member.signed_avatar_url}
                              alt={displayName}
                              width={32}
                              height={32}
                              sizes="32px"
                              className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-border"
                            />
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-hover text-xs font-semibold text-foreground">
                              {getInitials(member.full_name, member.email)}
                            </div>
                          )}

                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-medium text-foreground">
                              {displayName}
                            </span>
                            {isSelf && (
                              <span className="shrink-0 text-xs text-muted-foreground">
                                (You)
                              </span>
                            )}
                          </div>
                        </div>
                      </th>

                      <td
                        data-label="Email"
                        className="py-3.5 px-4 text-muted-foreground"
                      >
                        <span className="block truncate">
                          {member.email ?? "—"}
                        </span>
                      </td>

                      <td
                        data-label="Joined"
                        className="py-3.5 px-4 text-xs text-muted-foreground whitespace-nowrap"
                      >
                        {formatRelativeDate(member.created_at)}
                      </td>

                      <td
                        data-label="Role & Access"
                        className="py-3.5 pl-4 text-right"
                      >
                        <div className="inline-flex items-center gap-2">
                          {isRowUpdating && (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin text-muted-foreground"
                              aria-hidden="true"
                            />
                          )}
                          <select
                            aria-label={`Role for ${displayName}`}
                            value={member.role}
                            disabled={isRowUpdating || !serviceRoleConfigured}
                            onChange={(event) =>
                              handleRoleChange(
                                member,
                                event.target.value as UserRole
                              )
                            }
                            className="h-8 rounded-md bg-surface-elevated px-2.5 text-xs font-medium text-foreground ring-1 ring-inset ring-border transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                          >
                            <option value="worker">Worker</option>
                            <option value="manager">Manager</option>
                            <option value="ceo">CEO</option>
                          </select>

                          {!isSelf && serviceRoleConfigured && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Remove ${displayName}`}
                              onClick={() => setMemberToRemove(member)}
                              className="h-8 px-2 text-muted-foreground hover:bg-[var(--destructive-bg)] hover:text-[var(--destructive-text)]"
                            >
                              <UserMinus
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* CEO Security Audit Log */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Activity
                className="h-4 w-4 text-accent-indigo"
                aria-hidden="true"
              />
              <CardTitle className="text-base">Security audit log</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="muted" className="tabular-nums">
                Latest {auditLogs.length}
              </Badge>
              {auditLogs.length > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    downloadCsv(
                      "team-audit-log",
                      ["Timestamp", "Action", "Actor", "Summary"],
                      auditLogs.map((entry) => [
                        entry.created_at,
                        entry.action,
                        entry.actor_name,
                        entry.summary,
                      ])
                    );
                    toast.success("Exported audit log CSV");
                  }}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export CSV</span>
                </Button>
              )}
            </div>
          </div>
          <CardDescription>
            Immutable workspace activity visible only to the CEO.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {auditLogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No activity recorded yet. SOP edits, category updates, and team
              changes will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {auditLogs.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-col justify-between gap-1 py-3 text-sm sm:flex-row sm:items-center sm:gap-4"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-foreground">
                      {entry.actor_name}
                    </span>{" "}
                    <span className="text-muted-foreground">
                      {entry.summary}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5 text-xs text-muted-foreground">
                    <code className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground">
                      {entry.action}
                    </code>
                    <span className="whitespace-nowrap">
                      {formatRelativeDate(entry.created_at)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        title="Remove team member immediately"
        description={
          memberToRemove
            ? `Permanently revoke workspace access for ${
                memberToRemove.full_name?.trim() ||
                memberToRemove.email ||
                "this member"
              }? Their authored SOPs will remain intact.`
            : ""
        }
        urgencyNote="Immediate and irreversible — they will lose sign-in access right away."
        confirmLabel="Remove member"
        isLoading={isRemovingMember}
        onConfirm={handleConfirmRemoveMember}
        onCancel={() => {
          if (!isRemovingMember) setMemberToRemove(null);
        }}
      />
    </div>
  );
}
