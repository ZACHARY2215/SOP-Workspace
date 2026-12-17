import { z } from "zod";
import { VISUAL_BLUEPRINT_IDS } from "@/lib/sops/platform-blueprints";

const uuid = z.string().uuid("Invalid identifier.");

export const askWorkspaceAiSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, "Ask a question (at least 3 characters).")
    .max(600, "Question must be 600 characters or fewer."),
});

export const autoSpotlightStepSchema = z.object({
  stepTitle: z.string().trim().min(1, "Step title is required.").max(200),
  stepDescription: z.string().max(12000).optional().default(""),
  calloutHint: z.string().max(400).nullable().optional().default(null),
  imageBase64: z.string().min(20, "Image payload is missing.").max(7_500_000),
  mimeType: z.enum(["image/webp", "image/png", "image/jpeg"]),
});

export const generateStepVisualSchema = z.object({
  stepTitle: z.string().trim().min(1, "Add a step title first.").max(200),
  stepDescription: z.string().max(12000).optional().default(""),
  visualPrompt: z
    .string()
    .trim()
    .min(4, "Describe what UI screen or visual you want to generate.")
    .max(500, "Visual prompt must be 500 characters or fewer."),
  calloutHint: z.string().max(400).nullable().optional().default(null),
  blueprint: z.enum(VISUAL_BLUEPRINT_IDS).optional().default("auto"),
});

export const createTrainingTrackSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Track title must be at least 2 characters.")
    .max(120, "Track title must be 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(400, "Description must be 400 characters or fewer.")
    .optional()
    .default(""),
  sopIds: z
    .array(uuid)
    .min(1, "Select at least one published SOP for this track.")
    .max(30, "Maximum 30 SOPs per track."),
});

export const assignTrainingTrackSchema = z
  .object({
    trackId: uuid,
    targetType: z.enum(["role", "user"]),
    targetRole: z.enum(["worker", "manager", "ceo"]).nullable().optional(),
    targetUserId: uuid.nullable().optional(),
    dueDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid YYYY-MM-DD date.")
      .nullable()
      .optional(),
  })
  .superRefine((val, ctx) => {
    if (val.targetType === "role" && !val.targetRole) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Choose a role to assign.",
        path: ["targetRole"],
      });
    }
    if (val.targetType === "user" && !val.targetUserId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Choose a team member to assign.",
        path: ["targetUserId"],
      });
    }
  });

export const startSopRunSchema = z.object({
  sopId: uuid,
  runLabel: z
    .string()
    .trim()
    .min(2, "Give this run a short label (e.g. client or shift name).")
    .max(140, "Run label must be 140 characters or fewer."),
});

export const updateRunStepSchema = z.object({
  runId: uuid,
  runStepId: uuid,
  isCompleted: z.boolean().optional(),
  note: z
    .string()
    .trim()
    .max(500, "Step note must be 500 characters or fewer.")
    .nullable()
    .optional(),
});

export const completeSopRunSchema = z.object({
  runId: uuid,
  signoffName: z
    .string()
    .trim()
    .min(2, "Enter your full name to sign off this run.")
    .max(120, "Name must be 120 characters or fewer."),
});

export const requestDraftChangesSchema = z.object({
  sopId: uuid,
  feedback: z
    .string()
    .trim()
    .min(4, "Add a brief note explaining what to update.")
    .max(600, "Feedback must be 600 characters or fewer."),
});
