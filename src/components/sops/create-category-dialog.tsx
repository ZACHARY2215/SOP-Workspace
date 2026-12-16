"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { createCategoryAction } from "@/app/(workspace)/categories/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Category } from "@/lib/types/database";
import { categoryNameSchema } from "@/lib/validations/category";

interface CreateCategoryDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (category: Category) => void;
}

export function CreateCategoryDialog({
  open,
  onClose,
  onCreated,
}: CreateCategoryDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setName("");
      setError(null);
      dialog.showModal();
      inputRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event) && !isPending) {
        onClose();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, [isPending, onClose]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const parsed = categoryNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a category name.");
      return;
    }

    startTransition(async () => {
      const result = await createCategoryAction(parsed.data);
      if (result.error) {
        setError(result.error);
        return;
      }

      if (result.category) {
        toast.success(`Category "${result.category.name}" created`);
        onCreated(result.category);
      }
      onClose();
    });
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        if (isPending) event.preventDefault();
      }}
      {...({ closedby: isPending ? "none" : "any" } as Record<string, string>)}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-[#2A2A2A] bg-[#171717] p-6 text-[#F5F5F5] shadow-2xl"
    >
      <div className="flex items-center justify-between gap-3">
        <h1
          id={titleId}
          className="text-base font-semibold tracking-tight text-[#F5F5F5]"
        >
          New category
        </h1>
        <button
          type="button"
          onClick={onClose}
          disabled={isPending}
          aria-label="Close modal"
          className="rounded-lg p-1.5 text-[#A1A1AA] transition-colors hover:bg-[#242424] hover:text-[#F5F5F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="inline-category-name">Category name</Label>
          <Input
            ref={inputRef}
            id="inline-category-name"
            type="text"
            autoFocus
            value={name}
            disabled={isPending}
            placeholder="e.g., Client Onboarding"
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError(null);
            }}
            aria-invalid={error ? "true" : "false"}
            aria-describedby={error ? "inline-category-error" : undefined}
          />
          {error && (
            <p
              id="inline-category-error"
              className="flex items-center gap-1.5 text-xs text-red-300"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Creating...</span>
              </>
            ) : (
              "Create category"
            )}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
