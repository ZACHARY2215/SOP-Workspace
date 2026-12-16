"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import {
  Baseline,
  Bold,
  Code,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Quote,
  RemoveFormatting,
  Strikethrough,
  Underline as UnderlineIcon,
} from "lucide-react";
import { Tooltip } from "@/components/ui/tooltip";
import {
  normalizeStepHtml,
  RICH_TEXT_COLORS,
  RICH_TEXT_HIGHLIGHTS,
} from "@/lib/sops/rich-text";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  id: string;
  ariaLabel: string;
  value: string;
  disabled?: boolean;
  placeholder?: string;
  onChange: (html: string) => void;
}

interface ToolbarButtonProps {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function ToolbarButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <Tooltip content={label} side="top">
      <button
        type="button"
        disabled={disabled}
        aria-label={label}
        aria-pressed={active}
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClick}
        className={cn(
          "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md whitespace-nowrap text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 cursor-pointer",
          active
            ? "bg-surface-hover text-accent-indigo"
            : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
        )}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export function RichTextEditor({
  id,
  ariaLabel,
  value,
  disabled = false,
  placeholder = "Describe how to complete this step in detail...",
  onChange,
}: RichTextEditorProps) {
  const [openMenu, setOpenMenu] = useState<"color" | "highlight" | null>(null);
  const [, setSelectionTick] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string>(normalizeStepHtml(value));

  const initialHtml = useMemo(() => normalizeStepHtml(value), [value]);

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    content: initialHtml,
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": ariaLabel,
        class:
          "sop-prose min-h-[104px] px-3.5 py-3 text-sm leading-relaxed text-foreground focus-visible:outline-none",
      },
    },
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        horizontalRule: false,
        link: false,
      }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      Placeholder.configure({ placeholder }),
    ],
    onUpdate: ({ editor: currentEditor }) => {
      const html = currentEditor.isEmpty ? "" : currentEditor.getHTML();
      lastEmittedRef.current = html;
      onChange(html);
    },
    onSelectionUpdate: () => {
      setSelectionTick((prev) => prev + 1);
    },
    onTransaction: () => {
      setSelectionTick((prev) => prev + 1);
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [disabled, editor]);

  useEffect(() => {
    if (!editor) return;
    const normalized = normalizeStepHtml(value);
    if (normalized !== lastEmittedRef.current) {
      lastEmittedRef.current = normalized;
      editor.commands.setContent(normalized, { emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu]);

  const activeTextColor =
    (editor?.getAttributes("textStyle")?.color as string | undefined) ?? null;
  const activeHighlightColor =
    (editor?.getAttributes("highlight")?.color as string | undefined) ?? null;

  return (
    <div
      ref={containerRef}
      className={cn(
        "rounded-lg bg-surface-elevated ring-1 ring-inset ring-border transition-shadow duration-150 focus-within:ring-2 focus-within:ring-ring",
        disabled && "opacity-60"
      )}
    >
      {/* Formatting Toolbar */}
      <div
        role="toolbar"
        aria-label="Step description formatting"
        className="flex flex-wrap items-center gap-0.5 bg-surface/60 px-2 py-1.5 rounded-t-lg border-b border-border/60"
      >
        <ToolbarButton
          label="Bold (Ctrl+B)"
          active={Boolean(editor?.isActive("bold"))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold className="h-3.5 w-3.5" aria-hidden="true" />
        </ToolbarButton>

        <ToolbarButton
          label="Italic (Ctrl+I)"
          active={Boolean(editor?.isActive("italic"))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-3.5 w-3.5" aria-hidden="true" />
        </ToolbarButton>

        <ToolbarButton
          label="Underline (Ctrl+U)"
          active={Boolean(editor?.isActive("underline"))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </ToolbarButton>

        <ToolbarButton
          label="Strikethrough"
          active={Boolean(editor?.isActive("strike"))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="h-3.5 w-3.5" aria-hidden="true" />
        </ToolbarButton>

        <ToolbarButton
          label="Inline code"
          active={Boolean(editor?.isActive("code"))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleCode().run()}
        >
          <Code className="h-3.5 w-3.5" aria-hidden="true" />
        </ToolbarButton>

        <span
          aria-hidden="true"
          className="mx-1.5 h-4 w-px bg-border/80"
        />

        <ToolbarButton
          label="Bulleted list"
          active={Boolean(editor?.isActive("bulletList"))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List className="h-3.5 w-3.5" aria-hidden="true" />
        </ToolbarButton>

        <ToolbarButton
          label="Numbered list"
          active={Boolean(editor?.isActive("orderedList"))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="h-3.5 w-3.5" aria-hidden="true" />
        </ToolbarButton>

        <ToolbarButton
          label="Callout quote"
          active={Boolean(editor?.isActive("blockquote"))}
          disabled={disabled || !editor}
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="h-3.5 w-3.5" aria-hidden="true" />
        </ToolbarButton>

        <span
          aria-hidden="true"
          className="mx-1.5 h-4 w-px bg-border/80"
        />

        {/* Highlight Popover */}
        <div className="relative">
          <Tooltip content="Highlight color" side="top">
            <button
              type="button"
              disabled={disabled || !editor}
              aria-label="Highlight color"
              aria-expanded={openMenu === "highlight"}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() =>
                setOpenMenu((prev) =>
                  prev === "highlight" ? null : "highlight"
                )
              }
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-md px-1.5 whitespace-nowrap text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 cursor-pointer",
                editor?.isActive("highlight")
                  ? "bg-surface-hover text-foreground"
                  : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
              )}
            >
              <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full ring-1 ring-border"
                style={{
                  backgroundColor: activeHighlightColor || "var(--rt-hl-amber)",
                }}
              />
            </button>
          </Tooltip>

          {openMenu === "highlight" && (
            <div
              role="menu"
              aria-label="Highlight palette"
              className="absolute left-0 top-full z-30 mt-1.5 flex items-center gap-1 rounded-lg bg-surface p-1.5 shadow-[0_6px_20px_var(--shadow-color-strong)] ring-1 ring-border"
            >
              {RICH_TEXT_HIGHLIGHTS.map((option) => {
                const isSelected =
                  (option.value === null && !activeHighlightColor) ||
                  option.value === activeHighlightColor;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitem"
                    title={option.label}
                    aria-label={option.label}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      if (!editor) return;
                      if (option.value === null) {
                        editor.chain().focus().unsetHighlight().run();
                      } else {
                        editor
                          .chain()
                          .focus()
                          .setHighlight({ color: option.value })
                          .run();
                      }
                      setOpenMenu(null);
                    }}
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-md whitespace-nowrap transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                      isSelected && "ring-2 ring-accent-indigo"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "h-4 w-4 rounded-sm ring-1 ring-border",
                        option.value === null && "relative bg-surface-elevated"
                      )}
                      style={
                        option.value
                          ? { backgroundColor: option.swatchColor }
                          : undefined
                      }
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Text Color Popover */}
        <div className="relative">
          <Tooltip content="Text color" side="top">
            <button
              type="button"
              disabled={disabled || !editor}
              aria-label="Text color"
              aria-expanded={openMenu === "color"}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() =>
                setOpenMenu((prev) => (prev === "color" ? null : "color"))
              }
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-md px-1.5 whitespace-nowrap text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 cursor-pointer",
                activeTextColor
                  ? "bg-surface-hover text-foreground"
                  : "text-muted-foreground hover:bg-surface-hover hover:text-foreground"
              )}
            >
              <Baseline className="h-3.5 w-3.5" aria-hidden="true" />
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full ring-1 ring-border"
                style={{
                  backgroundColor: activeTextColor || "var(--foreground)",
                }}
              />
            </button>
          </Tooltip>

          {openMenu === "color" && (
            <div
              role="menu"
              aria-label="Text color palette"
              className="absolute left-0 top-full z-30 mt-1.5 flex items-center gap-1 rounded-lg bg-surface p-1.5 shadow-[0_6px_20px_var(--shadow-color-strong)] ring-1 ring-border"
            >
              {RICH_TEXT_COLORS.map((option) => {
                const isSelected =
                  (option.value === null && !activeTextColor) ||
                  option.value === activeTextColor;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitem"
                    title={option.label}
                    aria-label={option.label}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      if (!editor) return;
                      if (option.value === null) {
                        editor.chain().focus().unsetColor().run();
                      } else {
                        editor.chain().focus().setColor(option.value).run();
                      }
                      setOpenMenu(null);
                    }}
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-md whitespace-nowrap transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                      isSelected && "ring-2 ring-accent-indigo"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="h-3.5 w-3.5 rounded-full ring-1 ring-border"
                      style={{ backgroundColor: option.swatchColor }}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <ToolbarButton
          label="Clear formatting"
          disabled={disabled || !editor}
          onClick={() =>
            editor?.chain().focus().unsetAllMarks().clearNodes().run()
          }
        >
          <RemoveFormatting className="h-3.5 w-3.5" aria-hidden="true" />
        </ToolbarButton>
      </div>

      {/* Editable Region */}
      <EditorContent editor={editor} />
    </div>
  );
}
