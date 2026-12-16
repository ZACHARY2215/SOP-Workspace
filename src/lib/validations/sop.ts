import { z } from "zod";

export const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export function getExtensionForMimeType(mimeType: string): string {
  switch (mimeType) {
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "png";
  }
}

export function isAllowedImageType(mimeType: string): boolean {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(mimeType);
}

export const uuidSchema = z.string().uuid();

export const sopStepInputSchema = z.object({
  id: z.string().uuid("Invalid step identifier."),
  title: z
    .string()
    .trim()
    .min(1, "Enter a step title.")
    .max(200, "Step title must be 200 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(25000, "Step description must be 25,000 characters or fewer.")
    .optional()
    .default(""),
  imagePath: z.string().nullable().optional().default(null),
});

export const saveSopSchema = z.object({
  sopId: z.string().uuid("Invalid SOP identifier."),
  isEdit: z.boolean(),
  title: z
    .string()
    .trim()
    .min(1, "Enter an SOP title.")
    .max(200, "SOP title must be 200 characters or fewer."),
  categoryId: z.string().uuid("Select a category."),
  status: z.enum(["draft", "published"]),
  changeNote: z
    .string()
    .trim()
    .max(240, "Change note must be 240 characters or fewer.")
    .optional()
    .default(""),
  steps: z.array(sopStepInputSchema).min(1, "Add at least one step."),
  removedImagePaths: z.array(z.string()).optional().default([]),
});

export const toggleSopStatusSchema = z.object({
  sopId: uuidSchema,
  status: z.enum(["draft", "published"]),
});

export const acknowledgeSopSchema = z.object({
  sopId: uuidSchema,
  versionNumber: z.number().int().min(1),
});

export const flagSopStepSchema = z.object({
  sopId: uuidSchema,
  stepId: uuidSchema.nullable().optional().default(null),
  stepTitle: z.string().trim().min(1).max(200),
  note: z
    .string()
    .trim()
    .min(3, "Describe what needs updating (at least 3 characters).")
    .max(1000, "Feedback note must be 1,000 characters or fewer."),
});

export const resolveSopFlagSchema = z.object({
  flagId: uuidSchema,
  sopId: uuidSchema,
});

export const toggleSopPinSchema = z.object({
  sopId: uuidSchema,
  isPinned: z.boolean(),
});

export const verifySopSchema = z.object({
  sopId: uuidSchema,
});

export const restoreSopVersionSchema = z.object({
  sopId: uuidSchema,
  versionId: uuidSchema,
});

export const toggleSopBookmarkSchema = z.object({
  sopId: uuidSchema,
  isBookmarked: z.boolean(),
});

export type SopStepPayload = z.infer<typeof sopStepInputSchema>;
export type SaveSopPayload = z.infer<typeof saveSopSchema>;
export type FlagSopStepPayload = z.infer<typeof flagSopStepSchema>;
