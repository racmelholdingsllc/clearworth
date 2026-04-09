"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  account_id: z.string().uuid(),
  category_id: z.union([z.string().uuid(), z.literal("")]).optional().nullable(),
  amount_cents: z.coerce.number().int(),
  description: z.string().trim().max(500).optional().nullable(),
  merchant: z.string().trim().max(200).optional().nullable(),
  occurred_on: z.string().min(8).max(32),
});

export async function createTransaction(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const parsed = schema.safeParse({
    account_id: formData.get("account_id"),
    category_id: formData.get("category_id") || null,
    amount_cents: formData.get("amount_cents"),
    description: formData.get("description"),
    merchant: formData.get("merchant"),
    occurred_on: formData.get("occurred_on"),
  });
  if (!parsed.success) return { error: parsed.error.message };

  const categoryId =
    parsed.data.category_id && parsed.data.category_id !== ""
      ? parsed.data.category_id
      : null;

  const isRecurring =
    formData.get("is_recurring") === "on" ||
    formData.get("is_recurring") === "true";

  const { data: acct } = await supabase
    .from("accounts")
    .select("id")
    .eq("id", parsed.data.account_id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!acct) return { error: "Invalid account" };

  const { error } = await supabase.from("transactions").insert({
    user_id: user.id,
    account_id: parsed.data.account_id,
    category_id: categoryId,
    amount_cents: parsed.data.amount_cents,
    description: parsed.data.description ?? "",
    merchant: parsed.data.merchant ?? null,
    occurred_on: parsed.data.occurred_on,
    is_recurring: isRecurring,
  });
  if (error) return { error: error.message };
  revalidatePath("/activity");
  revalidatePath(`/accounts/${parsed.data.account_id}`);
  revalidatePath("/dashboard");
  revalidatePath("/advisor");
  return { success: true };
}

export async function updateTransaction(id: string, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const parsed = schema.safeParse({
    account_id: formData.get("account_id"),
    category_id: formData.get("category_id") || null,
    amount_cents: formData.get("amount_cents"),
    description: formData.get("description"),
    merchant: formData.get("merchant"),
    occurred_on: formData.get("occurred_on"),
  });
  if (!parsed.success) return { error: parsed.error.message };

  const categoryId =
    parsed.data.category_id && parsed.data.category_id !== ""
      ? parsed.data.category_id
      : null;

  const isRecurring =
    formData.get("is_recurring") === "on" ||
    formData.get("is_recurring") === "true";

  const { data: prior } = await supabase
    .from("transactions")
    .select("account_id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  const { error } = await supabase
    .from("transactions")
    .update({
      account_id: parsed.data.account_id,
      category_id: categoryId,
      amount_cents: parsed.data.amount_cents,
      description: parsed.data.description ?? "",
      merchant: parsed.data.merchant ?? null,
      occurred_on: parsed.data.occurred_on,
      is_recurring: isRecurring,
    })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/activity");
  revalidatePath(`/accounts/${parsed.data.account_id}`);
  if (prior?.account_id && prior.account_id !== parsed.data.account_id) {
    revalidatePath(`/accounts/${prior.account_id}`);
  }
  revalidatePath("/dashboard");
  revalidatePath("/advisor");
  return { success: true };
}

export async function deleteTransaction(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { data: prior } = await supabase
    .from("transactions")
    .select("account_id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/activity");
  if (prior?.account_id) {
    revalidatePath(`/accounts/${prior.account_id}`);
  }
  revalidatePath("/dashboard");
  revalidatePath("/advisor");
  return { success: true };
}

export type CsvRow = {
  occurred_on: string;
  amount_cents: number;
  description: string;
  merchant?: string | null;
};

export async function importTransactionsCsv(
  accountId: string,
  rows: CsvRow[]
): Promise<{ inserted: number; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { inserted: 0, error: "Unauthorized" };

  const { data: acct } = await supabase
    .from("accounts")
    .select("id")
    .eq("id", accountId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!acct) return { inserted: 0, error: "Invalid account" };

  const batch = rows.slice(0, 2000).map((r) => ({
    user_id: user.id,
    account_id: accountId,
    occurred_on: r.occurred_on,
    amount_cents: r.amount_cents,
    description: r.description.slice(0, 500),
    merchant: r.merchant?.slice(0, 200) ?? null,
  }));

  const { error } = await supabase.from("transactions").insert(batch);
  if (error) return { inserted: 0, error: error.message };
  revalidatePath("/activity");
  revalidatePath(`/accounts/${accountId}`);
  revalidatePath("/dashboard");
  revalidatePath("/advisor");
  return { inserted: batch.length };
}
