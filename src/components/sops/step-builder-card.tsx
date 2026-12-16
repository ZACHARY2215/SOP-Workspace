"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { SopCoachmark } from "@/components/sops/sop-coachmark";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  isAllowedImageType,
  MAX_IMAGE_BYTES,
} from "@/lib/validations/sop";

export interface EditableStep {
  id: string;
  title: string;
  description: string;
  imagePath: string | null;
  previewUrl: string | null;
  pendingFile: File | null;
}

interface StepBuilderCardProps {
  step: EditableStep;
  index: number;
  total: number;
  titleError?: string;
  disabled?: boolean;
  showImageCoachmark?: boolean;
  onCoachmarkNext?: () => void;
  onCoachmarkSkip?: () => void;
  titleInputRef: (el: HTMLInputElement | null) => void;
  onChangeTitle: (value: string) => void;
  onChangeDescription: (value: string) => void;
  onSelectImage: (file: File) => void;
  onRemoveImage: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemoveStep: () => void;
}

export function StepBuilderCard({
  step,
  index,
  total,
  titleError,
  disabled = false,
  showImageCoachmark = false,
  onCoachmarkNext,
  onCoachmarkSkip,
  titleInputRef,
  onChangeTitle,
  onChangeDescription,
  onSelectImage,
  onRemoveImage,
  onMoveUp,
  onMoveDown,
  onRemoveStep,
}: StepBuilderCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const validateAndSelectFile = (file: File) => {
    if (!isAllowedImageType(file.type)) {
      toast.error("Use a PNG, JPEG, WebP, or GIF image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Image must be 10 MB or smaller.");
      return;
    }
    onSelectImage(file);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      validateAndSelectFile(file);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const items = event.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          validateAndSelectFile(file);
          toast.success(`Image pasted into Step ${index + 1}`);
        }
        break;
      }
    }
  };

  const titleInputId = `step-title-${step.id}`;
  const titleErrorId = `step-title-error-${step.id}`;
  const descInputId = `step-desc-${step.id}`;

  return (
    <section
      onPaste={handlePaste}
      aria-label={`Step ${index + 1}`}
      className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4"
    >
      {/* 1. Step Title Input + Top-Right Controls */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface-elevated text-xs font-semibold tabular-nums text-muted-foreground"
          >
            {index + 1}
          </span>

          <label htmlFor={titleInputId} className="sr-only">
            Step {index + 1} title
          </label>
          <Input
            ref={titleInputRef}
            id={titleInputId}
            type="text"
            value={step.title}
            disabled={disabled}
            onChange={(event) => onChangeTitle(event.target.value)}
            placeholder={`Step ${index + 1}: Enter step title...`}
            aria-invalid={titleError ? "true" : "false"}
            aria-describedby={titleError ? titleErrorId : undefined}
            className="flex-1 text-sm sm:text-[15px] font-medium"
          />

          <div className="flex shrink-0 items-center gap-1">
            <Tooltip content="Move step up">
              <button
                type="button"
                onClick={onMoveUp}
                disabled={disabled || index === 0}
                aria-label={`Move step ${index + 1} up`}
                className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground disabled:pointer-events-none disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
            <Tooltip content="Move step down">
              <button
                type="button"
                onClick={onMoveDown}
                disabled={disabled || index === total - 1}
                aria-label={`Move step ${index + 1} down`}
                className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground disabled:pointer-events-none disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
            <Tooltip content="Delete step">
              <button
                type="button"
                onClick={onRemoveStep}
                disabled={disabled}
                aria-label={`Delete step ${index + 1}`}
                className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-[var(--destructive-bg)] hover:text-[var(--destructive-text)] disabled:pointer-events-none disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
          </div>
        </div>

        {titleError && (
          <p
            id={titleErrorId}
            className="flex items-center gap-1.5 pl-9.5 text-xs text-[var(--destructive-text)]"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{titleError}</span>
          </p>
        )}
      </div>

      {/* 2. Image Upload Dropzone (Click, Drag-and-Drop, or Ctrl+V / Cmd+V Paste) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        disabled={disabled}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            validateAndSelectFile(file);
          }
          event.target.value = "";
        }}
      />

      <div className="relative">
        {step.previewUrl ? (
          <div className="group relative overflow-hidden rounded-xl border border-border bg-background">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={step.previewUrl}
              alt={step.title.trim() || `Step ${index + 1} visual`}
              className="mx-auto max-h-[380px] w-full object-contain"
            />

            <div className="absolute inset-0 flex items-center justify-center gap-2.5 bg-black/55 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <button
                type="button"
                disabled={disabled}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border-strong bg-surface-elevated px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Replace image</span>
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={onRemoveImage}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--destructive-border)] bg-[var(--destructive-bg)] px-3.5 py-2 text-xs font-medium text-[var(--destructive-text)] transition-colors hover:bg-[var(--destructive-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        ) : (
          <div
            role="button"
            tabIndex={disabled ? -1 : 0}
            aria-label={`Upload image for step ${index + 1}`}
            onClick={() => {
              if (!disabled) fileInputRef.current?.click();
            }}
            onKeyDown={(event) => {
              if (disabled) return;
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              if (!disabled) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "flex min-h-[190px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
              isDragging
                ? "border-accent-indigo bg-[var(--indigo-badge-bg)]"
                : "border-border bg-surface-elevated/70 hover:border-border-strong hover:bg-surface-elevated"
            )}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border-strong bg-surface text-foreground">
              <Plus className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                Add step visual
              </p>
              <p className="text-xs text-muted-foreground">
                Click to upload, drag &amp; drop, or paste with{" "}
                <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                  Ctrl+V
                </kbd>{" "}
                /{" "}
                <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                  Cmd+V
                </kbd>
              </p>
            </div>
          </div>
        )}

        {showImageCoachmark && onCoachmarkNext && onCoachmarkSkip && (
          <SopCoachmark
            title="2. Add screenshots fast"
            description="Click the + zone, drop an image, or press Ctrl+V / Cmd+V anywhere in this card to paste a screenshot directly."
            stepIndex={2}
            totalSteps={4}
            arrowSide="top"
            onNext={onCoachmarkNext}
            onSkip={onCoachmarkSkip}
            className="mt-3 sm:absolute sm:left-4 sm:top-full sm:mt-2.5"
          />
        )}
      </div>

      {/* 3. Auto-Expanding Description Textarea */}
      <div>
        <label htmlFor={descInputId} className="sr-only">
          Step {index + 1} instructions
        </label>
        <textarea
          id={descInputId}
          rows={3}
          value={step.description}
          disabled={disabled}
          onChange={(event) => onChangeDescription(event.target.value)}
          placeholder="Describe how to complete this step in detail..."
          className="auto-grow-textarea rounded-xl border border-border bg-surface-elevated px-4 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground transition-colors focus-visible:outline-none focus-visible:border-accent-indigo focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>
    </section>
  );
}
