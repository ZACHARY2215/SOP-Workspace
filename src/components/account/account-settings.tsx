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
  Trash2,
  Upload,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { signOutAction } from "@/app/(auth)/actions";
import {
  changePasswordAction,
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
import { getInitials, ROLE_META } from "@/lib/auth/permissions";
import type { AuthenticatedProfile } from "@/lib/auth/session";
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
  const [showPassword, setShowPassword] = useState(false);

  const [isSavingProfile, startProfileTransition] = useTransition();
  const [isUpdatingAvatar, startAvatarTransition] = useTransition();
  const [isUpdatingPassword, startPasswordTransition] = useTransition();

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
      password: "",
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
        toast.error(result.error);
        return;
      }
      passwordForm.reset();
      toast.success("Password updated");
    });
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8 pb-20 sm:px-8 space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[#F5F5F5]">
          Account Settings
        </h1>
        <p className="text-sm text-[#A1A1AA]">
          Manage your profile details, avatar, and password.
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
                "rounded-full border px-2.5 py-0.5 text-xs font-medium",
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
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={watchedName || profile.email || "Profile avatar"}
                className="h-16 w-16 shrink-0 rounded-full border border-[#2A2A2A] object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-[#2A2A2A] bg-[#242424] text-lg font-semibold text-[#F5F5F5]">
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
                    className="text-red-300 hover:bg-red-500/10 hover:text-red-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </Button>
                )}
              </div>
              <p className="text-xs text-[#A1A1AA]">
                PNG, JPEG, WebP, or GIF up to 5 MB.
              </p>
            </div>
          </div>

          <form
            onSubmit={profileForm.handleSubmit(onSaveProfile)}
            noValidate
            className="space-y-4"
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
                    className="flex items-center gap-1.5 text-xs text-red-300"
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
                  className="bg-[#141414] text-[#A1A1AA]"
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

      {/* Password Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Password</CardTitle>
          <CardDescription>
            Update the password you use to sign in to SOP Workspace.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={passwordForm.handleSubmit(onChangePassword)}
            noValidate
            className="space-y-4"
          >
            <div className="max-w-sm space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="account-new-password">New password</Label>
                <span
                  id="account-password-hint"
                  className="text-xs text-[#A1A1AA]"
                >
                  At least 8 characters
                </span>
              </div>
              <div className="relative">
                <Input
                  id="account-new-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Enter new password"
                  disabled={isUpdatingPassword}
                  className="pr-10"
                  aria-invalid={
                    passwordForm.formState.errors.password ? "true" : "false"
                  }
                  aria-describedby={
                    passwordForm.formState.errors.password
                      ? "account-password-hint account-password-error"
                      : "account-password-hint"
                  }
                  {...passwordForm.register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#A1A1AA] transition-colors hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordForm.formState.errors.password && (
                <p
                  id="account-password-error"
                  className="flex items-center gap-1.5 text-xs text-red-300"
                >
                  <AlertCircle
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {passwordForm.formState.errors.password.message}
                  </span>
                </p>
              )}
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

      {/* Sign Out Card */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#F5F5F5]">Sign out</h2>
            <p className="text-sm text-[#A1A1AA]">
              End your current session on this device.
            </p>
          </div>
          <form action={signOutAction}>
            <Button type="submit" variant="secondary">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
