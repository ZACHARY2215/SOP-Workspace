"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  ImagePlus,
  Loader2,
  Mic,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { RichTextEditor } from "@/components/sops/rich-text-editor";
import { SopCoachmark } from "@/components/sops/sop-coachmark";
import {
  type ContextMenuEntry,
  useContextMenu,
} from "@/components/ui/context-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StorageImage } from "@/components/ui/storage-image";
import { Tooltip } from "@/components/ui/tooltip";
import { usePlatformShortcut } from "@/lib/hooks/use-platform-shortcut";
import {
  VISUAL_BLUEPRINTS,
  type VisualBlueprintId,
} from "@/lib/sops/platform-blueprints";
import type { StepCalloutBox } from "@/lib/types/database";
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
  imageHint: string | null;
  narrationScript: string | null;
  calloutBox: StepCalloutBox | null;
  suggestedCalloutLabel?: string | null;
}

interface StepBuilderCardProps {
  step: EditableStep;
  index: number;
  total: number;
  titleError?: string;
  disabled?: boolean;
  geminiConfigured?: boolean;
  isAutoSpotlighting?: boolean;
  isGeneratingVisual?: boolean;
  isStageFocused?: boolean;
  showImageCoachmark?: boolean;
  onFocusCard?: () => void;
  onCoachmarkNext?: () => void;
  onCoachmarkSkip?: () => void;
  titleInputRef: (el: HTMLInputElement | null) => void;
  onChangeTitle: (value: string) => void;
  onChangeDescription: (value: string) => void;
  onChangeNarration: (value: string) => void;
  onChangeCalloutBox: (box: StepCalloutBox | null) => void;
  onAutoSpotlight?: () => void;
  onGenerateVisual?: (
    visualPrompt: string,
    blueprint: VisualBlueprintId
  ) => Promise<void> | void;
  onSelectImage: (file: File) => Promise<void> | void;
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
  geminiConfigured = false,
  isAutoSpotlighting = false,
  isGeneratingVisual = false,
  isStageFocused = false,
  showImageCoachmark = false,
  onFocusCard,
  onCoachmarkNext,
  onCoachmarkSkip,
  titleInputRef,
  onChangeTitle,
  onChangeDescription,
  onChangeNarration,
  onChangeCalloutBox,
  onAutoSpotlight,
  onGenerateVisual,
  onSelectImage,
  onRemoveImage,
  onMoveUp,
  onMoveDown,
  onRemoveStep,
}: StepBuilderCardProps) {
  const { openContextMenu } = useContextMenu();
  const { formatShortcut } = usePlatformShortcut();
  const pasteShortcut = formatShortcut("V");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageStageRef = useRef<HTMLDivElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isNormalizingImage, setIsNormalizingImage] = useState(false);
  const [isDrawingHighlight, setIsDrawingHighlight] = useState(false);
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number } | null>(
    null
  );
  const [draftBox, setDraftBox] = useState<StepCalloutBox | null>(null);
  const [narrationOpen, setNarrationOpen] = useState(
    Boolean(step.narrationScript?.trim())
  );
  const [aiVisualOpen, setAiVisualOpen] = useState(false);
  const [selectedBlueprint, setSelectedBlueprint] =
    useState<VisualBlueprintId>("auto");
  const [aiVisualPrompt, setAiVisualPrompt] = useState(
    () => step.imageHint?.trim() || step.title.trim() || ""
  );

  const handleOpenAiVisual = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!aiVisualPrompt.trim()) {
      setAiVisualPrompt(step.imageHint?.trim() || step.title.trim() || "");
    }
    setAiVisualOpen((prev) => !prev);
  };

  const handleTriggerGenerateVisual = async (event?: React.SyntheticEvent) => {
    event?.stopPropagation();
    if (!onGenerateVisual) return;
    const promptToUse =
      aiVisualPrompt.trim() || step.imageHint?.trim() || step.title.trim();
    if (promptToUse.length < 4) {
      toast.error(
        "Write at least 4 words describing what the screen should show (for example: YouTube Studio Visibility tab)."
      );
      return;
    }
    await onGenerateVisual(promptToUse, selectedBlueprint);
    setAiVisualOpen(false);
  };

  const validateAndSelectFile = async (file: File) => {
    if (!isAllowedImageType(file.type)) {
      toast.error(
        "Unsupported file format. Use a PNG, JPEG, WebP, or GIF image."
      );
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Image exceeds limit. File must be 10 MB or smaller.");
      return;
    }
    setIsNormalizingImage(true);
    try {
      await onSelectImage(file);
    } finally {
      setIsNormalizingImage(false);
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (disabled || isNormalizingImage) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void validateAndSelectFile(file);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (disabled || isNormalizingImage) return;
    const items = event.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          void validateAndSelectFile(file);
        }
        break;
      }
    }
  };

  const getNormalizedPoint = (clientX: number, clientY: number) => {
    const rect = imageStageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      return { x: 0, y: 0 };
    }
    return {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
    };
  };

  const handleStagePointerDown = (
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!isDrawingHighlight || disabled) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const pt = getNormalizedPoint(event.clientX, event.clientY);
    setDragOrigin(pt);
    setDraftBox({
      x: pt.x,
      y: pt.y,
      w: 0.02,
      h: 0.02,
      label:
        step.calloutBox?.label ??
        step.suggestedCalloutLabel ??
        undefined,
    });
  };

  const handleStagePointerMove = (
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!isDrawingHighlight || !dragOrigin) return;
    const pt = getNormalizedPoint(event.clientX, event.clientY);
    setDraftBox({
      x: Math.min(dragOrigin.x, pt.x),
      y: Math.min(dragOrigin.y, pt.y),
      w: Math.max(0.03, Math.abs(pt.x - dragOrigin.x)),
      h: Math.max(0.03, Math.abs(pt.y - dragOrigin.y)),
      label:
        step.calloutBox?.label ??
        step.suggestedCalloutLabel ??
        undefined,
    });
  };

  const handleStagePointerUp = () => {
    if (!isDrawingHighlight || !dragOrigin || !draftBox) return;
    setDragOrigin(null);
    setIsDrawingHighlight(false);

    if (draftBox.w < 0.04 || draftBox.h < 0.04) {
      setDraftBox(null);
      toast.info("Drag across an area to place a highlight box.");
      return;
    }

    onChangeCalloutBox(draftBox);
    setDraftBox(null);
    toast.success("Spotlight highlight added");
  };

  const activeBox = draftBox ?? step.calloutBox;
  const titleInputId = `step-title-${step.id}`;
  const titleErrorId = `step-title-error-${step.id}`;
  const descInputId = `step-desc-${step.id}`;

  return (
    <section
      data-stage-item="true"
      data-stage-focused={isStageFocused ? "true" : "false"}
      onFocusCapture={onFocusCard}
      onPointerDown={onFocusCard}
      onPaste={handlePaste}
      onContextMenu={(event) => {
        if (event.shiftKey) return;
        const targetEl = event.target as HTMLElement | null;
        if (
          targetEl?.closest(
            'input, textarea, [contenteditable="true"], .ProseMirror'
          )
        ) {
          return;
        }
        const entries: ContextMenuEntry[] = [
          {
            type: "item",
            id: `builder-up-${step.id}`,
            label: "Move step up",
            icon: <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />,
            disabled: index === 0 || disabled,
            onSelect: onMoveUp,
          },
          {
            type: "item",
            id: `builder-down-${step.id}`,
            label: "Move step down",
            icon: <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />,
            disabled: index === total - 1 || disabled,
            onSelect: onMoveDown,
          },
        ];
        if (step.previewUrl) {
          entries.push({
            type: "item",
            id: `builder-rm-img-${step.id}`,
            label: "Remove screenshot",
            icon: <X className="h-3.5 w-3.5" aria-hidden="true" />,
            disabled,
            onSelect: onRemoveImage,
          });
        }
        entries.push(
          { type: "separator", id: `builder-sep-${step.id}` },
          {
            type: "item",
            id: `builder-del-${step.id}`,
            label: "Delete step",
            destructive: true,
            icon: <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />,
            disabled: total <= 1 || disabled,
            onSelect: onRemoveStep,
          }
        );
        openContextMenu(event, entries, `Step ${index + 1}`);
      }}
      aria-label={`Step ${index + 1}`}
      className={cn(
        "rounded-[10px] bg-surface p-4 sm:p-5 shadow-[0_1px_2px_var(--shadow-color-soft),0_4px_14px_var(--shadow-color-soft)] ring-1 ring-inset transition-[opacity,box-shadow] duration-200 space-y-4",
        isStageFocused ? "ring-accent-indigo/55" : "ring-border/70"
      )}
    >
      {/* 1. Visible Label + Step Title Input + Reorder & Separated Delete Controls */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 pl-9.5">
          <Label
            htmlFor={titleInputId}
            className="text-[11px] font-medium text-muted-foreground"
          >
            Step {index + 1} action title <span className="text-accent-indigo">*</span>
          </Label>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-surface-elevated text-xs font-semibold tabular-nums text-foreground"
          >
            {index + 1}
          </span>

          <Input
            ref={titleInputRef}
            id={titleInputId}
            type="text"
            value={step.title}
            disabled={disabled}
            onChange={(event) => onChangeTitle(event.target.value)}
            placeholder={`e.g., Open Studio Visibility settings`}
            aria-invalid={titleError ? "true" : "false"}
            aria-describedby={titleError ? titleErrorId : undefined}
            className="flex-1 text-sm sm:text-[15px] font-medium"
          />

          <div className="flex shrink-0 items-center gap-1">
            <Tooltip
              content={index === 0 ? "Already the first step" : "Move step up"}
            >
              <span className="inline-flex">
                <button
                  type="button"
                  onClick={onMoveUp}
                  disabled={disabled || index === 0}
                  aria-label={`Move step ${index + 1} up`}
                  className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground disabled:pointer-events-none disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                </button>
              </span>
            </Tooltip>
            <Tooltip
              content={
                index === total - 1 ? "Already the last step" : "Move step down"
              }
            >
              <span className="inline-flex">
                <button
                  type="button"
                  onClick={onMoveDown}
                  disabled={disabled || index === total - 1}
                  aria-label={`Move step ${index + 1} down`}
                  className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground disabled:pointer-events-none disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </button>
              </span>
            </Tooltip>
            <div className="ml-1 border-l border-border pl-1.5">
              <Tooltip content="Remove this step">
                <button
                  type="button"
                  onClick={onRemoveStep}
                  disabled={disabled}
                  aria-label={`Delete step ${index + 1}`}
                  className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-[var(--destructive-bg)] hover:text-[var(--destructive-text)] disabled:pointer-events-none disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </Tooltip>
            </div>
          </div>
        </div>

        {titleError && (
          <p
            id={titleErrorId}
            className="flex items-center gap-1.5 pl-10.5 text-xs font-medium text-[var(--destructive-text)]"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{titleError}</span>
          </p>
        )}
      </div>

      {/* 2. Image Placeholder / Auto-Fitted 16:9 Dropzone + Spotlight Callout Editor */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        disabled={disabled || isNormalizingImage}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            void validateAndSelectFile(file);
          }
          event.target.value = "";
        }}
      />

      <div className="relative space-y-2.5">
        {step.previewUrl ? (
          <div className="space-y-2.5">
            <div
              ref={imageStageRef}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              className={cn(
                "group relative overflow-hidden rounded-lg bg-[#12141B] ring-1 ring-border/70",
                isDrawingHighlight && "cursor-crosshair select-none ring-2 ring-accent-indigo"
              )}
            >
              <StorageImage
                src={step.previewUrl}
                alt={step.title.trim() || `Step ${index + 1} visual`}
                width={1600}
                height={900}
                sizes="(max-width: 768px) 100vw, 768px"
                className="mx-auto aspect-video h-auto w-full object-contain pointer-events-none select-none"
              />

              {/* Spotlight Callout Overlay */}
              {activeBox && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute rounded-md border-2 border-accent-indigo bg-accent-indigo/15 shadow-[0_0_0_9999px_rgba(8,10,18,0.34)]"
                  style={{
                    left: `${activeBox.x * 100}%`,
                    top: `${activeBox.y * 100}%`,
                    width: `${activeBox.w * 100}%`,
                    height: `${activeBox.h * 100}%`,
                  }}
                >
                  {activeBox.label && (
                    <span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-accent-indigo px-2 py-0.5 text-[11px] font-semibold text-white">
                      {activeBox.label}
                    </span>
                  )}
                </div>
              )}

              {!isDrawingHighlight && (
                <div className="fade-group eased-scrim-bottom absolute inset-0 flex items-center justify-center gap-2.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
                  <button
                    type="button"
                    disabled={disabled || isNormalizingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-surface px-3.5 py-2 text-xs font-medium text-foreground shadow-[0_4px_12px_var(--shadow-color-strong)] transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Click to replace (auto-fits 16:9)</span>
                  </button>
                  <button
                    type="button"
                    disabled={disabled || isNormalizingImage}
                    onClick={onRemoveImage}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[var(--destructive-bg)] px-3.5 py-2 text-xs font-medium text-[var(--destructive-text)] shadow-[0_4px_12px_var(--shadow-color-strong)] transition-colors hover:bg-[var(--destructive-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              )}

              {isDrawingHighlight && (
                <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
                  <span className="rounded-md bg-accent-indigo px-3 py-1 text-xs font-medium text-white shadow">
                    Click &amp; drag over the button or section to highlight
                  </span>
                </div>
              )}
            </div>

            {/* Spotlight Highlight Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-elevated/70 px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setIsDrawingHighlight((prev) => !prev)}
                  className={cn(
                    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                    isDrawingHighlight
                      ? "bg-accent-indigo text-white"
                      : "bg-surface text-foreground hover:bg-surface-hover"
                  )}
                >
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isDrawingHighlight
                      ? "Cancel draw"
                      : step.calloutBox
                        ? "Redraw highlight"
                        : "Highlight area"}
                  </span>
                </button>

                {geminiConfigured &&
                  onAutoSpotlight &&
                  step.pendingFile?.type !== "image/gif" && (
                    <button
                      type="button"
                      disabled={disabled || isAutoSpotlighting}
                      onClick={onAutoSpotlight}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[var(--indigo-badge-bg)] px-2.5 py-1 text-xs font-medium text-[var(--indigo-badge-text)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:opacity-60"
                    >
                      {isAutoSpotlighting ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isAutoSpotlighting
                          ? "Detecting target..."
                          : "Auto-Spotlight"}
                      </span>
                    </button>
                  )}

                {geminiConfigured && onGenerateVisual && (
                  <button
                    type="button"
                    disabled={disabled || isGeneratingVisual}
                    onClick={handleOpenAiVisual}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-surface px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:opacity-60"
                  >
                    {isGeneratingVisual ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Wand2 className="h-3.5 w-3.5 text-accent-indigo" aria-hidden="true" />
                    )}
                    <span>
                      {isGeneratingVisual ? "Generating..." : "Regenerate AI Visual"}
                    </span>
                  </button>
                )}

                {step.calloutBox && (
                  <>
                    <Input
                      type="text"
                      value={step.calloutBox.label ?? ""}
                      disabled={disabled}
                      maxLength={80}
                      onChange={(e) =>
                        onChangeCalloutBox({
                          ...step.calloutBox!,
                          label: e.target.value,
                        })
                      }
                      placeholder="Callout label (e.g., Click Refund)"
                      className="h-7 w-48 bg-surface text-xs"
                    />
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onChangeCalloutBox(null)}
                      aria-label="Clear highlight box"
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-muted-foreground hover:bg-surface-hover hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      <span>Clear</span>
                    </button>
                  </>
                )}
              </div>

              <span className="text-[11px] text-muted-foreground">
                Auto-fitted to 16:9 WebP
              </span>
            </div>
          </div>
        ) : (
          <div
            role="button"
            tabIndex={disabled || isNormalizingImage ? -1 : 0}
            aria-label={`Upload image for step ${index + 1}`}
            onClick={() => {
              if (!disabled && !isNormalizingImage) {
                fileInputRef.current?.click();
              }
            }}
            onKeyDown={(event) => {
              if (disabled || isNormalizingImage) return;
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
              "flex min-h-[190px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              disabled || isNormalizingImage
                ? "cursor-not-allowed opacity-60"
                : "cursor-pointer",
              isDragging
                ? "border-accent-indigo bg-[var(--indigo-badge-bg)]"
                : step.imageHint
                  ? "border-accent-indigo/50 bg-[var(--indigo-badge-bg)]/30 hover:bg-[var(--indigo-badge-bg)]/50"
                  : "border-border-strong bg-surface-elevated/60 hover:bg-surface-elevated"
            )}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-foreground shadow-[0_1px_2px_var(--shadow-color-soft)]">
              {isNormalizingImage ? (
                <Loader2
                  className="h-5 w-5 animate-spin text-accent-indigo"
                  aria-hidden="true"
                />
              ) : step.imageHint ? (
                <ImagePlus
                  className="h-5 w-5 text-accent-indigo"
                  aria-hidden="true"
                />
              ) : (
                <Plus className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
              )}
            </div>

            {step.imageHint ? (
              <div className="max-w-lg space-y-2">
                <span className="inline-flex items-center rounded bg-[var(--indigo-badge-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--indigo-badge-text)]">
                  Recommended Screenshot Placeholder
                </span>
                <p className="text-sm font-medium text-foreground">
                  {step.imageHint}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground shadow-[0_1px_2px_var(--shadow-color-soft)]">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Click to replace placeholder</span>
                  </span>

                  {geminiConfigured && onGenerateVisual && (
                    <button
                      type="button"
                      disabled={disabled || isGeneratingVisual}
                      onClick={handleOpenAiVisual}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-surface px-3 py-1.5 text-xs font-medium text-foreground ring-1 ring-border shadow-[0_1px_2px_var(--shadow-color-soft)] transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:opacity-60"
                    >
                      {isGeneratingVisual ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin text-accent-indigo"
                          aria-hidden="true"
                        />
                      ) : (
                        <Wand2
                          className="h-3.5 w-3.5 text-accent-indigo"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {isGeneratingVisual
                          ? "Creating mockup..."
                          : "Generate Visual with AI"}
                      </span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Any size screenshot auto-fits cleanly to 16:9 · Drop or press{" "}
                  <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground">
                    {pasteShortcut}
                  </kbd>
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">
                  {isNormalizingImage
                    ? "Auto-fitting to 16:9..."
                    : isGeneratingVisual
                      ? "Creating 16:9 AI UI mockup..."
                      : "Add step visual"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Click to upload, drag &amp; drop, or paste with{" "}
                  <kbd className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground">
                    {pasteShortcut}
                  </kbd>{" "}
                  (auto-fits to 16:9)
                </p>
                {geminiConfigured && onGenerateVisual && (
                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={disabled || isGeneratingVisual}
                      onClick={handleOpenAiVisual}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-surface px-3 py-1.5 text-xs font-medium text-foreground ring-1 ring-border shadow-[0_1px_2px_var(--shadow-color-soft)] transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:opacity-60"
                    >
                      {isGeneratingVisual ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin text-accent-indigo"
                          aria-hidden="true"
                        />
                      ) : (
                        <Wand2
                          className="h-3.5 w-3.5 text-accent-indigo"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {isGeneratingVisual
                          ? "Generating AI visual..."
                          : "Generate Visual with AI"}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {aiVisualOpen && geminiConfigured && onGenerateVisual && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-2.5 space-y-3 rounded-lg bg-surface-elevated p-3.5 ring-1 ring-border"
          >
            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-foreground">
                Layout Blueprint (locks accurate button &amp; nav positions)
              </span>
              <div
                role="radiogroup"
                aria-label="Platform layout blueprint"
                className="flex flex-wrap items-center gap-1.5"
              >
                {VISUAL_BLUEPRINTS.map((bp) => {
                  const selected = selectedBlueprint === bp.id;
                  return (
                    <button
                      key={bp.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      title={bp.description}
                      onClick={() => setSelectedBlueprint(bp.id)}
                      className={cn(
                        "inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                        selected
                          ? "bg-surface-hover text-foreground ring-1 ring-inset ring-border-strong font-medium"
                          : "bg-surface text-muted-foreground ring-1 ring-inset ring-border hover:bg-surface-hover hover:text-foreground"
                      )}
                    >
                      {selected && (
                        <Check
                          className="h-3 w-3 shrink-0 animate-check-pop"
                          aria-hidden="true"
                        />
                      )}
                      <span>{bp.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor={`ai-visual-prompt-${step.id}`}
                className="text-[11px] font-semibold text-foreground"
              >
                What should this screen show?
              </Label>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id={`ai-visual-prompt-${step.id}`}
                  type="text"
                  value={aiVisualPrompt}
                  disabled={disabled || isGeneratingVisual}
                  maxLength={500}
                  onChange={(e) => setAiVisualPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleTriggerGenerateVisual(e);
                    }
                  }}
                  placeholder="e.g., Reddit feed showing Create Post button and Community Rules"
                  className="h-9 flex-1 min-w-[220px] bg-background text-xs"
                />
                <button
                  type="button"
                  disabled={disabled || isGeneratingVisual}
                  onClick={(e) => void handleTriggerGenerateVisual(e)}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:opacity-60"
                >
                  {isGeneratingVisual ? (
                    <>
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Building layout...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Generate</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={isGeneratingVisual}
                  onClick={() => setAiVisualOpen(false)}
                  className="inline-flex h-9 items-center whitespace-nowrap rounded-md px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {showImageCoachmark && onCoachmarkNext && onCoachmarkSkip && (
          <SopCoachmark
            title="2. Add screenshots fast"
            description={`Click the placeholder, drop an image, or press ${pasteShortcut} anywhere in this card — oversized screenshots auto-fit to 16:9 cleanly.`}
            stepIndex={2}
            totalSteps={4}
            arrowSide="top"
            onNext={onCoachmarkNext}
            onSkip={onCoachmarkSkip}
            className="mt-3 sm:absolute sm:left-4 sm:top-full sm:mt-2.5"
          />
        )}
      </div>

      {/* 3. Rich Text Formatted Description Editor */}
      <div className="space-y-1.5">
        <Label
          htmlFor={descInputId}
          className="text-[11px] font-medium text-muted-foreground"
        >
          Step instructions
        </Label>
        <RichTextEditor
          id={descInputId}
          ariaLabel={`Step ${index + 1} instructions`}
          value={step.description}
          disabled={disabled}
          onChange={onChangeDescription}
          placeholder="Explain clearly what to do in this step (highlight text for formatting)..."
        />
      </div>

      {/* 4. Optional Voice-Over Script (Used by Auto-Narrated Walkthrough Video Player) */}
      <div className="pt-0.5">
        <button
          type="button"
          onClick={() => setNarrationOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded cursor-pointer"
        >
          <Mic className="h-3.5 w-3.5 text-accent-indigo" aria-hidden="true" />
          <span>
            {narrationOpen
              ? "Hide voice-over script"
              : step.narrationScript?.trim()
                ? "Edit voice-over script"
                : "+ Add custom voice-over script (optional)"}
          </span>
        </button>

        {narrationOpen && (
          <div className="mt-2 space-y-1.5">
            <Label
              htmlFor={`step-narration-${step.id}`}
              className="text-[11px] font-medium text-muted-foreground"
            >
              Voice-over narration (spoken during Walkthrough Video)
            </Label>
            <textarea
              id={`step-narration-${step.id}`}
              rows={2}
              value={step.narrationScript ?? ""}
              disabled={disabled}
              onChange={(e) => onChangeNarration(e.target.value)}
              placeholder="Spoken narration when playing the automatic SOP walkthrough video..."
              className="w-full rounded-lg bg-surface-elevated px-3 py-2 text-xs text-foreground ring-1 ring-inset ring-border placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        )}
      </div>
    </section>
  );
}
