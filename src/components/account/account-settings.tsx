"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  MonitorOff,
  Trash2,
  Upload,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { signOutAction } from "@/app/(auth)/actions";
import {
  changePasswordAction,
  signOutOtherSessionsAction,
  updateAvatarPathAction,
  updateProfileAction,
} from "@/app/(workspace)/account/actions";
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
import { StorageImage } from "@/components/ui/storage-image";
import { SubmitButton } from "@/components/ui/submit-button";
import { ThemeSelector } from "@/components/ui/theme-toggle";
import { getInitials, ROLE_META } from "@/lib/auth/permissions";
import type { AuthenticatedProfile } from "@/lib/auth/session";
import { useErrorShake } from "@/lib/hooks/use-shake";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  changePasswordSchema,
  MAX_AVATAR_BYTES,
  updateProfileSchema,
  type ChangePasswordInput,
  type UpdateProfileInput,
} from "@/lib/validations/account";
import {
  getExtensionForMimeType,
  isAllowedImageType,
} from "@/lib/validations/sop";

interface AccountSettingsProps {
  profile: AuthenticatedProfile;
}

export function AccountSettings({ profile }: AccountSettingsProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const blobUrlRef = useRef<string | null>(null);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    profile.signedAvatarUrl
  );
  const [hasStoredAvatar, setHasStoredAvatar] = useState(
    Boolean(profile.avatar_url)
  );
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [isSavingProfile, startProfileTransition] = useTransition();
  const [isUpdatingAvatar, startAvatarTransition] = useTransition();
  const [isUpdatingPassword, startPasswordTransition] = useTransition();
  const [isRevokingSessions, startRevokeTransition] = useTransition();
  const { isShaking: isProfileShaking, triggerShake: triggerProfileShake } =
    useErrorShake();
  const { isShaking: isPasswordShaking, triggerShake: triggerPasswordShake } =
    useErrorShake();

  useEffect(() => {
    setAvatarUrl(profile.signedAvatarUrl);
    setHasStoredAvatar(Boolean(profile.avatar_url));
  }, [profile.avatar_url, profile.signedAvatarUrl]);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  const profileForm = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    mode: "onTouched",
    defaultValues: {
      fullName: profile.full_name ?? "",
    },
  });

  const passwordForm = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    mode: "onTouched",
    defaultValues: {
      currentPassword: "",
      newPassword: "",
    },
  });

  const watchedName = profileForm.watch("fullName");
  const roleMeta = ROLE_META[profile.role];

  const handleUploadAvatar = (file: File) => {
    if (!isAllowedImageType(file.type)) {
      toast.error("Use a PNG, JPEG, WebP, or GIF image.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("Avatar must be 5 MB or smaller.");
      return;
    }

    startAvatarTransition(async () => {
      const supabase = createClient();
      const ext = getExtensionForMimeType(file.type);
      const objectPath = `${profile.id}/avatar.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(objectPath, file, {
          upsert: true,
          cacheControl: "31536000",
          contentType: file.type,
        });

      if (uploadError) {
        toast.error(`Avatar upload failed: ${uploadError.message}`);
        return;
      }

      const result = await updateAvatarPathAction(objectPath);
      if (result.error) {
        toast.error(result.error);
        return;
      }

      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
      const previewUrl = URL.createObjectURL(file);
      blobUrlRef.current = previewUrl;
      setAvatarUrl(previewUrl);
      setHasStoredAvatar(true);

      toast.success("Avatar updated");
      router.refresh();
    });
  };

  const handleRemoveAvatar = () => {
    startAvatarTransition(async () => {
      const result = await updateAvatarPathAction(null);
      if (result.error) {
        toast.error(result.error);
        return;
      }

      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
      setAvatarUrl(null);
      setHasStoredAvatar(false);
      toast.success("Avatar removed");
      router.refresh();
    });
  };

  const onSaveProfile = (values: UpdateProfileInput) => {
    startProfileTransition(async () => {
      const result = await updateProfileAction(values);
      if (result.error) {
        triggerProfileShake();
        toast.error(result.error);
        return;
      }
      toast.success("Profile updated");
      router.refresh();
    });
  };

  const onChangePassword = (values: ChangePasswordInput) => {
    startPasswordTransition(async () => {
      const result = await changePasswordAction(values);
      if (result.error) {
        if (result.error.toLowerCase().includes("current password")) {
          passwordForm.setError("currentPassword", { message: result.error });
        }
        triggerPasswordShake();
        toast.error(result.error);
        return;
      }
      passwordForm.reset({ currentPassword: "", newPassword: "" });
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      toast.success("Password updated");
    });
  };

  const handleSignOutOthers = () => {
    startRevokeTransition(async () => {
      const result = await signOutOtherSessionsAction();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Signed out of all other devices");
    });
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8 pb-20 sm:px-8 space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Account Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your profile, appearance, password, and active sessions.
        </p>
      </header>

      {/* Profile & Avatar Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Profile</CardTitle>
              <CardDescription>
                Your name and avatar appear on SOPs you create.
              </CardDescription>
            </div>
            <span
              className={cn(
                "rounded-md px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
                roleMeta.badgeClass
              )}
            >
              {roleMeta.label}
            </span>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Avatar Upload Row */}
          <div className="flex flex-wrap items-center gap-4">
            {avatarUrl ? (
              <StorageImage
                src={avatarUrl}
                alt={watchedName || profile.email || "Profile avatar"}
                width={64}
                height={64}
                sizes="64px"
                className="h-16 w-16 shrink-0 rounded-full object-cover ring-1 ring-border"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-surface-hover text-lg font-semibold text-foreground">
                {getInitials(watchedName, profile.email)}
              </div>
            )}

            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) handleUploadAvatar(file);
                  event.target.value = "";
                }}
              />

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isUpdatingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isUpdatingAvatar ? (
                    <>
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Upload avatar</span>
                    </>
                  )}
                </Button>

                {hasStoredAvatar && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isUpdatingAvatar}
                    onClick={handleRemoveAvatar}
                    className="text-[var(--destructive-text)] hover:bg-[var(--destructive-bg)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                PNG, JPEG, WebP, or GIF up to 5 MB.
              </p>
            </div>
          </div>

          <form
            onSubmit={profileForm.handleSubmit(onSaveProfile, () =>
              triggerProfileShake()
            )}
            noValidate
            className={cn(
              "space-y-4",
              isProfileShaking && "animate-field-shake"
            )}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="account-full-name">Full name</Label>
                <Input
                  id="account-full-name"
                  type="text"
                  autoComplete="name"
                  disabled={isSavingProfile}
                  aria-invalid={
                    profileForm.formState.errors.fullName ? "true" : "false"
                  }
                  aria-describedby={
                    profileForm.formState.errors.fullName
                      ? "account-full-name-error"
                      : undefined
                  }
                  {...profileForm.register("fullName")}
                />
                {profileForm.formState.errors.fullName && (
                  <p
                    id="account-full-name-error"
                    className="flex items-center gap-1.5 text-xs text-[var(--destructive-text)]"
                  >
                    <AlertCircle
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {profileForm.formState.errors.fullName.message}
                    </span>
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="account-email">Email</Label>
                <Input
                  id="account-email"
                  type="email"
                  value={profile.email ?? ""}
                  disabled
                  className="bg-background text-muted-foreground"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={isSavingProfile}>
                {isSavingProfile ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Saving...</span>
                  </>
                ) : (
                  "Save profile"
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Appearance Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appearance</CardTitle>
          <CardDescription>
            Choose how SOP Workspace looks on this device. System follows your
            OS preference automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeSelector />
        </CardContent>
      </Card>

      {/* Password Card (Current Password Verification Required) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Password</CardTitle>
          <CardDescription>
            Verify your current password before setting a new one.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={passwordForm.handleSubmit(onChangePassword, () =>
              triggerPasswordShake()
            )}
            noValidate
            className={cn(
              "space-y-4",
              isPasswordShaking && "animate-field-shake"
            )}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="account-current-password">
                  Current password
                </Label>
                <div className="relative">
                  <Input
                    id="account-current-password"
                    type={showCurrentPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter current password"
                    disabled={isUpdatingPassword}
                    className="pr-11"
                    aria-invalid={
                      passwordForm.formState.errors.currentPassword
                        ? "true"
                        : "false"
                    }
                    aria-describedby={
                      passwordForm.formState.errors.currentPassword
                        ? "account-current-password-error"
                        : undefined
                    }
                    {...passwordForm.register("currentPassword")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword((prev) => !prev)}
                    aria-label={
                      showCurrentPassword
                        ? "Hide current password"
                        : "Show current password"
                    }
                    aria-pressed={showCurrentPassword}
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  >
                    {showCurrentPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {passwordForm.formState.errors.currentPassword && (
                  <p
                    id="account-current-password-error"
                    className="flex items-center gap-1.5 text-xs text-[var(--destructive-text)]"
                  >
                    <AlertCircle
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {passwordForm.formState.errors.currentPassword.message}
                    </span>
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <Label htmlFor="account-new-password">New password</Label>
                  <span
                    id="account-password-hint"
                    className="text-xs text-muted-foreground"
                  >
                    At least 8 characters
                  </span>
                </div>
                <div className="relative">
                  <Input
                    id="account-new-password"
                    type={showNewPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Enter new password"
                    disabled={isUpdatingPassword}
                    className="pr-11"
                    aria-invalid={
                      passwordForm.formState.errors.newPassword
                        ? "true"
                        : "false"
                    }
                    aria-describedby={
                      passwordForm.formState.errors.newPassword
                        ? "account-password-hint account-new-password-error"
                        : "account-password-hint"
                    }
                    {...passwordForm.register("newPassword")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={
                      showNewPassword
                        ? "Hide new password"
                        : "Show new password"
                    }
                    aria-pressed={showNewPassword}
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {passwordForm.formState.errors.newPassword && (
                  <p
                    id="account-new-password-error"
                    className="flex items-center gap-1.5 text-xs text-[var(--destructive-text)]"
                  >
                    <AlertCircle
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {passwordForm.formState.errors.newPassword.message}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="secondary"
                disabled={isUpdatingPassword}
              >
                {isUpdatingPassword ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Updating...</span>
                  </>
                ) : (
                  "Update password"
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Sessions & Sign Out Card */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-foreground">
              Sessions
            </h2>
            <p className="text-sm text-muted-foreground">
              Sign out on this device or revoke sessions everywhere else.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              disabled={isRevokingSessions}
              onClick={handleSignOutOthers}
            >
              {isRevokingSessions ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Revoking...</span>
                </>
              ) : (
                <>
                  <MonitorOff className="h-4 w-4" aria-hidden="true" />
                  <span>Sign out other devices</span>
                </>
              )}
            </Button>

            <form action={signOutAction}>
              <SubmitButton variant="secondary" pendingText="Signing out...">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign out</span>
              </SubmitButton>
            </form>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
