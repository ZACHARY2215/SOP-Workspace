import { z } from "zod";

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name (at least 2 characters).")
    .max(80, "Name must be 80 characters or fewer."),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Enter your current password."),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters."),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from your current password.",
    path: ["newPassword"],
  });

export const inviteUserSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter a full name (at least 2 characters).")
    .max(80, "Name must be 80 characters or fewer."),
  email: z.string().trim().email("Enter a valid email address."),
  role: z.enum(["worker", "manager", "ceo"]),
});

export const updateUserRoleSchema = z.object({
  userId: z.string().uuid("Invalid user identifier."),
  role: z.enum(["worker", "manager", "ceo"]),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type InviteUserInput = z.infer<typeof inviteUserSchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
