"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  color: z.string().trim().max(20).optional().nullable(),
});

export async function createCategory(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const parsed = schema.safeParse({
    name: formData.get("name"),
    color: formData.get("color") || null,
  });
  if (!parsed.success) return { error: parsed.error.message };

  const { error } = await supabase.from("categories").insert({
    user_id: user.id,
    name: parsed.data.name,
    color: parsed.data.color || null,
    is_system: false,
  });
  if (error) return { error: error.message };
  revalidatePath("/activity");
  return { success: true };
}
