import sanitizeHtml from "sanitize-html";

export interface RichTextOption {
  id: string;
  label: string;
  value: string | null;
  swatchColor: string;
}

export const RICH_TEXT_COLORS: readonly RichTextOption[] = [
  {
    id: "default",
    label: "Default",
    value: null,
    swatchColor: "var(--foreground)",
  },
  {
    id: "indigo",
    label: "Indigo",
    value: "var(--rt-text-indigo)",
    swatchColor: "var(--rt-text-indigo)",
  },
  {
    id: "emerald",
    label: "Emerald",
    value: "var(--rt-text-emerald)",
    swatchColor: "var(--rt-text-emerald)",
  },
  {
    id: "amber",
    label: "Amber",
    value: "var(--rt-text-amber)",
    swatchColor: "var(--rt-text-amber)",
  },
  {
    id: "rose",
    label: "Rose",
    value: "var(--rt-text-rose)",
    swatchColor: "var(--rt-text-rose)",
  },
  {
    id: "muted",
    label: "Muted",
    value: "var(--rt-text-muted)",
    swatchColor: "var(--rt-text-muted)",
  },
];

export const RICH_TEXT_HIGHLIGHTS: readonly RichTextOption[] = [
  {
    id: "none",
    label: "None",
    value: null,
    swatchColor: "transparent",
  },
  {
    id: "amber",
    label: "Amber highlight",
    value: "var(--rt-hl-amber)",
    swatchColor: "var(--rt-hl-amber)",
  },
  {
    id: "indigo",
    label: "Indigo highlight",
    value: "var(--rt-hl-indigo)",
    swatchColor: "var(--rt-hl-indigo)",
  },
  {
    id: "emerald",
    label: "Emerald highlight",
    value: "var(--rt-hl-emerald)",
    swatchColor: "var(--rt-hl-emerald)",
  },
  {
    id: "rose",
    label: "Rose highlight",
    value: "var(--rt-hl-rose)",
    swatchColor: "var(--rt-hl-rose)",
  },
];

const ALLOWED_TEXT_COLOR_REGEX =
  /^\s*var\(--rt-text-(indigo|emerald|amber|rose|muted)\)\s*$/;
const ALLOWED_HIGHLIGHT_BG_REGEX =
  /^\s*var\(--rt-hl-(amber|indigo|emerald|rose)\)\s*$/;

const BLOCK_HTML_HINT_REGEX =
  /<\s*(p|ul|ol|li|blockquote|strong|b|em|i|u|s|code|mark|span|br)\b/i;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Normalizes either legacy plain-text step descriptions or rich HTML into
 * sanitized semantic HTML safe for rendering and editing.
 */
export function sanitizeStepHtml(html: string): string {
  if (!html || !html.trim()) return "";

  const clean = sanitizeHtml(html, {
    allowedTags: [
      "p",
      "br",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "code",
      "mark",
      "span",
      "ul",
      "ol",
      "li",
      "blockquote",
    ],
    allowedAttributes: {
      mark: ["data-color", "style"],
      span: ["style"],
    },
    allowedStyles: {
      span: {
        color: [ALLOWED_TEXT_COLOR_REGEX],
      },
      mark: {
        "background-color": [ALLOWED_HIGHLIGHT_BG_REGEX],
      },
    },
    disallowedTagsMode: "discard",
  }).trim();

  if (!stripHtmlToPlainText(clean)) {
    return "";
  }

  return clean;
}

/**
 * Converts legacy plain-text descriptions (newlines without HTML tags) into
 * paragraph HTML and sanitizes everything through the strict allowlist.
 */
export function normalizeStepHtml(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  if (!BLOCK_HTML_HINT_REGEX.test(trimmed)) {
    const paragraphs = trimmed
      .split(/\n{2,}/)
      .map((para) => {
        const lines = para
          .split(/\n/)
          .map((line) => escapeHtml(line))
          .join("<br />");
        return `<p>${lines}</p>`;
      })
      .join("");
    return sanitizeStepHtml(paragraphs);
  }

  return sanitizeStepHtml(trimmed);
}

/**
 * Strips all HTML tags cleanly for dashboard search indexing and word counts.
 */
export function stripHtmlToPlainText(raw: string): string {
  if (!raw) return "";
  const stripped = sanitizeHtml(raw, {
    allowedTags: [],
    allowedAttributes: {},
  });
  return stripped.replace(/\s+/g, " ").trim();
}

export function estimateSopReadMinutes(
  steps: { title: string; description: string; image_path: string | null }[]
): number {
  let words = 0;
  let imageCount = 0;

  for (const step of steps) {
    const text = `${step.title} ${stripHtmlToPlainText(step.description)}`.trim();
    if (text) {
      words += text.split(/\s+/).length;
    }
    if (step.image_path) {
      imageCount += 1;
    }
  }

  const minutes = Math.ceil(words / 200 + imageCount * 0.25);
  return Math.max(1, minutes);
}
