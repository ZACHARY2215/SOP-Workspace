"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Activity, AlertCircle, Loader2, UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  inviteTeamMemberAction,
  updateTeamMemberRoleAction,
} from "@/app/(workspace)/team/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRelativeDate, getInitials } from "@/lib/auth/permissions";
import type { UserRole } from "@/lib/types/database";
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

export interface AuditLogEntry {
  id: string;
  actor_name: string;
  action: string;
  summary: string;
  created_at: string;
}

interface TeamManagerProps {
  initialMembers: TeamMember[];
  auditLogs: AuditLogEntry[];
  currentUserId: string;
  serviceRoleConfigured: boolean;
}

export function TeamManager({
  initialMembers,
  auditLogs,
  currentUserId,
  serviceRoleConfigured,
}: TeamManagerProps) {
  const router = useRouter();
  const [members, setMembers] = useState<TeamMember[]>(initialMembers);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [isInviting, startInviteTransition] = useTransition();

  useEffect(() => {
    setMembers(initialMembers);
  }, [initialMembers]);

  const inviteForm = useForm<InviteUserInput>({
    resolver: zodResolver(inviteUserSchema),
    mode: "onTouched",
    defaultValues: {
      fullName: "",
      email: "",
      role: "worker",
    },
  });

  const onInviteSubmit = (values: InviteUserInput) => {
    startInviteTransition(async () => {
      const result = await inviteTeamMemberAction(values);
      if (result.error) {
        toast.error(result.error);
        return;
      }

      if (result.member) {
        const invited = result.member;
        setMembers((prev) => {
          const exists = prev.some((m) => m.id === invited.id);
          if (exists) {
            return prev.map((m) => (m.id === invited.id ? invited : m));
          }
          return [...prev, invited];
        });
      }

      inviteForm.reset({ fullName: "", email: "", role: "worker" });
      toast.success(`Invitation sent to ${values.email}`);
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
          Invite teammates, control access roles, and review workspace activity.
        </p>
      </header>

      {!serviceRoleConfigured && (
        <div
          role="status"
          className="rounded-2xl border border-border bg-surface px-5 py-4 text-xs leading-relaxed text-muted-foreground"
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
            Invited teammates receive an email link to set their password and
            join the workspace.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={inviteForm.handleSubmit(onInviteSubmit)}
            noValidate
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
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

              <div className="space-y-2 sm:col-span-4">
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

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="invite-role">Role</Label>
                <select
                  id="invite-role"
                  disabled={isInviting || !serviceRoleConfigured}
                  className="h-10 w-full rounded-xl border border-border bg-surface-elevated px-3 text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:border-accent-indigo focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  {...inviteForm.register("role")}
                >
                  <option value="worker">Worker</option>
                  <option value="manager">Manager</option>
                  <option value="ceo">CEO</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  disabled={isInviting || !serviceRoleConfigured}
                  className="w-full"
                >
                  {isInviting ? (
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
                      <span>Invite</span>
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
        </CardContent>
      </Card>

      {/* Workspace Members Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle id="team-members-heading" className="text-base">
              Workspace members
            </CardTitle>
            <Badge variant="muted" className="tabular-nums">
              {members.length} {members.length === 1 ? "member" : "members"}
            </Badge>
          </div>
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
                    Role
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
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={member.signed_avatar_url}
                              alt={displayName}
                              className="h-8 w-8 shrink-0 rounded-full border border-border object-cover"
                            />
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-hover text-xs font-semibold text-foreground">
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

                      <td data-label="Role" className="py-3.5 pl-4 text-right">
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
                            className="h-8 rounded-lg border border-border bg-surface-elevated px-2.5 text-xs font-medium text-foreground transition-colors focus-visible:outline-none focus-visible:border-accent-indigo focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                          >
                            <option value="worker">Worker</option>
                            <option value="manager">Manager</option>
                            <option value="ceo">CEO</option>
                          </select>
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
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Activity
                className="h-4 w-4 text-accent-indigo"
                aria-hidden="true"
              />
              <CardTitle className="text-base">Security audit log</CardTitle>
            </div>
            <Badge variant="muted" className="tabular-nums">
              Latest {auditLogs.length}
            </Badge>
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
                    <code className="rounded border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px]">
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
    </div>
  );
}
