import { z } from "zod";
import { stripHtmlToPlainText } from "@/lib/sops/rich-text";

if (typeof window !== "undefined") {
  throw new Error("ai-generator must only be imported on the server.");
}

const GEMINI_MODEL = "gemini-2.5-flash";

const generatedStepSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(12000),
  imageHint: z.string().trim().max(400).optional().default(""),
  narrationScript: z.string().trim().max(600).optional().default(""),
  calloutLabel: z.string().trim().max(80).optional().default(""),
});

const generatedQuizItemSchema = z.object({
  question: z.string().trim().min(4).max(400),
  options: z.array(z.string().trim().min(1).max(240)).min(2).max(5),
  correctIndex: z.number().int().min(0).max(4),
  explanation: z.string().trim().max(400).optional().default(""),
});

const aiProposalSchema = z.object({
  title: z.string().trim().min(2).max(200),
  suggestedCategoryId: z.string().nullable().optional().default(null),
  summary: z.string().trim().max(400).optional().default(""),
  steps: z.array(generatedStepSchema).min(1).max(16),
  quiz: z.array(generatedQuizItemSchema).max(8).optional().default([]),
});

const aiQuizListSchema = z.object({
  quiz: z.array(generatedQuizItemSchema).min(1).max(8),
});

export type GeneratedSopProposal = z.infer<typeof aiProposalSchema>;
export type GeneratedQuizItem = z.infer<typeof generatedQuizItemSchema>;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

async function callGeminiJson(prompt: string): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add a free Gemini API key to .env.local and Vercel environment variables."
    );
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.35,
        responseMimeType: "application/json",
      },
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    if (res.status === 429) {
      throw new Error("Gemini AI rate limit reached. Wait a moment and retry.");
    }
    throw new Error(
      `Gemini AI request failed (${res.status}): ${errBody.slice(0, 180) || res.statusText}`
    );
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini returned an empty response. Try rephrasing.");
  }

  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  return JSON.parse(cleaned);
}

export async function generateSopProposalWithGemini(params: {
  instructions: string;
  availableCategories: { id: string; name: string }[];
}): Promise<GeneratedSopProposal> {
  const categoriesList = params.availableCategories
    .map((c) => `- id: "${c.id}", name: "${c.name}"`)
    .join("\n");

  const prompt = `You are an Operations Training Director designing a crystal-clear, beginner-proof Standard Operating Procedure (SOP) so any brand-new teammate with zero prior context can follow it without mistakes.

Convert the user's rough instructions into a structured Guided Workflow proposal in valid JSON ONLY.

Available categories:
${categoriesList || "(none yet — set suggestedCategoryId to null)"}

Output JSON schema:
{
  "title": "Clear action-oriented SOP title (max 100 chars)",
  "suggestedCategoryId": "matching category id from list above or null",
  "summary": "1-sentence goal of this procedure",
  "steps": [
    {
      "title": "Short imperative step title (e.g. Open Billing Portal)",
      "description": "Beginner-friendly HTML using only <p>, <strong>, <ul>, <ol>, <li> tags. Explain the why and exact clicks clearly.",
      "imageHint": "Specific screenshot guide telling the author exactly what screen/area to capture for this step (e.g. 'Screenshot of the Top-Right Settings menu with Account selected')",
      "narrationScript": "1-2 short natural spoken sentences for automatic voice-over narration describing this step.",
      "calloutLabel": "Optional 2-4 word label if highlighting a key button or UI region (e.g. 'Save Changes button'), or empty string"
    }
  ],
  "quiz": [
    {
      "question": "Practical comprehension question verifying they understood a critical step or safety check",
      "options": ["Option A", "Option B", "Option C"],
      "correctIndex": 0,
      "explanation": "Short 1-sentence coaching explanation shown if someone picks the wrong answer"
    }
  ]
}

Rules:
- Break big actions into small atomic steps (typically 3 to 8 steps).
- Write 3 to 4 practical multiple-choice quiz questions with 3-4 options each.
- Keep narrationScript conversational and clear so browser text-to-speech sounds natural.
- Every step MUST include a concrete imageHint describing what visual/screenshot belongs there.

User's rough instructions:
"""
${params.instructions.trim()}
"""`;

  const rawJson = await callGeminiJson(prompt);
  const parsed = aiProposalSchema.safeParse(rawJson);

  if (!parsed.success) {
    throw new Error("AI response did not match the SOP structure. Try again.");
  }

  // Clamp quiz correctIndex & validate suggestedCategoryId
  const validCategoryIds = new Set(params.availableCategories.map((c) => c.id));
  const safeCategoryId =
    parsed.data.suggestedCategoryId &&
    validCategoryIds.has(parsed.data.suggestedCategoryId)
      ? parsed.data.suggestedCategoryId
      : null;

  return {
    ...parsed.data,
    suggestedCategoryId: safeCategoryId,
    quiz: parsed.data.quiz.map((q) => ({
      ...q,
      correctIndex: Math.min(q.correctIndex, Math.max(0, q.options.length - 1)),
    })),
  };
}

export async function generateQuizFromSopWithGemini(params: {
  title: string;
  steps: { title: string; description: string }[];
}): Promise<GeneratedQuizItem[]> {
  const stepText = params.steps
    .map(
      (s, i) =>
        `Step ${i + 1}: ${s.title}\n${stripHtmlToPlainText(s.description)}`
    )
    .join("\n\n");

  const prompt = `You are a training lead writing a short 3-to-4 question comprehension test for teammates who just read this SOP.

Output valid JSON ONLY matching:
{
  "quiz": [
    {
      "question": "Clear practical question",
      "options": ["Choice A", "Choice B", "Choice C"],
      "correctIndex": 0,
      "explanation": "Short coaching explanation why this answer is right"
    }
  ]
}

Rules:
- Test genuine understanding, order of critical steps, and edge cases — not trivia.
- Give 3 or 4 realistic options per question and vary correctIndex across questions.

SOP Title: ${params.title}
Steps:
${stepText}`;

  const rawJson = await callGeminiJson(prompt);
  const parsed = aiQuizListSchema.safeParse(rawJson);

  if (!parsed.success) {
    throw new Error("AI could not build quiz questions from these steps.");
  }

  return parsed.data.quiz.map((q) => ({
    ...q,
    correctIndex: Math.min(q.correctIndex, Math.max(0, q.options.length - 1)),
  }));
}
