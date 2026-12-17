"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  FolderPlus,
  HelpCircle,
  Plus,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  autoSpotlightStepAction,
  generateAiStepVisualAction,
  saveSopAction,
} from "@/app/(workspace)/sops/actions";
import { AiSopWizard } from "@/components/sops/ai-sop-wizard";
import { CreateCategoryDialog } from "@/components/sops/create-category-dialog";
import {
  QuizBuilderSection,
  type EditableQuizQuestion,
} from "@/components/sops/quiz-builder-section";
import { SopCoachmark } from "@/components/sops/sop-coachmark";
import {
  StepBuilderCard,
  type EditableStep,
} from "@/components/sops/step-builder-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MagneticButton,
  ProgressActionButton,
  SquashSwitch,
} from "@/components/ui/interaction-kit";
import { Label } from "@/components/ui/label";
import { Tooltip } from "@/components/ui/tooltip";
import { usePlatformShortcut } from "@/lib/hooks/use-platform-shortcut";
import { useErrorShake } from "@/lib/hooks/use-shake";
import type { GeneratedSopProposal } from "@/lib/sops/ai-generator";
import type { VisualBlueprintId } from "@/lib/sops/platform-blueprints";
import {
  normalizeSopScreenshot,
  svgMarkupToWebpFile,
} from "@/lib/sops/image-normalizer";
import type { LoadedSop } from "@/lib/sops/queries";
import {
  SOP_STARTER_TEMPLATES,
  type SopStarterTemplate,
} from "@/lib/sops/templates";
import { createClient } from "@/lib/supabase/client";
import type { Category, SopStatus, StepCalloutBox } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import {
  getExtensionForMimeType,
  saveSopSchema,
} from "@/lib/validations/sop";

const BUILDER_TOUR_KEY = "sop_builder_tour_done";

interface SopBuilderProps {
  categories: { id: string; name: string }[];
  initialSop?: LoadedSop;
  canPublish?: boolean;
  geminiConfigured?: boolean;
}

interface ValidationErrors {
  title?: string;
  categoryId?: string;
  stepErrors: Record<string, string>;
}

function createEmptyStep(): EditableStep {
  return {
    id: crypto.randomUUID(),
    title: "",
    description: "",
    imagePath: null,
    previewUrl: null,
    pendingFile: null,
    imageHint: null,
    narrationScript: null,
    calloutBox: null,
  };
}

export function SopBuilder({
  categories,
  initialSop,
  canPublish = true,
  geminiConfigured = false,
}: SopBuilderProps) {
  const router = useRouter();
  const isEdit = Boolean(initialSop);

  const [availableCategories, setAvailableCategories] = useState(categories);
  const [title, setTitle] = useState(initialSop?.title ?? "");
  const [categoryId, setCategoryId] = useState(initialSop?.category_id ?? "");
  const [changeNote, setChangeNote] = useState("");
  const [steps, setSteps] = useState<EditableStep[]>(() =>
    initialSop?.steps.length
      ? initialSop.steps.map((step) => ({
          id: step.id,
          title: step.title,
          description: step.description,
          imagePath: step.image_path,
          previewUrl: step.signed_image_url,
          pendingFile: null,
          imageHint: step.image_hint,
          narrationScript: step.narration_script,
          calloutBox: step.callout_box,
        }))
      : [createEmptyStep()]
  );
  const [quizQuestions, setQuizQuestions] = useState<EditableQuizQuestion[]>(
    () =>
      (initialSop?.quizQuestions ?? []).map((q) => ({
        id: q.id,
        question: q.question,
        options: q.options,
        correctIndex: q.correct_index,
        explanation: q.explanation ?? "",
      }))
  );
  const [showAiWizard, setShowAiWizard] = useState(!isEdit);

  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({
    stepErrors: {},
  });
  const [savingStatus, setSavingStatus] = useState<SopStatus | null>(null);
  const [saveStage, setSaveStage] = useState<string>("");
  const [autoSpotlightingStepId, setAutoSpotlightingStepId] = useState<
    string | null
  >(null);
  const [generatingVisualStepId, setGeneratingVisualStepId] = useState<
    string | null
  >(null);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [templateBannerDismissed, setTemplateBannerDismissed] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [publishOnSave, setPublishOnSave] = useState<boolean>(
    canPublish ? (initialSop ? initialSop.status === "published" : true) : false
  );
  const [saveSucceeded, setSaveSucceeded] = useState(false);
  const [focusedStepId, setFocusedStepId] = useState<string | null>(
    () => initialSop?.steps[0]?.id ?? null
  );
  const [tourStep, setTourStep] = useState<number | null>(null);
  const { formatShortcut } = usePlatformShortcut();
  const { isShaking: isHeaderShaking, triggerShake: triggerHeaderShake } =
    useErrorShake();
  const saveShortcutLabel = formatShortcut("S");

  const titleInputRef = useRef<HTMLInputElement>(null);
  const categorySelectRef = useRef<HTMLSelectElement>(null);
  const stepTitleRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const lastAddedStepIdRef = useRef<string | null>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());
  const stepsRef = useRef<EditableStep[]>(steps);
  stepsRef.current = steps;

  const initialImagePaths = useMemo(
    () =>
      (initialSop?.steps ?? [])
        .map((step) => step.image_path)
        .filter((path): path is string => Boolean(path)),
    [initialSop]
  );

  useEffect(() => {
    setAvailableCategories(categories);
  }, [categories]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  // Auto-open guided 4-step tour once on /sops/new for first-time authors
  useEffect(() => {
    if (isEdit) return;
    try {
      const done = localStorage.getItem(BUILDER_TOUR_KEY);
      if (!done) {
        setTourStep(1);
      }
    } catch {
      // Ignore unavailable storage
    }
  }, [isEdit]);

  // Warn before unloading tab when edits haven't been saved
  useEffect(() => {
    if (!isDirty || savingStatus !== null) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty, savingStatus]);

  useEffect(() => {
    if (lastAddedStepIdRef.current) {
      const target = stepTitleRefs.current[lastAddedStepIdRef.current];
      if (target) {
        target.focus();
      }
      lastAddedStepIdRef.current = null;
    }
  }, [steps.length]);

  const finishTour = useCallback(() => {
    setTourStep(null);
    try {
      localStorage.setItem(BUILDER_TOUR_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  const advanceTour = useCallback(() => {
    setTourStep((prev) => {
      if (prev === null || prev >= 4) {
        try {
          localStorage.setItem(BUILDER_TOUR_KEY, "1");
        } catch {
          // Ignore storage errors
        }
        return null;
      }
      return prev + 1;
    });
  }, []);

  const revokeIfBlobUrl = (url: string | null) => {
    if (url && url.startsWith("blob:")) {
      URL.revokeObjectURL(url);
      objectUrlsRef.current.delete(url);
    }
  };

  const handleAddStep = () => {
    const nextStep = createEmptyStep();
    lastAddedStepIdRef.current = nextStep.id;
    setSteps((prev) => [...prev, nextStep]);
    setIsDirty(true);
  };

  const handleUpdateStepTitle = (stepId: string, value: string) => {
    setIsDirty(true);
    setSteps((prev) =>
      prev.map((step) =>
        step.id === stepId ? { ...step, title: value } : step
      )
    );
    if (validationErrors.stepErrors[stepId]) {
      setValidationErrors((prev) => {
        const nextStepErrors = { ...prev.stepErrors };
        delete nextStepErrors[stepId];
        return { ...prev, stepErrors: nextStepErrors };
      });
    }
  };

  const handleUpdateStepDescription = (stepId: string, value: string) => {
    setIsDirty(true);
    setSteps((prev) =>
      prev.map((step) =>
        step.id === stepId ? { ...step, description: value } : step
      )
    );
  };

  const handleUpdateStepNarration = (stepId: string, value: string) => {
    setIsDirty(true);
    setSteps((prev) =>
      prev.map((step) =>
        step.id === stepId ? { ...step, narrationScript: value } : step
      )
    );
  };

  const handleUpdateCalloutBox = (
    stepId: string,
    box: StepCalloutBox | null
  ) => {
    setIsDirty(true);
    setSteps((prev) =>
      prev.map((step) =>
        step.id === stepId ? { ...step, calloutBox: box } : step
      )
    );
  };

  const fileOrUrlToBase64 = async (
    file: File | null,
    url: string | null
  ): Promise<{
    base64: string;
    mimeType: "image/webp" | "image/png" | "image/jpeg";
  } | null> => {
    let blob: Blob | null = file;
    if (!blob && url) {
      const res = await fetch(url);
      if (!res.ok) return null;
      blob = await res.blob();
    }
    if (!blob) return null;
    if (
      blob.type !== "image/webp" &&
      blob.type !== "image/png" &&
      blob.type !== "image/jpeg"
    ) {
      return null;
    }
    const mimeType = blob.type;
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result ?? "");
        const comma = result.indexOf(",");
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    return { base64, mimeType };
  };

  const handleAutoSpotlight = async (
    stepId: string,
    overrideFile?: File,
    quiet = false
  ) => {
    const targetStep = stepsRef.current.find((s) => s.id === stepId);
    if (!targetStep) return;

    setAutoSpotlightingStepId(stepId);
    try {
      const encoded = await fileOrUrlToBase64(
        overrideFile ?? targetStep.pendingFile,
        targetStep.previewUrl
      );
      if (!encoded) {
        if (!quiet) {
          toast.error("Auto-Spotlight supports PNG, JPEG, and WebP visuals.");
        }
        return;
      }

      const result = await autoSpotlightStepAction({
        stepTitle: targetStep.title.trim() || "Step screenshot",
        stepDescription: targetStep.description,
        calloutHint:
          targetStep.suggestedCalloutLabel?.trim() ||
          targetStep.imageHint?.trim() ||
          null,
        imageBase64: encoded.base64,
        mimeType: encoded.mimeType,
      });

      if (result.error) {
        if (!quiet) toast.error(result.error);
        return;
      }

      if (!result.calloutBox) {
        if (!quiet) {
          toast.info("No clear single target found — drag a highlight box manually.");
        }
        return;
      }

      handleUpdateCalloutBox(stepId, result.calloutBox);
      toast.success(
        quiet
          ? "AI automatically placed spotlight highlight"
          : "Spotlight placed on target area"
      );
    } finally {
      setAutoSpotlightingStepId((prev) => (prev === stepId ? null : prev));
    }
  };

  const handleSelectImage = async (stepId: string, file: File) => {
    const currentStep = stepsRef.current.find((s) => s.id === stepId);
    const shouldAutoSpotlight =
      geminiConfigured &&
      Boolean(currentStep) &&
      !currentStep?.calloutBox &&
      Boolean(
        currentStep?.suggestedCalloutLabel?.trim() ||
          currentStep?.imageHint?.trim()
      );

    const normalized = await normalizeSopScreenshot(file);
    objectUrlsRef.current.add(normalized.previewUrl);
    setIsDirty(true);

    setSteps((prev) =>
      prev.map((step) => {
        if (step.id !== stepId) return step;
        revokeIfBlobUrl(step.previewUrl);
        return {
          ...step,
          previewUrl: normalized.previewUrl,
          pendingFile: normalized.file,
        };
      })
    );

    if (normalized.wasNormalized) {
      toast.success("Screenshot auto-fitted to 16:9 WebP");
    }

    if (shouldAutoSpotlight && normalized.file.type !== "image/gif") {
      void handleAutoSpotlight(stepId, normalized.file, true);
    }
  };

  const handleGenerateVisual = async (
    stepId: string,
    visualPrompt: string,
    blueprint: VisualBlueprintId = "auto"
  ) => {
    const targetStep = stepsRef.current.find((s) => s.id === stepId);
    if (!targetStep) return;

    setGeneratingVisualStepId(stepId);
    try {
      const response = await generateAiStepVisualAction({
        stepTitle: targetStep.title.trim() || "SOP step visual",
        stepDescription: targetStep.description,
        visualPrompt: visualPrompt.trim(),
        calloutHint:
          targetStep.suggestedCalloutLabel?.trim() ||
          targetStep.imageHint?.trim() ||
          null,
        blueprint,
      });

      if (response.error || !response.svg) {
        toast.error(
          response.error ?? "Could not generate an AI UI visual for this step."
        );
        return;
      }

      const webpResult = await svgMarkupToWebpFile(
        response.svg,
        targetStep.title || "ai-ui-visual"
      );
      objectUrlsRef.current.add(webpResult.previewUrl);
      setIsDirty(true);

      setSteps((prev) =>
        prev.map((step) => {
          if (step.id !== stepId) return step;
          revokeIfBlobUrl(step.previewUrl);
          return {
            ...step,
            previewUrl: webpResult.previewUrl,
            pendingFile: webpResult.file,
            calloutBox: response.calloutBox ?? step.calloutBox,
          };
        })
      );

      toast.success(
        response.calloutBox
          ? "Generated 16:9 UI mockup + spotlight box"
          : "Generated 16:9 UI mockup"
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to rasterize generated UI visual."
      );
    } finally {
      setGeneratingVisualStepId((prev) => (prev === stepId ? null : prev));
    }
  };

  const handleRemoveImage = (stepId: string) => {
    setIsDirty(true);
    setSteps((prev) =>
      prev.map((step) => {
        if (step.id !== stepId) return step;
        revokeIfBlobUrl(step.previewUrl);
        return {
          ...step,
          imagePath: null,
          previewUrl: null,
          pendingFile: null,
        };
      })
    );
  };

  const handleMoveStep = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= steps.length) return;
    setIsDirty(true);

    setSteps((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  };

  const handleRemoveStep = (stepId: string) => {
    if (steps.length <= 1) {
      toast.error("An SOP must include at least one step.");
      return;
    }

    const removedIndex = steps.findIndex((step) => step.id === stepId);
    const removedStep = removedIndex >= 0 ? steps[removedIndex] : null;
    if (!removedStep) return;

    setIsDirty(true);
    setSteps((prev) => prev.filter((step) => step.id !== stepId));
    setValidationErrors((prev) => {
      if (!prev.stepErrors[stepId]) return prev;
      const nextStepErrors = { ...prev.stepErrors };
      delete nextStepErrors[stepId];
      return { ...prev, stepErrors: nextStepErrors };
    });

    const stepLabel = removedStep.title.trim()
      ? `"${removedStep.title.trim()}"`
      : `Step ${removedIndex + 1}`;

    toast(`Removed ${stepLabel}`, {
      action: {
        label: "Undo",
        onClick: () => {
          setIsDirty(true);
          setSteps((prev) => {
            if (prev.some((s) => s.id === removedStep.id)) return prev;
            const next = [...prev];
            next.splice(Math.min(removedIndex, next.length), 0, removedStep);
            return next;
          });
        },
      },
    });
  };

  const handleCategoryCreated = (newCategory: Category) => {
    setIsDirty(true);
    setAvailableCategories((prev) => {
      if (prev.some((c) => c.id === newCategory.id)) return prev;
      return [...prev, { id: newCategory.id, name: newCategory.name }].sort(
        (a, b) => a.name.localeCompare(b.name)
      );
    });
    setCategoryId(newCategory.id);
    setValidationErrors((prev) => ({ ...prev, categoryId: undefined }));
    router.refresh();
  };

  const handleSave = useCallback(
    async (targetStatus: SopStatus) => {
      if (savingStatus !== null) return;
      const targetSopId = initialSop?.id ?? crypto.randomUUID();

      const normalizedQuiz = quizQuestions
        .filter(
          (q) =>
            q.question.trim().length > 0 ||
            q.options.some((o) => o.trim().length > 0)
        )
        .map((q) => {
          const cleanOptions = q.options.map((o) => o.trim()).filter(Boolean);
          return {
            id: q.id,
            question: q.question.trim(),
            options: cleanOptions,
            correctIndex: Math.min(
              q.correctIndex,
              Math.max(0, cleanOptions.length - 1)
            ),
            explanation: q.explanation.trim() || null,
          };
        });

      const effectiveSaveStatus: SopStatus = canPublish
        ? targetStatus
        : "draft";

      const preValidation = saveSopSchema.safeParse({
        sopId: targetSopId,
        isEdit,
        title,
        categoryId,
        status: effectiveSaveStatus,
        changeNote,
        steps: steps.map((step) => ({
          id: step.id,
          title: step.title,
          description: step.description,
          imagePath: step.imagePath,
          imageHint: step.imageHint,
          narrationScript: step.narrationScript,
          calloutBox: step.calloutBox,
        })),
        quizQuestions: normalizedQuiz,
      });

      if (!preValidation.success) {
        const nextErrors: ValidationErrors = { stepErrors: {} };
        for (const issue of preValidation.error.issues) {
          if (issue.path[0] === "title" && !nextErrors.title) {
            nextErrors.title =
              "Add a clear title (at least 3 characters) so teammates can find this SOP.";
          } else if (issue.path[0] === "categoryId" && !nextErrors.categoryId) {
            nextErrors.categoryId =
              "Pick a category from the dropdown, or click the + Folder button to create one.";
          } else if (
            issue.path[0] === "steps" &&
            typeof issue.path[1] === "number"
          ) {
            const stepIndex = issue.path[1];
            const step = steps[stepIndex];
            if (step && !nextErrors.stepErrors[step.id]) {
              nextErrors.stepErrors[step.id] =
                `Add a short action title for Step ${stepIndex + 1} (for example, "Open Settings"), or remove this unused step.`;
            }
          }
        }

        setValidationErrors(nextErrors);
        triggerHeaderShake();
        const firstMessage =
          nextErrors.title ??
          nextErrors.categoryId ??
          Object.values(nextErrors.stepErrors)[0] ??
          "Complete the highlighted required fields before saving.";
        toast.error(firstMessage);

        if (nextErrors.title) {
          titleInputRef.current?.focus();
        } else if (nextErrors.categoryId) {
          categorySelectRef.current?.focus();
        } else {
          const firstBadStep = steps.find((s) => nextErrors.stepErrors[s.id]);
          if (firstBadStep) {
            stepTitleRefs.current[firstBadStep.id]?.focus();
          }
        }
        return;
      }

      setValidationErrors({ stepErrors: {} });
      setSavingStatus(targetStatus);

      const pendingImagesTotal = steps.filter((s) => s.pendingFile).length;
      let uploadedCount = 0;

      const supabase = createClient();
      const newlyUploadedPaths: string[] = [];

      if (pendingImagesTotal > 0) {
        setSaveStage(`Uploading ${pendingImagesTotal} image${pendingImagesTotal === 1 ? "" : "s"}...`);
      }

      try {
        // Upload all pending step images in parallel
        const resolvedSteps = await Promise.all(
          steps.map(async (step) => {
            let finalImagePath = step.imagePath;

            if (step.pendingFile) {
              const ext = getExtensionForMimeType(step.pendingFile.type);
              const objectPath = `${targetSopId}/${step.id}.${ext}`;

              const { error: uploadError } = await supabase.storage
                .from("sop-images")
                .upload(objectPath, step.pendingFile, {
                  upsert: true,
                  cacheControl: "31536000",
                  contentType: step.pendingFile.type,
                });

              if (uploadError) {
                throw new Error(
                  `Image upload failed for "${step.title.trim() || "step"}": ${uploadError.message}`
                );
              }

              uploadedCount += 1;
              setSaveStage(
                `Uploaded ${uploadedCount} of ${pendingImagesTotal}...`
              );

              if (objectPath !== step.imagePath) {
                newlyUploadedPaths.push(objectPath);
              }
              finalImagePath = objectPath;
            }

            return {
              id: step.id,
              title: step.title.trim(),
              description: step.description.trim(),
              imagePath: finalImagePath,
              imageHint: step.imageHint?.trim() || null,
              narrationScript: step.narrationScript?.trim() || null,
              calloutBox: step.calloutBox ?? null,
            };
          })
        );

        setSaveStage("Saving SOP...");

        const retainedPaths = new Set(
          resolvedSteps
            .map((step) => step.imagePath)
            .filter((path): path is string => Boolean(path))
        );

        const removedImagePaths = initialImagePaths.filter(
          (path) => !retainedPaths.has(path)
        );

        const result = await saveSopAction({
          sopId: targetSopId,
          isEdit,
          title: title.trim(),
          categoryId,
          status: effectiveSaveStatus,
          changeNote: changeNote.trim(),
          steps: resolvedSteps,
          quizQuestions: normalizedQuiz,
          removedImagePaths,
        });

        if (result.error || !result.sopId) {
          if (newlyUploadedPaths.length > 0) {
            await supabase.storage
              .from("sop-images")
              .remove(newlyUploadedPaths);
          }
          toast.error(result.error ?? "Unable to save SOP.");
          setSavingStatus(null);
          setSaveStage("");
          return;
        }

        setIsDirty(false);
        setSaveSucceeded(true);
        toast.success(
          !canPublish
            ? "Draft submitted for Manager review"
            : effectiveSaveStatus === "draft"
              ? "Draft saved"
              : isEdit
                ? "SOP updated"
                : "SOP published"
        );
        router.push(`/sops/${result.sopId}`);
        router.refresh();
      } catch (error) {
        if (newlyUploadedPaths.length > 0) {
          await supabase.storage.from("sop-images").remove(newlyUploadedPaths);
        }
        toast.error(
          error instanceof Error
            ? error.message
            : "Unable to save SOP right now."
        );
        setSavingStatus(null);
        setSaveStage("");
      }
    },
    [
      canPublish,
      categoryId,
      changeNote,
      initialImagePaths,
      initialSop?.id,
      isEdit,
      quizQuestions,
      router,
      savingStatus,
      steps,
      title,
      triggerHeaderShake,
    ]
  );

  // Cmd+S / Ctrl+S saves current SOP as draft
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void handleSave("draft");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleSave]);

  const isSaving = savingStatus !== null;
  const cancelHref = initialSop ? `/sops/${initialSop.id}` : "/";
  const showStarterTemplates =
    !isEdit &&
    !templateBannerDismissed &&
    title.trim() === "" &&
    steps.length === 1 &&
    steps[0].title.trim() === "" &&
    (steps[0].description.trim() === "" ||
      steps[0].description.trim() === "<p></p>") &&
    !steps[0].previewUrl &&
    !steps[0].imagePath;

  const handleApplyTemplate = (template: SopStarterTemplate) => {
    setIsDirty(true);
    setTitle(template.defaultTitle);
    setSteps(
      template.steps.map((s) => ({
        id: crypto.randomUUID(),
        title: s.title,
        description: s.description,
        imagePath: null,
        previewUrl: null,
        pendingFile: null,
        imageHint: null,
        narrationScript: null,
        calloutBox: null,
      }))
    );
    setValidationErrors((prev) => ({ ...prev, title: undefined, stepErrors: {} }));
    toast.success(`Loaded "${template.name}" template`);
  };

  const handleApplyAiProposal = (proposal: GeneratedSopProposal) => {
    setIsDirty(true);
    setTitle(proposal.title);
    if (proposal.suggestedCategoryId && !categoryId) {
      setCategoryId(proposal.suggestedCategoryId);
    }
    setSteps(
      proposal.steps.map((s) => ({
        id: crypto.randomUUID(),
        title: s.title,
        description: s.description,
        imagePath: null,
        previewUrl: null,
        pendingFile: null,
        imageHint: s.imageHint || null,
        narrationScript: s.narrationScript || null,
        calloutBox: null,
        suggestedCalloutLabel: s.calloutLabel || null,
      }))
    );
    if (proposal.quiz.length > 0) {
      setQuizQuestions(
        proposal.quiz.map((q) => ({
          id: crypto.randomUUID(),
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation ?? "",
        }))
      );
    }
    setValidationErrors({ stepErrors: {} });
  };

  const readiness = useMemo(() => {
    const checks = [
      { id: "title", label: "Title", done: title.trim().length >= 3 },
      { id: "category", label: "Category", done: Boolean(categoryId) },
      {
        id: "steps",
        label: "Step titles",
        done: steps.length > 0 && steps.every((s) => s.title.trim().length > 0),
      },
      {
        id: "visuals",
        label: "Visual",
        done: steps.some((s) => Boolean(s.previewUrl || s.imagePath)),
      },
    ];
    const doneCount = checks.filter((c) => c.done).length;
    return { checks, doneCount, pct: Math.round((doneCount / checks.length) * 100) };
  }, [categoryId, steps, title]);

  const primarySaveStatus: SopStatus = canPublish
    ? publishOnSave
      ? "published"
      : "draft"
    : "draft";
  const primarySaveLabel = !canPublish
    ? "Submit Draft for Review"
    : !publishOnSave
      ? "Save Draft"
      : isEdit && initialSop?.status === "published"
        ? "Save Changes"
        : "Publish SOP";

  return (
    <div className="flex min-h-full flex-col">
      {/* Sticky Top Bar (compositor-safe solid background) */}
      <div className="sticky top-14 z-20 border-b border-border bg-background px-4 py-3.5 sm:px-8 md:top-0">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div
            className={cn(
              "relative flex min-w-0 flex-1 flex-col gap-2.5 sm:flex-row sm:items-end",
              isHeaderShaking && "animate-field-shake"
            )}
          >
            <div className="min-w-0 flex-1 space-y-1">
              <Label
                htmlFor="sop-title-input"
                className="text-[11px] font-medium text-muted-foreground"
              >
                SOP Title <span className="text-accent-indigo">*</span>
              </Label>
              <Input
                ref={titleInputRef}
                id="sop-title-input"
                type="text"
                value={title}
                disabled={isSaving}
                onChange={(event) => {
                  setIsDirty(true);
                  setTitle(event.target.value);
                  if (validationErrors.title) {
                    setValidationErrors((prev) => ({
                      ...prev,
                      title: undefined,
                    }));
                  }
                }}
                placeholder="e.g., Client Onboarding Checklist"
                aria-invalid={validationErrors.title ? "true" : "false"}
                className="font-medium"
              />
            </div>

            {/* Required Category Selector + Inline Create Category Trigger */}
            <div className="shrink-0 space-y-1">
              <Label
                htmlFor="sop-category-select"
                className="text-[11px] font-medium text-muted-foreground"
              >
                Category <span className="text-accent-indigo">*</span>
              </Label>
              <div className="flex items-center gap-2">
                <select
                  ref={categorySelectRef}
                  id="sop-category-select"
                  value={categoryId}
                  disabled={isSaving}
                  onChange={(event) => {
                    setIsDirty(true);
                    setCategoryId(event.target.value);
                    if (validationErrors.categoryId) {
                      setValidationErrors((prev) => ({
                        ...prev,
                        categoryId: undefined,
                      }));
                    }
                  }}
                  aria-invalid={validationErrors.categoryId ? "true" : "false"}
                  className={cn(
                    "h-9 min-w-[180px] max-w-[230px] rounded-md bg-surface-elevated px-3 text-sm text-foreground ring-1 ring-inset transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
                    validationErrors.categoryId
                      ? "ring-red-500/80"
                      : "ring-border"
                  )}
                >
                  <option value="">Select category *</option>
                  {availableCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>

                <Tooltip content="Create new category" side="bottom">
                  {canPublish && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      disabled={isSaving}
                      onClick={() => setCategoryDialogOpen(true)}
                      aria-label="Create new category"
                      className="h-9 w-9"
                    >
                      <FolderPlus className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </Tooltip>
              </div>
            </div>

            {tourStep === 1 && (
              <SopCoachmark
                title="1. Title & category"
                description="Give your SOP a clear title and pick a required category — or click the folder button to create one inline."
                stepIndex={1}
                totalSteps={4}
                arrowSide="top"
                onNext={advanceTour}
                onSkip={finishTour}
                className="sm:absolute sm:left-0 sm:top-full sm:mt-2.5"
              />
            )}
          </div>

          {/* Right Action Cluster: Keeps the single Primary Button pinned in the exact same spot */}
          <div className="relative flex shrink-0 flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSaving}
              onClick={() => setShowAiWizard((prev) => !prev)}
              className="h-9 px-2.5 text-xs"
            >
              <Wand2
                className="h-3.5 w-3.5 text-accent-indigo"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {showAiWizard ? "Hide AI" : "AI Draft"}
              </span>
            </Button>

            <Tooltip
              content={`Show builder tips (${saveShortcutLabel} saves draft)`}
              side="bottom"
            >
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSaving}
                onClick={() => setTourStep(1)}
                className="h-9 px-2.5 text-xs"
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Guide</span>
              </Button>
            </Tooltip>

            {canPublish && (
              <div className="rounded-md bg-surface-elevated px-2.5 py-1 ring-1 ring-border/70">
                <SquashSwitch
                  checked={publishOnSave}
                  disabled={isSaving}
                  onCheckedChange={setPublishOnSave}
                  label={publishOnSave ? "Publish live" : "Draft only"}
                />
              </div>
            )}

            <Link
              href={cancelHref}
              className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md bg-surface-elevated px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cancel
            </Link>

            <MagneticButton disabled={isSaving}>
              <ProgressActionButton
                type="button"
                variant="default"
                isLoading={isSaving}
                isSuccess={saveSucceeded}
                progressLabel={saveStage || "Saving..."}
                successLabel="Saved"
                disabled={isSaving}
                disabledReason={
                  isSaving
                    ? "Waiting for image uploads and save to finish."
                    : undefined
                }
                onClick={() => handleSave(primarySaveStatus)}
              >
                {primarySaveLabel}
              </ProgressActionButton>
            </MagneticButton>

            {tourStep === 4 && (
              <SopCoachmark
                title="4. Draft or Publish"
                description={`Toggle Draft only while writing (or press ${saveShortcutLabel}), then switch Publish live when ready for your team.`}
                stepIndex={4}
                totalSteps={4}
                arrowSide="top"
                onNext={finishTour}
                onSkip={finishTour}
                className="sm:absolute sm:right-0 sm:top-full sm:mt-2.5"
              />
            )}
          </div>
        </div>

        {/* Multi-step Readiness Progress Strip */}
        <div className="mx-auto mt-2.5 flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium">
            <span className="tabular-nums text-muted-foreground">
              Readiness {readiness.doneCount}/{readiness.checks.length}
            </span>
            {readiness.checks.map((item) => (
              <span
                key={item.id}
                className={cn(
                  "inline-flex items-center gap-1 whitespace-nowrap",
                  item.done
                    ? "text-[var(--emerald-badge-text)]"
                    : "text-muted-foreground"
                )}
              >
                <CheckCircle2
                  className={cn(
                    "h-3 w-3",
                    item.done ? "opacity-100" : "opacity-40"
                  )}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </span>
            ))}
          </div>

          <div
            aria-hidden="true"
            className="h-1 w-full max-w-[180px] overflow-hidden rounded-full bg-surface-elevated"
          >
            <div
              className="h-full w-full origin-left rounded-full bg-accent-indigo transition-transform duration-200 [transition-timing-function:var(--ease-out)]"
              style={{ transform: `scaleX(${readiness.pct / 100})` }}
            />
          </div>
        </div>

        {(validationErrors.title || validationErrors.categoryId) && (
          <div className="mx-auto mt-2 flex max-w-5xl flex-wrap items-center gap-4 text-xs font-medium text-[var(--destructive-text)]">
            {validationErrors.title && (
              <span className="inline-flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {validationErrors.title}
              </span>
            )}
            {validationErrors.categoryId && (
              <span className="inline-flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {validationErrors.categoryId}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Centered Step Builder + Sticky Desktop Step Outline */}
      <div className="mx-auto flex w-full max-w-5xl items-start gap-8 px-4 py-8 pb-24 sm:px-6">
        <div className="stage-focus-stack min-w-0 flex-1 max-w-3xl space-y-6">
          {showAiWizard && (
            <AiSopWizard
              availableCategories={availableCategories}
              geminiConfigured={geminiConfigured}
              onApplyProposal={handleApplyAiProposal}
            />
          )}

          {showStarterTemplates && (
            <section
              aria-label="Starter templates"
              className="rounded-[10px] bg-surface p-4 shadow-[0_1px_2px_var(--shadow-color-soft),0_4px_14px_var(--shadow-color-soft)] ring-1 ring-border/70 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles
                    className="h-3.5 w-3.5 text-accent-indigo"
                    aria-hidden="true"
                  />
                  <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Start from a template
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setTemplateBannerDismissed(true)}
                  aria-label="Dismiss starter templates"
                  className="rounded p-1 text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {SOP_STARTER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleApplyTemplate(tpl)}
                    className="flex flex-col items-start rounded-lg bg-surface-elevated p-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer space-y-1"
                  >
                    <span className="text-xs font-semibold text-foreground">
                      {tpl.name}
                    </span>
                    <span className="text-[11px] leading-snug text-muted-foreground">
                      {tpl.summary}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {isEdit && (
            <div className="rounded-[10px] bg-surface p-4 shadow-[0_1px_2px_var(--shadow-color-soft)] ring-1 ring-inset ring-border/70">
              <label
                htmlFor="sop-change-note"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Version note (saved to v{(initialSop?.current_version ?? 1) + 1}{" "}
                history)
              </label>
              <Input
                id="sop-change-note"
                type="text"
                value={changeNote}
                maxLength={240}
                disabled={isSaving}
                onChange={(event) => {
                  setIsDirty(true);
                  setChangeNote(event.target.value);
                }}
                placeholder="Optional summary of what changed (e.g., Updated billing portal URL)"
              />
            </div>
          )}

          {steps.map((step, index) => (
            <div
              key={step.id}
              id={`builder-step-${step.id}`}
              className="scroll-mt-28"
            >
              <StepBuilderCard
                step={step}
                index={index}
                total={steps.length}
                titleError={validationErrors.stepErrors[step.id]}
                disabled={isSaving}
                geminiConfigured={geminiConfigured}
                isAutoSpotlighting={autoSpotlightingStepId === step.id}
                isGeneratingVisual={generatingVisualStepId === step.id}
                isStageFocused={focusedStepId === step.id}
                onFocusCard={() => setFocusedStepId(step.id)}
                showImageCoachmark={tourStep === 2 && index === 0}
                onCoachmarkNext={advanceTour}
                onCoachmarkSkip={finishTour}
                titleInputRef={(el) => {
                  stepTitleRefs.current[step.id] = el;
                }}
                onChangeTitle={(val) => handleUpdateStepTitle(step.id, val)}
                onChangeDescription={(val) =>
                  handleUpdateStepDescription(step.id, val)
                }
                onChangeNarration={(val) =>
                  handleUpdateStepNarration(step.id, val)
                }
                onChangeCalloutBox={(box) =>
                  handleUpdateCalloutBox(step.id, box)
                }
                onAutoSpotlight={() => void handleAutoSpotlight(step.id)}
                onGenerateVisual={(prompt, blueprint) =>
                  handleGenerateVisual(step.id, prompt, blueprint)
                }
                onSelectImage={(file) => handleSelectImage(step.id, file)}
                onRemoveImage={() => handleRemoveImage(step.id)}
                onMoveUp={() => handleMoveStep(index, -1)}
                onMoveDown={() => handleMoveStep(index, 1)}
                onRemoveStep={() => handleRemoveStep(step.id)}
              />
            </div>
          ))}

          {/* Full-Width Horizontal Divider + Centered "+ Add Step" Button */}
          <div className="relative pt-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={handleAddStep}
              className="group flex w-full items-center gap-4 py-2 focus-visible:outline-none cursor-pointer disabled:pointer-events-none disabled:opacity-50"
            >
              <span
                aria-hidden="true"
                className="h-px flex-1 bg-border transition-colors group-hover:bg-border-strong"
              />
              <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-md bg-surface px-4 py-2 text-sm font-medium text-foreground shadow-[0_1px_2px_var(--shadow-color-soft)] ring-1 ring-border transition-[background-color,transform] duration-150 group-hover:bg-surface-hover group-active:scale-[0.98] group-focus-visible:ring-2 group-focus-visible:ring-ring">
                <Plus className="h-4 w-4 text-accent-indigo" aria-hidden="true" />
                <span>Add Step</span>
              </span>
              <span
                aria-hidden="true"
                className="h-px flex-1 bg-border transition-colors group-hover:bg-border-strong"
              />
            </button>

            {tourStep === 3 && (
              <SopCoachmark
                title="3. Stack steps in order"
                description="Click + Add Step to append the next instruction card and auto-focus its title. Reorder steps anytime with the arrows."
                stepIndex={3}
                totalSteps={4}
                arrowSide="top"
                onNext={advanceTour}
                onSkip={finishTour}
                className="mx-auto mt-2"
              />
            )}
          </div>
          {/* Quiz Knowledge Check Builder */}
          <QuizBuilderSection
            sopTitle={title}
            steps={steps.map((s) => ({
              title: s.title,
              description: s.description,
            }))}
            questions={quizQuestions}
            disabled={isSaving}
            geminiConfigured={geminiConfigured}
            onChangeQuestions={(next) => {
              setIsDirty(true);
              setQuizQuestions(next);
            }}
          />
        </div>

        {/* Sticky Desktop Step Outline Rail */}
        <aside
          aria-label="Step outline"
          className="hidden xl:block w-56 shrink-0 sticky top-24 rounded-[10px] bg-surface p-3.5 shadow-[0_1px_2px_var(--shadow-color-soft),0_4px_14px_var(--shadow-color-soft)] space-y-3"
        >
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Step Outline
            </span>
            <span className="font-mono text-[11px] font-medium tabular-nums text-muted-foreground">
              {steps.length}
            </span>
          </div>

          <ol className="max-h-[55svh] space-y-1 overflow-y-auto pr-0.5">
            {steps.map((step, index) => {
              const hasError = Boolean(validationErrors.stepErrors[step.id]);
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => {
                      document
                        .getElementById(`builder-step-${step.id}`)
                        ?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      stepTitleRefs.current[step.id]?.focus();
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[11px] font-semibold tabular-nums",
                        hasError
                          ? "bg-[var(--destructive-bg)] text-[var(--destructive-text)]"
                          : "bg-surface-elevated text-foreground"
                      )}
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {step.title.trim() || "Untitled step"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <button
            type="button"
            disabled={isSaving}
            onClick={handleAddStep}
            className="flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5 text-accent-indigo" aria-hidden="true" />
            <span>Add Step</span>
          </button>
        </aside>
      </div>

      <CreateCategoryDialog
        open={categoryDialogOpen}
        onClose={() => setCategoryDialogOpen(false)}
        onCreated={handleCategoryCreated}
      />
    </div>
  );
}
