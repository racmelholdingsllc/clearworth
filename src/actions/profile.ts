"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Marks starter seed as reviewed; hides the global review banner. */
export async function acknowledgeSeedReview() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" as const };

  const { error } = await supabase
    .from("profiles")
    .update({
      seed_review_pending: false,
      seed_review_dismissed_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) return { error: error.message };
  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/worth");
  revalidatePath("/setup-review");
  return { success: true as const };
}
