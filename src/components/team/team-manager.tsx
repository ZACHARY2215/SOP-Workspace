"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, UserPlus } from "lucide-react";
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

interface TeamManagerProps {
  initialMembers: TeamMember[];
  currentUserId: string;
  serviceRoleConfigured: boolean;
}

export function TeamManager({
  initialMembers,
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
        <h1 className="text-2xl font-semibold tracking-tight text-[#F5F5F5]">
          Team
        </h1>
        <p className="text-sm text-[#A1A1AA]">
          Invite teammates and control workspace access roles.
        </p>
      </header>

      {!serviceRoleConfigured && (
        <div
          role="status"
          className="rounded-2xl border border-[#2A2A2A] bg-[#171717] px-5 py-4 text-xs leading-relaxed text-[#A1A1AA]"
        >
          <span className="font-medium text-[#F5F5F5]">
            Service role key required:
          </span>{" "}
          Add{" "}
          <code className="font-mono text-[#F5F5F5]">
            SUPABASE_SERVICE_ROLE_KEY
          </code>{" "}
          to <code className="font-mono text-[#F5F5F5]">.env.local</code> to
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
                  className="h-10 w-full rounded-xl border border-[#2A2A2A] bg-[#1E1E1E] px-3 text-sm text-[#F5F5F5] transition-colors focus-visible:outline-none focus-visible:border-[#6366F1] focus-visible:ring-2 focus-visible:ring-[#6366F1]/30 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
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
              <div className="flex flex-wrap gap-4 text-xs text-red-300">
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
            className="team-table-wrapper rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
          >
            <table className="team-table w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#2A2A2A] text-xs font-medium text-[#A1A1AA]">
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

              <tbody className="divide-y divide-[#2A2A2A]">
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
                              className="h-8 w-8 shrink-0 rounded-full border border-[#2A2A2A] object-cover"
                            />
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#2A2A2A] bg-[#242424] text-xs font-semibold text-[#F5F5F5]">
                              {getInitials(member.full_name, member.email)}
                            </div>
                          )}

                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-medium text-[#F5F5F5]">
                              {displayName}
                            </span>
                            {isSelf && (
                              <span className="shrink-0 text-xs text-[#A1A1AA]">
                                (You)
                              </span>
                            )}
                          </div>
                        </div>
                      </th>

                      <td
                        data-label="Email"
                        className="py-3.5 px-4 text-[#A1A1AA]"
                      >
                        <span className="block truncate">
                          {member.email ?? "—"}
                        </span>
                      </td>

                      <td
                        data-label="Joined"
                        className="py-3.5 px-4 text-xs text-[#A1A1AA] whitespace-nowrap"
                      >
                        {formatRelativeDate(member.created_at)}
                      </td>

                      <td data-label="Role" className="py-3.5 pl-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {isRowUpdating && (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin text-[#A1A1AA]"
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
                            className="h-8 rounded-lg border border-[#2A2A2A] bg-[#1E1E1E] px-2.5 text-xs font-medium text-[#F5F5F5] transition-colors focus-visible:outline-none focus-visible:border-[#6366F1] focus-visible:ring-2 focus-visible:ring-[#6366F1]/30 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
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
    </div>
  );
}
