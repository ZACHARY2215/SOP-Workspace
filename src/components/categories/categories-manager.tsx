"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createCategoryAction,
  deleteCategoryAction,
  renameCategoryAction,
} from "@/app/(workspace)/categories/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip } from "@/components/ui/tooltip";
import { useErrorShake } from "@/lib/hooks/use-shake";
import { cn } from "@/lib/utils";
import { categoryNameSchema } from "@/lib/validations/category";

export interface CategoryWithCount {
  id: string;
  name: string;
  created_at: string;
  sop_count: number;
}

interface CategoriesManagerProps {
  initialCategories: CategoryWithCount[];
  canManage: boolean;
}

export function CategoriesManager({
  initialCategories,
  canManage,
}: CategoriesManagerProps) {
  const router = useRouter();
  const [categories, setCategories] =
    useState<CategoryWithCount[]>(initialCategories);
  const [newName, setNewName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [categoryToDelete, setCategoryToDelete] =
    useState<CategoryWithCount | null>(null);

  const [isCreating, startCreateTransition] = useTransition();
  const [isRenaming, startRenameTransition] = useTransition();
  const [isDeleting, startDeleteTransition] = useTransition();
  const { isShaking: isCreateShaking, triggerShake: triggerCreateShake } =
    useErrorShake();
  const { isShaking: isRenameShaking, triggerShake: triggerRenameShake } =
    useErrorShake();

  useEffect(() => {
    setCategories(initialCategories);
  }, [initialCategories]);

  const handleCreate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateError(null);

    const parsed = categoryNameSchema.safeParse(newName);
    if (!parsed.success) {
      setCreateError(
        parsed.error.issues[0]?.message ?? "Enter a category name."
      );
      triggerCreateShake();
      return;
    }

    startCreateTransition(async () => {
      const result = await createCategoryAction(parsed.data);
      if (result.error) {
        setCreateError(result.error);
        triggerCreateShake();
        toast.error(result.error);
        return;
      }

      if (result.category) {
        setCategories((prev) =>
          [
            ...prev,
            {
              id: result.category!.id,
              name: result.category!.name,
              created_at: result.category!.created_at,
              sop_count: 0,
            },
          ].sort((a, b) => a.name.localeCompare(b.name))
        );
      }

      setNewName("");
      toast.success(`Category "${parsed.data}" created`);
      router.refresh();
    });
  };

  const startEditing = (cat: CategoryWithCount) => {
    setEditingId(cat.id);
    setEditValue(cat.name);
  };

  const handleSaveRename = (cat: CategoryWithCount) => {
    const parsed = categoryNameSchema.safeParse(editValue);
    if (!parsed.success) {
      triggerRenameShake();
      toast.error(parsed.error.issues[0]?.message ?? "Enter a valid name.");
      return;
    }

    if (parsed.data === cat.name) {
      setEditingId(null);
      return;
    }

    startRenameTransition(async () => {
      const result = await renameCategoryAction(cat.id, parsed.data);
      if (result.error) {
        triggerRenameShake();
        toast.error(result.error);
        return;
      }

      setCategories((prev) =>
        prev
          .map((item) =>
            item.id === cat.id ? { ...item, name: parsed.data } : item
          )
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      setEditingId(null);
      toast.success("Category renamed");
      router.refresh();
    });
  };

  const requestDelete = (cat: CategoryWithCount) => {
    if (cat.sop_count > 0) {
      toast.error(
        `Cannot delete "${cat.name}" while ${cat.sop_count} ${
          cat.sop_count === 1 ? "SOP belongs" : "SOPs belong"
        } to it.`
      );
      return;
    }
    setCategoryToDelete(cat);
  };

  const confirmDelete = () => {
    if (!categoryToDelete) return;
    const target = categoryToDelete;

    startDeleteTransition(async () => {
      const result = await deleteCategoryAction(target.id);
      if (result.error) {
        toast.error(result.error);
        setCategoryToDelete(null);
        return;
      }

      setCategories((prev) => prev.filter((item) => item.id !== target.id));
      setCategoryToDelete(null);
      toast.success(`Category "${target.name}" deleted`);
      router.refresh();
    });
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-8 sm:px-8 space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Categories
        </h1>
        <p className="text-sm text-muted-foreground">
          Organize SOPs into departments or workflows. Every SOP requires a
          category.
        </p>
      </header>

      {canManage && (
        <form
          onSubmit={handleCreate}
          noValidate
          className={cn("space-y-2", isCreateShaking && "animate-field-shake")}
        >
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="flex-1">
              <Label htmlFor="new-category-name" className="sr-only">
                New category name
              </Label>
              <Input
                id="new-category-name"
                type="text"
                value={newName}
                onChange={(event) => {
                  setNewName(event.target.value);
                  if (createError) setCreateError(null);
                }}
                placeholder="New category name (e.g., Client Onboarding)..."
                disabled={isCreating}
                aria-invalid={createError ? "true" : "false"}
                aria-describedby={createError ? "create-category-error" : undefined}
              />
            </div>
            <Button type="submit" disabled={isCreating}>
              {isCreating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Adding...</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add category</span>
                </>
              )}
            </Button>
          </div>

          {createError && (
            <p
              id="create-category-error"
              className="flex items-center gap-1.5 text-xs text-[var(--destructive-text)]"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{createError}</span>
            </p>
          )}
        </form>
      )}

      {categories.length === 0 ? (
        <div className="rounded-[10px] bg-surface px-6 py-14 text-center shadow-[0_1px_2px_var(--shadow-color-soft),0_6px_20px_var(--shadow-color-soft)] space-y-2.5">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-surface-elevated">
            <FolderKanban
              className="h-5 w-5 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
          <h2 className="text-base font-medium text-foreground">
            No categories yet
          </h2>
          <p className="mx-auto max-w-sm text-sm text-muted-foreground">
            {canManage
              ? "Add your first category above before creating standard operating procedures."
              : "Categories created by Managers or the CEO will appear here."}
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {categories.map((cat) => {
            const isEditing = editingId === cat.id;

            return (
              <li
                key={cat.id}
                className="flex items-center justify-between gap-4 rounded-lg bg-surface px-5 py-3.5 shadow-[0_1px_2px_var(--shadow-color-soft),0_3px_10px_var(--shadow-color-soft)]"
              >
                {isEditing ? (
                  <div
                    className={cn(
                      "flex flex-1 items-center gap-2",
                      isRenameShaking && "animate-field-shake"
                    )}
                  >
                    <Label
                      htmlFor={`rename-category-${cat.id}`}
                      className="sr-only"
                    >
                      Category name
                    </Label>
                    <Input
                      id={`rename-category-${cat.id}`}
                      type="text"
                      autoFocus
                      value={editValue}
                      disabled={isRenaming}
                      onChange={(event) => setEditValue(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          handleSaveRename(cat);
                        } else if (event.key === "Escape") {
                          setEditingId(null);
                        }
                      }}
                      className="h-9 bg-surface"
                    />
                    <Button
                      type="button"
                      size="icon"
                      disabled={isRenaming}
                      aria-label={`Save name for ${cat.name}`}
                      onClick={() => handleSaveRename(cat)}
                    >
                      {isRenaming ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Check className="h-4 w-4" aria-hidden="true" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      disabled={isRenaming}
                      aria-label="Cancel rename"
                      onClick={() => setEditingId(null)}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="flex min-w-0 items-center gap-3">
                      <FolderKanban
                        className="h-4 w-4 shrink-0 text-accent-indigo"
                        aria-hidden="true"
                      />
                      <span className="truncate text-sm font-medium text-foreground">
                        {cat.name}
                      </span>
                      <span className="shrink-0 whitespace-nowrap rounded-md bg-surface-elevated px-2.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                        {cat.sop_count} {cat.sop_count === 1 ? "SOP" : "SOPs"}
                      </span>
                    </div>

                    {canManage && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Tooltip content="Rename category">
                          <button
                            type="button"
                            onClick={() => startEditing(cat)}
                            aria-label={`Rename ${cat.name}`}
                            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </Tooltip>
                        <Tooltip content="Delete category">
                          <button
                            type="button"
                            onClick={() => requestDelete(cat)}
                            aria-label={`Delete ${cat.name}`}
                            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-[var(--destructive-bg)] hover:text-[var(--destructive-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </Tooltip>
                      </div>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(categoryToDelete)}
        title="Delete category immediately"
        description={
          categoryToDelete
            ? `Permanently delete the "${categoryToDelete.name}" category?`
            : ""
        }
        urgencyNote="Immediate and irreversible — this category label will be removed."
        confirmLabel="Delete category"
        isLoading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!isDeleting) setCategoryToDelete(null);
        }}
      />
    </div>
  );
}
