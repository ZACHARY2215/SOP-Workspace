import { z } from "zod";

export const categoryNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a category name.")
  .max(60, "Category name must be 60 characters or fewer.");
