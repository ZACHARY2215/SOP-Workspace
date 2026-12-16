import { z } from "zod";
import { uuidSchema } from "@/lib/validations/sop";

export const ALLOWED_REACTION_EMOJIS = ["👍", "✅", "👀", "🔥"] as const;

export const createChannelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Channel name must be at least 2 characters.")
    .max(40, "Channel name must be 40 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(200, "Description must be 200 characters or fewer.")
    .optional()
    .default(""),
  type: z.enum(["public", "leadership"]).default("public"),
  isAnnouncement: z.boolean().optional().default(false),
});

export const startDmSchema = z.object({
  targetUserId: uuidSchema,
});

export const sendMessageSchema = z
  .object({
    id: uuidSchema,
    channelId: uuidSchema,
    body: z
      .string()
      .trim()
      .max(4000, "Message must be 4,000 characters or fewer.")
      .optional()
      .default(""),
    replyToId: uuidSchema.nullable().optional().default(null),
    referencedSopId: uuidSchema.nullable().optional().default(null),
    attachmentPath: z.string().nullable().optional().default(null),
  })
  .refine(
    (data) =>
      data.body.length > 0 ||
      Boolean(data.referencedSopId) ||
      Boolean(data.attachmentPath),
    {
      message: "Enter a message, attach a screenshot, or reference an SOP.",
    }
  );

export const editMessageSchema = z.object({
  messageId: uuidSchema,
  body: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(4000, "Message must be 4,000 characters or fewer."),
});

export const deleteMessageSchema = z.object({
  messageId: uuidSchema,
});

export const toggleReactionSchema = z.object({
  messageId: uuidSchema,
  emoji: z.enum(ALLOWED_REACTION_EMOJIS),
});

export type CreateChannelInput = z.infer<typeof createChannelSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
