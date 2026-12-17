import { z } from "zod";
import { stripHtmlToPlainText } from "@/lib/sops/rich-text";
import type { StepCalloutBox } from "@/lib/types/database";

if (typeof window !== "undefined") {
  throw new Error("ai-generator must only be imported on the server.");
}

const GEMINI_MODEL_CHAIN = [
  "gemini-3-flash-preview",
  "gemini-flash-lite-latest",
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
] as const;

const GEMINI_TIMEOUT_MS = 12_000;

function extractCleanGeminiError(rawBody: string, status: number, statusText: string): string {
  if (status === 429) {
    return "Gemini AI rate limit reached. Wait a moment and retry.";
  }
  if (status === 503 || status === 502 || status === 504) {
    return "Gemini AI is experiencing temporary high demand. Please retry in a few seconds.";
  }
  try {
    const parsed = JSON.parse(rawBody) as { error?: { message?: string } };
    const msg = parsed.error?.message?.trim();
    if (msg) return msg;
  } catch {
    // Non-JSON response body
  }
  return `Gemini AI request failed (${status}): ${rawBody.slice(0, 140) || statusText}`;
}

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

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

const askAiCitationSchema = z.object({
  sopId: z.string().trim().min(1).max(80),
  sopTitle: z.string().trim().min(1).max(200),
  stepNumber: z.number().int().min(1).max(100).nullable().optional().default(null),
  stepTitle: z.string().trim().max(200).nullable().optional().default(null),
  excerpt: z.string().trim().max(320).optional().default(""),
});

const askAiResponseSchema = z.object({
  answer: z.string().trim().min(1).max(2500),
  notCovered: z.boolean().optional().default(false),
  citations: z.array(askAiCitationSchema).max(6).optional().default([]),
});

const visionSpotlightSchema = z.object({
  found: z.boolean().default(false),
  x: z.number().min(0).max(1).optional().default(0.2),
  y: z.number().min(0).max(1).optional().default(0.2),
  w: z.number().min(0.04).max(1).optional().default(0.3),
  h: z.number().min(0.04).max(1).optional().default(0.18),
  label: z.string().trim().max(60).optional().default(""),
});

export type GeneratedSopProposal = z.infer<typeof aiProposalSchema>;
export type GeneratedQuizItem = z.infer<typeof generatedQuizItemSchema>;
export type AskWorkspaceAiResult = z.infer<typeof askAiResponseSchema>;

export interface AskAiCorpusItem {
  id: string;
  title: string;
  categoryName: string;
  steps: {
    stepOrder: number;
    title: string;
    descriptionPlain: string;
  }[];
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

async function callGeminiWithModel(
  model: string,
  parts: GeminiPart[],
  apiKey: string
): Promise<Response> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  return fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: "application/json",
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
  });
}

async function callGeminiJson(input: string | GeminiPart[]): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add a Gemini API key to .env.local and Vercel environment variables."
    );
  }

  const parts: GeminiPart[] =
    typeof input === "string" ? [{ text: input }] : input;

  let res: Response | null = null;
  let lastBody = "";

  for (let i = 0; i < GEMINI_MODEL_CHAIN.length; i++) {
    const model = GEMINI_MODEL_CHAIN[i];
    try {
      res = await callGeminiWithModel(model, parts, apiKey);
    } catch (err) {
      const isLast = i === GEMINI_MODEL_CHAIN.length - 1;
      if (isLast) {
        const isTimeout =
          err instanceof Error &&
          (err.name === "TimeoutError" || err.name === "AbortError");
        throw new Error(
          isTimeout
            ? "Gemini AI timed out under high demand. Please retry in a few seconds."
            : "Network error reaching Gemini AI. Please retry."
        );
      }
      continue;
    }

    if (res.ok) break;

    lastBody = await res.text().catch(() => "");
    const retryable =
      res.status === 404 ||
      res.status === 408 ||
      res.status === 429 ||
      res.status >= 500;

    if (!retryable || i === GEMINI_MODEL_CHAIN.length - 1) {
      throw new Error(extractCleanGeminiError(lastBody, res.status, res.statusText));
    }

    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  if (!res || !res.ok) {
    throw new Error(
      extractCleanGeminiError(
        lastBody,
        res?.status ?? 503,
        res?.statusText ?? "Unavailable"
      )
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

export async function askWorkspaceAiWithGemini(params: {
  question: string;
  sopCorpus: AskAiCorpusItem[];
}): Promise<AskWorkspaceAiResult> {
  if (params.sopCorpus.length === 0) {
    return {
      answer:
        "Not covered in our SOPs yet. There are no published SOPs matching this workspace library yet.",
      notCovered: true,
      citations: [],
    };
  }

  const validSopIds = new Set(params.sopCorpus.map((s) => s.id));
  const sopLookup = new Map(params.sopCorpus.map((s) => [s.id, s]));

  const formattedLibrary = params.sopCorpus
    .slice(0, 45)
    .map((sop) => {
      const stepsBlock = sop.steps
        .slice(0, 20)
        .map(
          (st) =>
            `  - Step ${st.stepOrder} (${st.title}): ${st.descriptionPlain.slice(0, 450)}`
        )
        .join("\n");
      return `[SOP id="${sop.id}" category="${sop.categoryName}"] ${sop.title}\n${stepsBlock}`;
    })
    .join("\n\n");

  const prompt = `You are the Workspace SOP Assistant for a team.
Answer the teammate's question STRICTLY and ONLY using the published SOPs provided below. Do NOT invent steps or rely on outside knowledge.
If the SOP library does not cover the question, set "notCovered": true and answer starting with "Not covered in our SOPs yet." explaining briefly what seems missing so a Manager can create an SOP for it.

Return valid JSON ONLY matching:
{
  "answer": "Clear, concise, practical answer quoting the exact SOP steps (max 2-3 short paragraphs or bullet points).",
  "notCovered": false,
  "citations": [
    {
      "sopId": "exact sop id from library above",
      "sopTitle": "exact SOP title",
      "stepNumber": 2,
      "stepTitle": "exact step title",
      "excerpt": "short relevant phrase from that step (max 140 chars)"
    }
  ]
}

Published SOP Library:
${formattedLibrary}

Question:
"""
${params.question.trim()}
"""`;

  const rawJson = await callGeminiJson(prompt);
  const parsed = askAiResponseSchema.safeParse(rawJson);

  if (!parsed.success) {
    throw new Error("AI assistant returned an unexpected format. Try rephrasing.");
  }

  const cleanCitations = parsed.data.citations
    .filter((c) => validSopIds.has(c.sopId))
    .map((c) => {
      const matchedSop = sopLookup.get(c.sopId)!;
      const matchedStep =
        c.stepNumber !== null
          ? matchedSop.steps.find((s) => s.stepOrder === c.stepNumber)
          : undefined;
      return {
        sopId: matchedSop.id,
        sopTitle: matchedSop.title,
        stepNumber: matchedStep ? matchedStep.stepOrder : null,
        stepTitle: matchedStep ? matchedStep.title : c.stepTitle,
        excerpt: c.excerpt,
      };
    });

  return {
    answer: parsed.data.answer,
    notCovered: parsed.data.notCovered || cleanCitations.length === 0,
    citations: cleanCitations,
  };
}

export async function detectStepSpotlightWithGemini(params: {
  stepTitle: string;
  stepDescription: string;
  calloutHint?: string | null;
  imageBase64: string;
  mimeType: string;
}): Promise<StepCalloutBox | null> {
  const plainDesc = stripHtmlToPlainText(params.stepDescription).slice(0, 800);
  const hint = params.calloutHint?.trim() || "";

  const instruction = `You are a visual SOP training assistant inspecting a 16:9 screenshot for an SOP step.
Identify the single clearest UI element, button, form field, menu, or target region in the screenshot that corresponds to this step, so we can highlight it with a spotlight callout rectangle.

Step Title: "${params.stepTitle.trim()}"
Step Instructions: "${plainDesc || "None provided"}"
Target Hint: "${hint || "Highlight the key button or focal UI element"}"

Return valid JSON ONLY matching:
{
  "found": true,
  "x": 0.42,
  "y": 0.18,
  "w": 0.24,
  "h": 0.12,
  "label": "Short 2-4 word label"
}

Coordinates MUST be normalized between 0.0 and 1.0 relative to the full image (x = left edge, y = top edge, w = width, h = height, with x+w <= 1.0 and y+h <= 1.0).
If the image is completely unrelated or has no clear focal UI region to highlight, return {"found": false}.`;

  const rawJson = await callGeminiJson([
    { text: instruction },
    {
      inlineData: {
        mimeType: params.mimeType,
        data: params.imageBase64,
      },
    },
  ]);

  const parsed = visionSpotlightSchema.safeParse(rawJson);
  if (!parsed.success || !parsed.data.found) {
    return null;
  }

  const x = Math.max(0.02, Math.min(0.88, parsed.data.x));
  const y = Math.max(0.02, Math.min(0.88, parsed.data.y));
  const w = Math.max(0.06, Math.min(1 - x - 0.01, parsed.data.w));
  const h = Math.max(0.06, Math.min(1 - y - 0.01, parsed.data.h));
  const label = (parsed.data.label || hint || params.stepTitle).slice(0, 60).trim();

  return {
    x: Number(x.toFixed(4)),
    y: Number(y.toFixed(4)),
    w: Number(w.toFixed(4)),
    h: Number(h.toFixed(4)),
    ...(label ? { label } : {}),
  };
}

const stepVisualSvgResponseSchema = z.object({
  svg: z.string().trim().min(40).max(60000),
  calloutBox: z
    .object({
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
      w: z.number().min(0.03).max(1),
      h: z.number().min(0.03).max(1),
      label: z.string().trim().max(60).optional().default(""),
    })
    .nullable()
    .optional()
    .default(null),
});

function sanitizeGeneratedSvg(rawSvg: string): string {
  let svg = rawSvg.trim();
  const startIdx = svg.search(/<svg[\s>]/i);
  const endIdx = svg.toLowerCase().lastIndexOf("</svg>");
  if (startIdx === -1 || endIdx === -1) {
    throw new Error("Generated visual did not return valid SVG markup.");
  }
  svg = svg.slice(startIdx, endIdx + 6);

  // Strip potentially unsafe elements, event handlers, and external references
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<(object|embed|image|use|audio|video|link|meta)\b[^>]*\/?>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/https?:\/\/[^\s"'<>)]+/gi, "");

  // Ensure crisp 1600x900 viewBox & explicit pixel dimensions for Canvas rasterization
  if (!/viewBox\s*=/i.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg viewBox="0 0 1600 900"');
  }
  if (!/\bwidth\s*=/i.test(svg.slice(0, 220))) {
    svg = svg.replace(/<svg\b/i, '<svg width="1600" height="900"');
  }
  if (!/\bxmlns\s*=/i.test(svg.slice(0, 240))) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  return svg;
}

export async function generateStepVisualSvgWithGemini(params: {
  stepTitle: string;
  stepDescription: string;
  visualPrompt: string;
  calloutHint?: string | null;
}): Promise<{ svg: string; calloutBox: StepCalloutBox | null }> {
  const plainDesc = stripHtmlToPlainText(params.stepDescription).slice(0, 900);
  const promptText = `You are a Senior UI Product Designer creating a super crisp, easy-to-read 16:9 (1600x900) application UI mockup illustration for an SOP training step so any beginner immediately recognizes the exact screen, menu, buttons, and layout.

Step Title: "${params.stepTitle.trim()}"
Step Instructions: "${plainDesc || "None provided"}"
Requested Visual Description: "${params.visualPrompt.trim()}"
Optional Spotlight Target Hint: "${params.calloutHint?.trim() || ""}"

Design a realistic, faithful, uncluttered 1600x900 SVG mockup showing the described interface (e.g., Reddit, YouTube Studio, Billing Portal, Admin Dashboard, etc. — matching authentic layout conventions, dark/light surfaces, realistic cards, crisp sans-serif text via font-family="Inter, Arial, sans-serif", icons with simple paths/circles, and clearly legible buttons/tabs).

STRICT OUTPUT RULES:
1. Return valid JSON ONLY matching:
{
  "svg": "<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 1600 900\\" width=\\"1600\\" height=\\"900\\">...</svg>",
  "calloutBox": { "x": 0.68, "y": 0.24, "w": 0.18, "h": 0.08, "label": "Click Create Post" }
}
2. Use ONLY pure self-contained SVG shapes (<rect>, <circle>, <path>, <line>, <text>, <tspan>, <g>, <defs>, <linearGradient>).
3. NEVER use <image>, <foreignObject>, <script>, external URLs, or CSS animations.
4. Keep text inside SVG well-spaced, high contrast, with zero overlapping labels. Keep total SVG under 25,000 characters.
5. Set calloutBox (normalized 0..1 coordinates) around the main target button/area the teammate needs to look at, or null if not needed.`;

  const rawJson = await callGeminiJson(promptText);
  const parsed = stepVisualSvgResponseSchema.safeParse(rawJson);

  if (!parsed.success) {
    throw new Error("Could not generate a clean UI mockup for this prompt. Try describing the screen more simply.");
  }

  const cleanSvg = sanitizeGeneratedSvg(parsed.data.svg);
  const rawBox = parsed.data.calloutBox;
  let calloutBox: StepCalloutBox | null = null;
  if (rawBox) {
    const x = Math.max(0.02, Math.min(0.88, rawBox.x));
    const y = Math.max(0.02, Math.min(0.88, rawBox.y));
    const w = Math.max(0.05, Math.min(1 - x - 0.01, rawBox.w));
    const h = Math.max(0.05, Math.min(1 - y - 0.01, rawBox.h));
    const label = (rawBox.label || "").trim().slice(0, 60);
    calloutBox = {
      x: Number(x.toFixed(4)),
      y: Number(y.toFixed(4)),
      w: Number(w.toFixed(4)),
      h: Number(h.toFixed(4)),
      ...(label ? { label } : {}),
    };
  }

  return { svg: cleanSvg, calloutBox };
}
