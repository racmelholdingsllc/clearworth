import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Landmark } from "lucide-react";
import { AccountTransactionsPanel } from "@/components/accounts/account-transactions-panel";
import { AppPageShell } from "@/components/layout/app-page-shell";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Account, Category, Transaction } from "@/types/database";

const TYPE_LABELS: Record<string, string> = {
  checking: "Checking",
  savings: "Savings",
  investment: "Investment",
  retirement: "Retirement",
  crypto: "Crypto",
  other: "Other",
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function AccountBucketPage({
  params,
}: {
  params: Promise<{ accountId: string }>;
}) {
  const { accountId } = await params;
  if (!UUID_RE.test(accountId)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [accountRes, txRes, allAccountsRes, categoriesRes] = await Promise.all([
    supabase.from("accounts").select("*").eq("id", accountId).eq("user_id", user.id).maybeSingle(),
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .eq("account_id", accountId)
      .order("occurred_on", { ascending: false })
      .limit(500),
    supabase.from("accounts").select("*").eq("user_id", user.id).order("name"),
    supabase.from("categories").select("*").eq("user_id", user.id).order("name"),
  ]);

  if (!accountRes.data) notFound();

  const account = accountRes.data as Account;
  const transactions = (txRes.data ?? []) as Transaction[];
  const allAccounts = (allAccountsRes.data ?? []) as Account[];
  const categories = (categoriesRes.data ?? []) as Category[];

  return (
    <AppPageShell>
      <Button variant="ghost" size="sm" className="text-muted-foreground mb-6 -ml-2 gap-1.5" asChild>
        <Link href="/accounts">
          <ArrowLeft className="size-4" />
          All accounts
        </Link>
      </Button>

      <div className="cw-card mb-8 p-5 md:p-7">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-4">
            <div className="bg-primary/12 text-primary flex size-12 shrink-0 items-center justify-center rounded-2xl shadow-sm">
              <Landmark className="size-6" strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-primary text-[11px] font-semibold uppercase tracking-[0.12em]">Account bucket</p>
              <h1 className="font-heading text-foreground mt-1 text-[1.65rem] font-semibold tracking-tight md:text-[1.85rem]">
                {account.name}
              </h1>
              <p className="text-muted-foreground mt-1.5 text-sm">
                {account.institution ? `${account.institution} · ` : null}
                {TYPE_LABELS[account.type] ?? account.type}
              </p>
            </div>
          </div>
          <div className="border-border/40 rounded-xl border bg-background/60 px-4 py-3 text-left sm:text-right">
            <p className="text-muted-foreground text-[11px] font-semibold uppercase tracking-wide">Balance</p>
            <p className="text-foreground mt-1 text-2xl font-semibold tabular-nums tracking-tight">
              {formatMoney(account.balance_cents)}
            </p>
          </div>
        </div>
        <p className="text-muted-foreground mt-6 max-w-2xl text-sm leading-relaxed">
          This bucket holds every transaction linked to this account. Edits here stay in this bucket unless you use
          Activity to move across accounts.
        </p>
      </div>

      <AccountTransactionsPanel
        account={account}
        transactions={transactions}
        allAccounts={allAccounts}
        categories={categories}
      />
    </AppPageShell>
  );
}
