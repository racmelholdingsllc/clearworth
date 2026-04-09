import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * All app tables use user_id → public.profiles(id). If the auth trigger did not create a row,
 * inserts fail with accounts_user_id_fkey. This inserts the missing row for the current session user.
 */
export async function ensureUserProfile(supabase: SupabaseClient): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (existing) return;

  const meta = user.user_metadata as { full_name?: string } | null;
  const displayName =
    meta?.full_name ??
    (user.email ? user.email.split("@")[0] : null) ??
    "User";

  await supabase.from("profiles").insert({
    id: user.id,
    display_name: displayName,
  });
}
