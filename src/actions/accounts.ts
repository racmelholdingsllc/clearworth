"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { AccountType } from "@/types/database";

const accountTypes = [
  "checking",
  "savings",
  "investment",
  "retirement",
  "crypto",
  "credit_card",
  "other",
] as const satisfies readonly AccountType[];

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  institution: z.string().trim().max(200).optional().nullable(),
  type: z.enum(accountTypes),
  balance_cents: z.coerce.number().int(),
});

export async function createAccount(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const parsed = schema.safeParse({
    name: formData.get("name"),
    institution: formData.get("institution") || null,
    type: formData.get("type"),
    balance_cents: formData.get("balance_cents"),
  });
  if (!parsed.success) return { error: parsed.error.message };

  const { error } = await supabase.from("accounts").insert({
    user_id: user.id,
    name: parsed.data.name,
    institution: parsed.data.institution || null,
    type: parsed.data.type,
    balance_cents: parsed.data.balance_cents,
  });
  if (error) return { error: error.message };
  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  revalidatePath("/worth");
  revalidatePath("/cash-flow");
  return { success: true };
}

export async function updateAccount(id: string, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const parsed = schema.safeParse({
    name: formData.get("name"),
    institution: formData.get("institution") || null,
    type: formData.get("type"),
    balance_cents: formData.get("balance_cents"),
  });
  if (!parsed.success) return { error: parsed.error.message };

  const { error } = await supabase
    .from("accounts")
    .update({
      name: parsed.data.name,
      institution: parsed.data.institution || null,
      type: parsed.data.type,
      balance_cents: parsed.data.balance_cents,
    })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/accounts");
  revalidatePath(`/accounts/${id}`);
  revalidatePath("/dashboard");
  revalidatePath("/worth");
  revalidatePath("/cash-flow");
  return { success: true };
}

export async function deleteAccount(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("accounts")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  revalidatePath("/worth");
  revalidatePath("/activity");
  revalidatePath("/cash-flow");
  return { success: true };
}
