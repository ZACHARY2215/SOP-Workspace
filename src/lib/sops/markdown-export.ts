import type { LoadedSop } from "@/lib/sops/queries";
import { normalizeStepHtml, stripHtmlToPlainText } from "@/lib/sops/rich-text";

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function htmlToMarkdown(rawHtml: string): string {
  const normalized = normalizeStepHtml(rawHtml);
  if (!normalized) return "";

  let md = normalized;

  // Handle ordered lists sequentially
  md = md.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_match, inner: string) => {
    let idx = 0;
    const items = inner.replace(
      /<li[^>]*>([\s\S]*?)<\/li>/gi,
      (_liMatch, liBody: string) => {
        idx += 1;
        const cleanBody = liBody.replace(/<\/?p[^>]*>/gi, "").trim();
        return `${idx}. ${cleanBody}\n`;
      }
    );
    return `\n${items}\n`;
  });

  // Handle unordered lists
  md = md.replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, (_match, inner: string) => {
    const items = inner.replace(
      /<li[^>]*>([\s\S]*?)<\/li>/gi,
      (_liMatch, liBody: string) => {
        const cleanBody = liBody.replace(/<\/?p[^>]*>/gi, "").trim();
        return `- ${cleanBody}\n`;
      }
    );
    return `\n${items}\n`;
  });

  // Blockquotes
  md = md.replace(
    /<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi,
    (_match, inner: string) => {
      const clean = inner.replace(/<\/?p[^>]*>/gi, "\n").trim();
      return (
        clean
          .split("\n")
          .map((line) => `> ${line.trim()}`)
          .join("\n") + "\n\n"
      );
    }
  );

  // Inline formatting
  md = md
    .replace(/<br\s*\/?>/gi, "  \n")
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
    .replace(/<\/?p[^>]*>/gi, "\n")
    .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, "**$2**")
    .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<s[^>]*>([\s\S]*?)<\/s>/gi, "~~$1~~")
    .replace(/<u[^>]*>([\s\S]*?)<\/u>/gi, "$1")
    .replace(/<mark[^>]*>([\s\S]*?)<\/mark>/gi, "==$1==")
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, "`$1`")
    .replace(/<[^>]+>/g, "");

  md = decodeEntities(md);

  return md
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function sopToMarkdown(sop: LoadedSop): string {
  const lines: string[] = [
    `# ${sop.title}`,
    "",
    `- **Category:** ${sop.category_name}`,
    `- **Version:** v${sop.current_version}`,
    `- **Status:** ${sop.status === "published" ? "Published" : "Draft"}`,
    `- **Author:** ${sop.author_name}`,
    `- **Last Updated:** ${new Date(sop.updated_at).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })}`,
    "",
    "---",
    "",
  ];

  sop.steps.forEach((step, index) => {
    lines.push(`## ${index + 1}. ${step.title}`);
    lines.push("");

    const bodyMd = htmlToMarkdown(step.description);
    if (bodyMd) {
      lines.push(bodyMd);
      lines.push("");
    } else if (step.description) {
      const plain = stripHtmlToPlainText(step.description);
      if (plain) {
        lines.push(plain);
        lines.push("");
      }
    }

    if (step.image_path) {
      lines.push(`_[Attached visual: ${step.image_path}]_`);
      lines.push("");
    }
  });

  return lines.join("\n").trim() + "\n";
}
