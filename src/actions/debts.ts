"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { DebtType } from "@/types/database";

const debtTypes = [
  "credit_card",
  "auto_loan",
  "mortgage",
  "student_loan",
  "installment",
  "other",
] as const satisfies readonly DebtType[];

const debtStatuses = ["active", "paid_off"] as const;

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  debt_type: z.enum(debtTypes),
  balance_cents: z.coerce.number().int().min(0),
  original_balance_cents: z.coerce.number().int().min(0).optional(),
  interest_rate_apr: z.coerce.number().min(0).max(80),
  minimum_payment_cents: z.coerce.number().int().min(0),
  due_day_of_month: z.coerce.number().int().min(1).max(31).optional().nullable(),
  maturity_date: z.string().optional().nullable(),
  lender: z.string().trim().max(200).optional().nullable(),
  status: z.enum(debtStatuses).optional(),
  linked_account_id: z.string().uuid().optional().nullable(),
});

export async function createDebt(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const linkRaw = formData.get("linked_account_id");
  const link =
    typeof linkRaw === "string" && linkRaw.length > 0 ? linkRaw : null;

  const parsed = schema.safeParse({
    name: formData.get("name"),
    debt_type: formData.get("debt_type"),
    balance_cents: formData.get("balance_cents"),
    original_balance_cents: formData.get("original_balance_cents"),
    interest_rate_apr: formData.get("interest_rate_apr"),
    minimum_payment_cents: formData.get("minimum_payment_cents"),
    due_day_of_month: formData.get("due_day_of_month") || null,
    maturity_date: formData.get("maturity_date") || null,
    lender: formData.get("lender") || null,
    status: formData.get("status") || "active",
    linked_account_id: link,
  });
  if (!parsed.success) return { error: parsed.error.message };

  const orig =
    parsed.data.original_balance_cents ?? parsed.data.balance_cents;

  const { error } = await supabase.from("debts").insert({
    user_id: user.id,
    name: parsed.data.name,
    debt_type: parsed.data.debt_type,
    balance_cents: parsed.data.balance_cents,
    original_balance_cents: orig,
    interest_rate_apr: parsed.data.interest_rate_apr,
    minimum_payment_cents: parsed.data.minimum_payment_cents,
    due_day_of_month: parsed.data.due_day_of_month ?? null,
    maturity_date: parsed.data.maturity_date || null,
    lender: parsed.data.lender ?? null,
    status: parsed.data.status ?? "active",
    linked_account_id: parsed.data.linked_account_id ?? null,
  });
  if (error) return { error: error.message };
  revalidatePath("/liabilities");
  revalidatePath("/dashboard");
  revalidatePath("/worth");
  revalidatePath("/cash-flow");
  revalidatePath("/setup-review");
  return { success: true };
}

export async function updateDebt(id: string, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const linkRaw = formData.get("linked_account_id");
  const link =
    typeof linkRaw === "string" && linkRaw.length > 0 ? linkRaw : null;

  const parsed = schema.safeParse({
    name: formData.get("name"),
    debt_type: formData.get("debt_type"),
    balance_cents: formData.get("balance_cents"),
    original_balance_cents: formData.get("original_balance_cents"),
    interest_rate_apr: formData.get("interest_rate_apr"),
    minimum_payment_cents: formData.get("minimum_payment_cents"),
    due_day_of_month: formData.get("due_day_of_month") || null,
    maturity_date: formData.get("maturity_date") || null,
    lender: formData.get("lender") || null,
    status: formData.get("status") || "active",
    linked_account_id: link,
  });
  if (!parsed.success) return { error: parsed.error.message };

  const orig =
    parsed.data.original_balance_cents ?? parsed.data.balance_cents;

  const { error } = await supabase
    .from("debts")
    .update({
      name: parsed.data.name,
      debt_type: parsed.data.debt_type,
      balance_cents: parsed.data.balance_cents,
      original_balance_cents: orig,
      interest_rate_apr: parsed.data.interest_rate_apr,
      minimum_payment_cents: parsed.data.minimum_payment_cents,
      due_day_of_month: parsed.data.due_day_of_month ?? null,
      maturity_date: parsed.data.maturity_date || null,
      lender: parsed.data.lender ?? null,
      status: parsed.data.status ?? "active",
      linked_account_id: parsed.data.linked_account_id ?? null,
    })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/liabilities");
  revalidatePath("/dashboard");
  revalidatePath("/worth");
  revalidatePath("/cash-flow");
  revalidatePath("/setup-review");
  return { success: true };
}

export async function deleteDebt(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const { error } = await supabase
    .from("debts")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/liabilities");
  revalidatePath("/dashboard");
  revalidatePath("/worth");
  revalidatePath("/cash-flow");
  revalidatePath("/setup-review");
  return { success: true };
}
