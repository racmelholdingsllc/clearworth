import { ActivityPanel } from "@/components/activity/activity-panel";
import { AppPageShell } from "@/components/layout/app-page-shell";
import { PageHeader } from "@/components/layout/page-header";
import { createClient } from "@/lib/supabase/server";
import type { Account, Category, Transaction } from "@/types/database";

export default async function ActivityPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [accountsRes, categoriesRes, txRes] = await Promise.all([
    supabase.from("accounts").select("*").eq("user_id", user.id).order("name"),
    supabase.from("categories").select("*").eq("user_id", user.id).order("name"),
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("occurred_on", { ascending: false })
      .limit(300),
  ]);

  return (
    <AppPageShell>
      <PageHeader
        eyebrow="Ledger"
        title="Activity"
        description="Full transaction history with CSV import, categories, and recurring-pattern detection."
      />
      <ActivityPanel
        accounts={(accountsRes.data ?? []) as Account[]}
        categories={(categoriesRes.data ?? []) as Category[]}
        transactions={(txRes.data ?? []) as Transaction[]}
      />
    </AppPageShell>
  );
}
