import { LiabilitiesPanel } from "@/components/liabilities/liabilities-panel";
import { AppPageShell } from "@/components/layout/app-page-shell";
import { PageHeader } from "@/components/layout/page-header";
import { createClient } from "@/lib/supabase/server";
import type { Account, Debt } from "@/types/database";

export default async function LiabilitiesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [debtsRes, accountsRes] = await Promise.all([
    supabase.from("debts").select("*").eq("user_id", user.id).order("balance_cents", { ascending: false }),
    supabase.from("accounts").select("*").eq("user_id", user.id).order("name"),
  ]);

  const debts = (debtsRes.data ?? []) as Debt[];
  const accounts = (accountsRes.data ?? []) as Account[];

  return (
    <AppPageShell maxWidth="wide">
      <PageHeader
        eyebrow="Obligations"
        title="Liabilities"
        description="Balances here are separate from property and vehicle values in Worth Tracker — equity is computed at the reporting layer, not netted inside each debt row."
      />
      <LiabilitiesPanel debts={debts} accounts={accounts} />
    </AppPageShell>
  );
}
