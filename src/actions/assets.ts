"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { AssetType } from "@/types/database";

const assetTypes = [
  "real_estate",
  "vehicle",
  "cash_and_equivalents",
  "savings_goal",
  "investment",
  "other",
] as const satisfies readonly AssetType[];

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  asset_type: z.enum(assetTypes),
  estimated_value_cents: z.coerce.number().int().min(0),
  valuation_method: z.string().trim().max(120).optional().nullable(),
  linked_liability_id: z.string().uuid().optional().nullable(),
  linked_account_id: z.string().uuid().optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  is_estimated: z.coerce.boolean().optional(),
  needs_confirmation: z.coerce.boolean().optional(),
});

export async function createAsset(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const parsed = schema.safeParse({
    name: formData.get("name"),
    asset_type: formData.get("asset_type"),
    estimated_value_cents: formData.get("estimated_value_cents"),
    valuation_method: formData.get("valuation_method") || "user_provided",
    linked_liability_id: formData.get("linked_liability_id") || null,
    linked_account_id: formData.get("linked_account_id") || null,
    notes: formData.get("notes") || null,
    is_estimated: formData.get("is_estimated") === "on" || formData.get("is_estimated") === "true",
    needs_confirmation: formData.get("needs_confirmation") === "on" || formData.get("needs_confirmation") === "true",
  });
  if (!parsed.success) return { error: parsed.error.message };

  const { error } = await supabase.from("assets").insert({
    user_id: user.id,
    name: parsed.data.name,
    asset_type: parsed.data.asset_type,
    estimated_value_cents: parsed.data.estimated_value_cents,
    valuation_method: parsed.data.valuation_method ?? "user_provided",
    linked_liability_id: parsed.data.linked_liability_id ?? null,
    linked_account_id: parsed.data.linked_account_id ?? null,
    notes: parsed.data.notes ?? null,
    is_estimated: parsed.data.is_estimated ?? true,
    needs_confirmation: parsed.data.needs_confirmation ?? false,
  });
  if (error) return { error: error.message };
  revalidatePath("/worth");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateAsset(id: string, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const parsed = schema.safeParse({
    name: formData.get("name"),
    asset_type: formData.get("asset_type"),
    estimated_value_cents: formData.get("estimated_value_cents"),
    valuation_method: formData.get("valuation_method") || "user_provided",
    linked_liability_id: formData.get("linked_liability_id") || null,
    linked_account_id: formData.get("linked_account_id") || null,
    notes: formData.get("notes") || null,
    is_estimated: formData.get("is_estimated") === "on" || formData.get("is_estimated") === "true",
    needs_confirmation: formData.get("needs_confirmation") === "on" || formData.get("needs_confirmation") === "true",
  });
  if (!parsed.success) return { error: parsed.error.message };

  const { error } = await supabase
    .from("assets")
    .update({
      name: parsed.data.name,
      asset_type: parsed.data.asset_type,
      estimated_value_cents: parsed.data.estimated_value_cents,
      valuation_method: parsed.data.valuation_method ?? "user_provided",
      linked_liability_id: parsed.data.linked_liability_id ?? null,
      linked_account_id: parsed.data.linked_account_id ?? null,
      notes: parsed.data.notes ?? null,
      is_estimated: parsed.data.is_estimated ?? true,
      needs_confirmation: parsed.data.needs_confirmation ?? false,
    })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/worth");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function deleteAsset(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase.from("assets").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/worth");
  revalidatePath("/dashboard");
  return { success: true };
}
