"use server";

import { revalidatePath } from "next/cache";
import { recordAuditEvent } from "@/lib/audit/log";
import { getVerifiedClaims } from "@/lib/auth/claims";
import { canManageCategories } from "@/lib/auth/permissions";
import {
  CACHE_TAGS,
  invalidateWorkspaceTags,
} from "@/lib/cache/workspace-cache";
import { createClient } from "@/lib/supabase/server";
import type { Category, UserRole } from "@/lib/types/database";
import { categoryNameSchema } from "@/lib/validations/category";

export interface CategoryActionResult {
  error?: string;
  category?: Category;
}

async function authorizeCategoryManager() {
  const supabase = await createClient();
  const claimsUser = await getVerifiedClaims(supabase);

  if (!claimsUser) {
    return { error: "Your session expired. Sign in again." as const };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", claimsUser.userId)
    .maybeSingle();

  const role = (profile?.role ?? "worker") as UserRole;
  if (!canManageCategories(role)) {
    return { error: "Only Managers and CEOs can manage categories." as const };
  }

  return { supabase, userId: claimsUser.userId };
}

export async function createCategoryAction(
  rawName: string
): Promise<CategoryActionResult> {
  const parsed = categoryNameSchema.safeParse(rawName);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Enter a valid category name.",
    };
  }

  const auth = await authorizeCategoryManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data, error } = await auth.supabase
    .from("categories")
    .insert({
      name: parsed.data,
      created_by: auth.userId,
    })
    .select("id, name, created_by, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { error: "A category with that name already exists." };
    }
    return { error: error.message };
  }

  await recordAuditEvent({
    actorId: auth.userId,
    action: "category.created",
    entityType: "category",
    entityId: data.id,
    summary: `Created category "${parsed.data}"`,
  });

  invalidateWorkspaceTags([CACHE_TAGS.categories]);
  revalidatePath("/", "layout");
  revalidatePath("/categories");
  return { category: data as Category };
}

export async function renameCategoryAction(
  categoryId: string,
  rawName: string
): Promise<CategoryActionResult> {
  const parsed = categoryNameSchema.safeParse(rawName);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Enter a valid category name.",
    };
  }

  const auth = await authorizeCategoryManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data, error } = await auth.supabase
    .from("categories")
    .update({ name: parsed.data })
    .eq("id", categoryId)
    .select("id, name, created_by, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { error: "A category with that name already exists." };
    }
    return { error: error.message };
  }

  await recordAuditEvent({
    actorId: auth.userId,
    action: "category.renamed",
    entityType: "category",
    entityId: categoryId,
    summary: `Renamed category to "${parsed.data}"`,
  });

  invalidateWorkspaceTags([CACHE_TAGS.categories]);
  revalidatePath("/", "layout");
  revalidatePath("/categories");
  return { category: data as Category };
}

export async function deleteCategoryAction(
  categoryId: string
): Promise<{ error?: string }> {
  const auth = await authorizeCategoryManager();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: deleted, error } = await auth.supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .select("id, name")
    .maybeSingle();

  if (error) {
    if (error.code === "23503") {
      return {
        error:
          "Cannot delete this category while SOPs belong to it. Reassign or delete those SOPs first.",
      };
    }
    return { error: error.message };
  }

  await recordAuditEvent({
    actorId: auth.userId,
    action: "category.deleted",
    entityType: "category",
    entityId: categoryId,
    summary: `Deleted category "${deleted?.name ?? categoryId}"`,
  });

  invalidateWorkspaceTags([CACHE_TAGS.categories]);
  revalidatePath("/", "layout");
  revalidatePath("/categories");
  return {};
}
