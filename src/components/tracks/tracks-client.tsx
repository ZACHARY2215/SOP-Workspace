"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  GraduationCap,
  Loader2,
  Plus,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  assignTrainingTrackAction,
  createTrainingTrackAction,
  deleteTrainingTrackAction,
  removeTrackAssignmentAction,
} from "@/app/(workspace)/tracks/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import {
  EmptyStateGuide,
  MagneticButton,
  ProgressActionButton,
} from "@/components/ui/interaction-kit";
import { ROLE_META } from "@/lib/auth/permissions";
import type { TracksPagePayload } from "@/lib/tracks/queries";
import type { UserRole } from "@/lib/types/database";
import { cn } from "@/lib/utils";

interface TracksClientProps {
  initialData: TracksPagePayload;
  isManagerOrCeo: boolean;
}

export function TracksClient({
  initialData,
  isManagerOrCeo,
}: TracksClientProps) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [trackTitle, setTrackTitle] = useState("");
  const [trackDesc, setTrackDesc] = useState("");
  const [selectedSopIds, setSelectedSopIds] = useState<string[]>([]);
  const [isCreating, startCreateTransition] = useTransition();

  const [assignTargetTrack, setAssignTargetTrack] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [assignType, setAssignType] = useState<"role" | "user">("role");
  const [assignRole, setAssignRole] = useState<UserRole>("worker");
  const [assignUserId, setAssignUserId] = useState<string>(
    initialData.teamMembers[0]?.id ?? ""
  );
  const [assignDueDate, setAssignDueDate] = useState("");
  const [isAssigning, startAssignTransition] = useTransition();

  const [trackToDelete, setTrackToDelete] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();
  const [removingAssignId, setRemovingAssignId] = useState<string | null>(null);

  const toggleSopSelection = (sopId: string) => {
    setSelectedSopIds((prev) =>
      prev.includes(sopId)
        ? prev.filter((id) => id !== sopId)
        : [...prev, sopId]
    );
  };

  const handleCreateTrack = (event: React.FormEvent) => {
    event.preventDefault();
    startCreateTransition(async () => {
      const result = await createTrainingTrackAction({
        title: trackTitle,
        description: trackDesc,
        sopIds: selectedSopIds,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(`Created training track "${trackTitle}"`);
      setCreateOpen(false);
      setTrackTitle("");
      setTrackDesc("");
      setSelectedSopIds([]);
      router.refresh();
    });
  };

  const handleAssignTrack = (event: React.FormEvent) => {
    event.preventDefault();
    if (!assignTargetTrack) return;

    startAssignTransition(async () => {
      const result = await assignTrainingTrackAction({
        trackId: assignTargetTrack.id,
        targetType: assignType,
        targetRole: assignType === "role" ? assignRole : null,
        targetUserId: assignType === "user" ? assignUserId : null,
        dueDate: assignDueDate || null,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(`Assigned "${assignTargetTrack.title}"`);
      setAssignTargetTrack(null);
      setAssignDueDate("");
      router.refresh();
    });
  };

  const handleDeleteTrack = () => {
    if (!trackToDelete) return;
    startDeleteTransition(async () => {
      const result = await deleteTrainingTrackAction(trackToDelete.id);
      if (result.error) {
        toast.error(result.error);
        setTrackToDelete(null);
        return;
      }
      toast.success(`Deleted "${trackToDelete.title}"`);
      setTrackToDelete(null);
      router.refresh();
    });
  };

  const handleRemoveAssignment = async (assignmentId: string) => {
    setRemovingAssignId(assignmentId);
    const result = await removeTrackAssignmentAction(assignmentId);
    setRemovingAssignId(null);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    toast.success("Assignment removed");
    router.refresh();
  };

  return (
    <div className="animate-mask-reveal mx-auto w-full max-w-5xl space-y-8 px-5 py-8 pb-24 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Onboarding Training Tracks
          </h1>
          <p className="max-w-[60ch] text-sm text-muted-foreground">
            Structured SOP playlists. Each SOP auto-completes once you pass
            its 100% Knowledge Check (or acknowledge it).
          </p>
        </div>

        {isManagerOrCeo && (
          <MagneticButton disabled={initialData.publishedSops.length === 0}>
            <ProgressActionButton
              type="button"
              variant="default"
              size="sm"
              disabled={initialData.publishedSops.length === 0}
              disabledReason="Publish at least one SOP first before bundling SOPs into a Training Track."
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Track</span>
            </ProgressActionButton>
          </MagneticButton>
        )}
      </header>

      {/* Section 1: My Assigned Tracks */}
      <section aria-labelledby="my-tracks-heading" className="space-y-4">
        <h2
          id="my-tracks-heading"
          className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground"
        >
          <GraduationCap
            className="h-4 w-4 text-accent-indigo"
            aria-hidden="true"
          />
          <span>
            My Assigned Tracks ({initialData.myAssignedTracks.length})
          </span>
        </h2>

        {initialData.myAssignedTracks.length === 0 ? (
          <div className="rounded-lg bg-surface p-6 text-center text-sm text-muted-foreground ring-1 ring-border/60">
            No training tracks are assigned to your role or account right now.
          </div>
        ) : (
          <div className="space-y-4">
            {initialData.myAssignedTracks.map((track) => {
              const ratio =
                track.totalCount > 0
                  ? track.completedCount / track.totalCount
                  : 0;
              const isAllDone =
                track.totalCount > 0 &&
                track.completedCount === track.totalCount;

              return (
                <article
                  key={track.trackId}
                  className="space-y-4 rounded-xl bg-surface p-5 ring-1 ring-border/70"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-foreground">
                          {track.title}
                        </h3>
                        <Badge variant="default">{track.assignmentSource}</Badge>
                        {track.dueDate && (
                          <Badge
                            variant={track.isOverdue ? "draft" : "indigo"}
                          >
                            <Calendar
                              className="mr-1 h-3 w-3"
                              aria-hidden="true"
                            />
                            {track.isOverdue
                              ? `Overdue (${track.dueDate})`
                              : `Due ${track.dueDate}`}
                          </Badge>
                        )}
                      </div>
                      {track.description && (
                        <p className="text-xs text-muted-foreground">
                          {track.description}
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      <span
                        className={cn(
                          "font-mono text-sm font-semibold tabular-nums",
                          isAllDone
                            ? "text-[var(--emerald-badge-text)]"
                            : "text-foreground"
                        )}
                      >
                        {track.completedCount}/{track.totalCount} complete
                      </span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-hover">
                    <div
                      className={cn(
                        "h-full w-full origin-left transition-transform duration-200",
                        isAllDone ? "bg-[#10B981]" : "bg-accent-indigo"
                      )}
                      style={{ transform: `scaleX(${ratio})` }}
                    />
                  </div>

                  <ol className="space-y-2">
                    {track.items.map((item, idx) => (
                      <li key={item.sopId}>
                        <Link
                          href={`/sops/${item.sopId}`}
                          className="group flex items-center justify-between gap-3 rounded-lg bg-background/70 px-3.5 py-2.5 text-sm transition-colors hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {item.isCompleted ? (
                              <CheckCircle2
                                className="h-4 w-4 shrink-0 text-[var(--emerald-badge-text)]"
                                aria-hidden="true"
                              />
                            ) : (
                              <Circle
                                className="h-4 w-4 shrink-0 text-muted-foreground"
                                aria-hidden="true"
                              />
                            )}
                            <span className="font-mono text-xs text-muted-foreground tabular-nums">
                              {idx + 1}.
                            </span>
                            <span className="truncate font-medium text-foreground">
                              {item.title}
                            </span>
                            <Badge variant="default">{item.categoryName}</Badge>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={cn(
                                "rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
                                item.isCompleted
                                  ? "bg-[var(--emerald-badge-bg)] text-[var(--emerald-badge-text)]"
                                  : "bg-surface-elevated text-muted-foreground"
                              )}
                            >
                              {item.completionLabel}
                            </span>
                            <ArrowRight
                              className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                              aria-hidden="true"
                            />
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Manager / CEO Track Management */}
      {isManagerOrCeo && (
        <section
          aria-labelledby="manage-tracks-heading"
          className="space-y-4 border-t border-border pt-6"
        >
          <h2
            id="manage-tracks-heading"
            className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground"
          >
            <Users
              className="h-4 w-4 text-accent-indigo"
              aria-hidden="true"
            />
            <span>
              Manage Tracks &amp; Team Progress (
              {initialData.managedTracks.length})
            </span>
          </h2>

          {initialData.managedTracks.length === 0 ? (
            <EmptyStateGuide
              icon={<GraduationCap className="h-5 w-5" aria-hidden="true" />}
              title="No training tracks built yet"
              description="Group key SOPs into ordered onboarding playlists and assign them by role (Worker, Manager) or teammate."
              tips={[
                "Teammates complete each SOP by passing its 100% quiz or marking it Read & Understood.",
                initialData.publishedSops.length > 0
                  ? "Click New Track to bundle SOPs and track team completion."
                  : "Publish an SOP first so it can be added to a Training Track.",
              ]}
              action={
                initialData.publishedSops.length > 0 ? (
                  <Button type="button" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>New Track</span>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-4">
              {initialData.managedTracks.map((track) => (
                <div
                  key={track.id}
                  className="space-y-4 rounded-xl bg-surface p-5 ring-1 ring-border/70"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="text-base font-semibold text-foreground">
                        {track.title}
                      </h3>
                      {track.description && (
                        <p className="text-xs text-muted-foreground">
                          {track.description}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {track.sops.length}{" "}
                        {track.sops.length === 1 ? "SOP" : "SOPs"}:{" "}
                        {track.sops.map((s) => s.title).join(" → ")}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="h-8 px-2.5 text-xs"
                        onClick={() =>
                          setAssignTargetTrack({
                            id: track.id,
                            title: track.title,
                          })
                        }
                      >
                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Assign</span>
                      </Button>

                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="h-8 px-2.5 text-xs"
                        onClick={() =>
                          setTrackToDelete({
                            id: track.id,
                            title: track.title,
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </Button>
                    </div>
                  </div>

                  {/* Active Assignments */}
                  {track.assignments.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {track.assignments.map((a) => (
                        <span
                          key={a.id}
                          className="inline-flex items-center gap-1.5 rounded-md bg-surface-elevated px-2.5 py-1 text-xs text-foreground ring-1 ring-border/70"
                        >
                          <span>{a.targetLabel}</span>
                          {a.dueDate && (
                            <span className="text-muted-foreground">
                              · due {a.dueDate}
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={removingAssignId === a.id}
                            aria-label={`Remove assignment ${a.targetLabel}`}
                            onClick={() => handleRemoveAssignment(a.id)}
                            className="rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Assigned Teammates Completion Breakdown */}
                  {track.learnerProgress.length > 0 && (
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {track.learnerProgress.map((learner) => {
                        const complete =
                          learner.totalCount > 0 &&
                          learner.completedCount === learner.totalCount;
                        return (
                          <div
                            key={learner.userId}
                            className="flex items-center justify-between gap-2 rounded-md bg-background/70 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">
                                {learner.name}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {ROLE_META[learner.role].label}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 font-mono font-semibold tabular-nums",
                                complete
                                  ? "text-[var(--emerald-badge-text)]"
                                  : "text-foreground"
                              )}
                            >
                              {learner.completedCount}/{learner.totalCount}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Create Track Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-track-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080A12]/75 p-4"
        >
          <form
            onSubmit={handleCreateTrack}
            className="w-full max-w-lg space-y-4 rounded-xl bg-surface-elevated p-5 shadow-[0_16px_48px_var(--shadow-color-strong)] ring-1 ring-border"
          >
            <h3
              id="create-track-title"
              className="text-base font-semibold text-foreground"
            >
              Create Onboarding Training Track
            </h3>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="track-title-input"
                  className="text-xs font-medium text-foreground"
                >
                  Track Name
                </label>
                <Input
                  id="track-title-input"
                  required
                  value={trackTitle}
                  onChange={(e) => setTrackTitle(e.target.value)}
                  placeholder="e.g. Day-1 New Hire Essentials"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="track-desc-input"
                  className="text-xs font-medium text-foreground"
                >
                  Goal / Description (optional)
                </label>
                <Input
                  id="track-desc-input"
                  value={trackDesc}
                  onChange={(e) => setTrackDesc(e.target.value)}
                  placeholder="Complete these SOPs in your first 3 days."
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-foreground">
                  Select Published SOPs in Order ({selectedSopIds.length}{" "}
                  selected)
                </span>
                <div className="max-h-52 space-y-1.5 overflow-y-auto rounded-md border border-border bg-background p-2">
                  {initialData.publishedSops.length === 0 ? (
                    <p className="p-2 text-xs text-muted-foreground">
                      Publish at least one SOP first.
                    </p>
                  ) : (
                    initialData.publishedSops.map((sop) => {
                      const orderIdx = selectedSopIds.indexOf(sop.id);
                      const checked = orderIdx !== -1;
                      return (
                        <button
                          key={sop.id}
                          type="button"
                          onClick={() => toggleSopSelection(sop.id)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                            checked
                              ? "bg-accent-indigo/15 text-foreground"
                              : "hover:bg-surface-elevated text-muted-foreground"
                          )}
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span
                              className={cn(
                                "flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[11px] font-semibold tabular-nums",
                                checked
                                  ? "bg-accent-indigo text-white"
                                  : "bg-surface-elevated text-muted-foreground"
                              )}
                            >
                              {checked ? orderIdx + 1 : "+"}
                            </span>
                            <span className="truncate font-medium text-foreground">
                              {sop.title}
                            </span>
                          </div>
                          <span className="shrink-0 text-[11px] text-muted-foreground">
                            {sop.hasQuiz ? "Quiz required" : "Read ack"}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isCreating}
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={
                  isCreating ||
                  trackTitle.trim().length < 2 ||
                  selectedSopIds.length === 0
                }
              >
                {isCreating ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Creating...</span>
                  </>
                ) : (
                  <span>Create Track</span>
                )}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Assign Track Modal */}
      {assignTargetTrack && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-track-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080A12]/75 p-4"
        >
          <form
            onSubmit={handleAssignTrack}
            className="w-full max-w-md space-y-4 rounded-xl bg-surface-elevated p-5 shadow-[0_16px_48px_var(--shadow-color-strong)] ring-1 ring-border"
          >
            <div className="space-y-1">
              <h3
                id="assign-track-title"
                className="text-base font-semibold text-foreground"
              >
                Assign &ldquo;{assignTargetTrack.title}&rdquo;
              </h3>
              <p className="text-xs text-muted-foreground">
                Assign to an entire role or a specific team member.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAssignType("role")}
                className={cn(
                  "rounded-md py-2 text-xs font-medium ring-1 transition-colors cursor-pointer",
                  assignType === "role"
                    ? "bg-primary text-primary-foreground ring-primary"
                    : "bg-background text-muted-foreground ring-border hover:text-foreground"
                )}
              >
                By Role
              </button>
              <button
                type="button"
                onClick={() => setAssignType("user")}
                className={cn(
                  "rounded-md py-2 text-xs font-medium ring-1 transition-colors cursor-pointer",
                  assignType === "user"
                    ? "bg-primary text-primary-foreground ring-primary"
                    : "bg-background text-muted-foreground ring-border hover:text-foreground"
                )}
              >
                Specific Person
              </button>
            </div>

            {assignType === "role" ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="assign-role-select"
                  className="text-xs font-medium text-foreground"
                >
                  Target Role
                </label>
                <select
                  id="assign-role-select"
                  value={assignRole}
                  onChange={(e) => setAssignRole(e.target.value as UserRole)}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="worker">All Workers</option>
                  <option value="manager">All Managers</option>
                  <option value="ceo">CEOs</option>
                </select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label
                  htmlFor="assign-user-select"
                  className="text-xs font-medium text-foreground"
                >
                  Team Member
                </label>
                <select
                  id="assign-user-select"
                  value={assignUserId}
                  onChange={(e) => setAssignUserId(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {initialData.teamMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({ROLE_META[m.role].label})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="assign-due-date"
                className="text-xs font-medium text-foreground"
              >
                Optional Due Date
              </label>
              <Input
                id="assign-due-date"
                type="date"
                value={assignDueDate}
                onChange={(e) => setAssignDueDate(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isAssigning}
                onClick={() => setAssignTargetTrack(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={isAssigning}
              >
                {isAssigning ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Assigning...</span>
                  </>
                ) : (
                  <span>Assign Track</span>
                )}
              </Button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(trackToDelete)}
        title="Delete training track"
        description={`Delete "${trackToDelete?.title ?? ""}" and its assignments? Individual SOPs and past quiz scores are kept.`}
        confirmLabel="Delete Track"
        isLoading={isDeleting}
        onConfirm={handleDeleteTrack}
        onCancel={() => {
          if (!isDeleting) setTrackToDelete(null);
        }}
      />
    </div>
  );
}
