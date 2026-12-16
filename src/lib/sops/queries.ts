import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { SopStatus } from "@/lib/types/database";
import { uuidSchema } from "@/lib/validations/sop";

export interface LoadedSopStep {
  id: string;
  step_order: number;
  title: string;
  description: string;
  image_path: string | null;
  signed_image_url: string | null;
}

export interface LoadedSop {
  id: string;
  title: string;
  category_id: string;
  category_name: string;
  status: SopStatus;
  created_by: string | null;
  author_name: string;
  created_at: string;
  updated_at: string;
  steps: LoadedSopStep[];
}

interface EmbeddedCategory {
  name: string;
}

interface EmbeddedAuthor {
  full_name: string | null;
  email: string | null;
}

interface EmbeddedStep {
  id: string;
  step_order: number;
  title: string;
  description: string | null;
  image_path: string | null;
}

function pickSingleRelation<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export const getSopWithSignedImages = cache(
  async (sopId: string): Promise<LoadedSop | null> => {
    if (!uuidSchema.safeParse(sopId).success) {
      return null;
    }

    const supabase = await createClient();

    const { data: sop } = await supabase
      .from("sops")
      .select(
        "id, title, category_id, status, created_by, created_at, updated_at, categories(name), profiles(full_name, email), sop_steps(id, step_order, title, description, image_path)"
      )
      .eq("id", sopId)
      .maybeSingle();

    if (!sop) {
      return null;
    }

    const category = pickSingleRelation(
      sop.categories as EmbeddedCategory | EmbeddedCategory[] | null
    );
    const author = pickSingleRelation(
      sop.profiles as EmbeddedAuthor | EmbeddedAuthor[] | null
    );
    const steps = ((sop.sop_steps as EmbeddedStep[] | null) ?? [])
      .slice()
      .sort((a, b) => a.step_order - b.step_order);

    const imagePaths = steps
      .map((step) => step.image_path)
      .filter((path): path is string => Boolean(path));

    const signedUrlMap = new Map<string, string>();
    if (imagePaths.length > 0) {
      try {
        const { data: signedEntries } = await supabase.storage
          .from("sop-images")
          .createSignedUrls(imagePaths, 3600);

        for (const entry of signedEntries ?? []) {
          if (entry.path && entry.signedUrl) {
            signedUrlMap.set(entry.path, entry.signedUrl);
          }
        }
      } catch {
        // Render steps cleanly even if a storage object cannot be signed
      }
    }

    return {
      id: sop.id,
      title: sop.title,
      category_id: sop.category_id,
      category_name: category?.name ?? "Uncategorized",
      status: sop.status as SopStatus,
      created_by: sop.created_by,
      author_name:
        author?.full_name?.trim() || author?.email?.trim() || "Team member",
      created_at: sop.created_at,
      updated_at: sop.updated_at,
      steps: steps.map((step) => ({
        id: step.id,
        step_order: step.step_order,
        title: step.title,
        description: step.description ?? "",
        image_path: step.image_path,
        signed_image_url: step.image_path
          ? signedUrlMap.get(step.image_path) ?? null
          : null,
      })),
    };
  }
);
