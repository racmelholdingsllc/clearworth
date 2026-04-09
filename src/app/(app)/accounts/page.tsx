import { AccountsPanel } from "@/components/accounts/accounts-panel";
import { AppPageShell } from "@/components/layout/app-page-shell";
import { PageHeader } from "@/components/layout/page-header";
import { createClient } from "@/lib/supabase/server";
import type { Account } from "@/types/database";

export default async function AccountsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("accounts")
    .select("*")
    .eq("user_id", user.id)
    .order("name", { ascending: true });

  const accounts = (data ?? []) as Account[];

  return (
    <AppPageShell>
      <PageHeader
        eyebrow="Treasury"
        title="Financial accounts"
        description="Each account is a bucket — open one to see its transaction ledger. Balances feed net worth and cash-flow views everywhere else."
      />
      <AccountsPanel accounts={accounts} />
    </AppPageShell>
  );
}
