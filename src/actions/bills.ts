"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  amount_cents: z.coerce.number().int().min(0),
  due_date: z.string().min(8).max(32),
  recurring: z.string().trim().max(50).optional().nullable(),
});

export async function createBill(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" as const };

  const parsed = schema.safeParse({
    name: formData.get("name"),
    amount_cents: formData.get("amount_cents"),
    due_date: formData.get("due_date"),
    recurring: formData.get("recurring") || null,
  });
  if (!parsed.success) return { error: parsed.error.message };

  const { error } = await supabase.from("bills").insert({
    user_id: user.id,
    name: parsed.data.name,
    amount_cents: parsed.data.amount_cents,
    due_date: parsed.data.due_date,
    recurring: parsed.data.recurring || null,
  });
  if (error) return { error: error.message };
  revalidatePath("/dashboard");
  return { success: true as const };
}
