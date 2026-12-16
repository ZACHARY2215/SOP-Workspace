import { normalizeStepHtml, sanitizeStepHtml } from "@/lib/sops/rich-text";

interface RichTextContentProps {
  content: string;
}

export function RichTextContent({ content }: RichTextContentProps) {
  const sanitized = sanitizeStepHtml(normalizeStepHtml(content));
  if (!sanitized) return null;

  return (
    <div
      className="sop-prose max-w-[70ch] text-sm leading-relaxed text-[var(--foreground-body)]"
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  );
}
