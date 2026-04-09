import { Building2, Car, CreditCard, Gauge, TrendingUp, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AdvisorInsightsSection } from "@/components/dashboard/advisor-insights-section";
import { DashboardOnboarding } from "@/components/dashboard/dashboard-onboarding";
import { AppPageShell } from "@/components/layout/app-page-shell";
import { CashFlowKpiCard } from "@/components/dashboard/cash-flow-kpi-card";
import { DashboardHero } from "@/components/dashboard/dashboard-hero";
import { DebtPayoffOutlookCard } from "@/components/dashboard/debt-payoff-outlook-card";
import { KpiStatCard } from "@/components/dashboard/kpi-stat-card";
import { NetWorthTrajectoryClient } from "@/components/dashboard/net-worth-trajectory-client";
import { RefreshInsightsButton } from "@/components/dashboard/refresh-insights-button";
import { SeedDemoButton } from "@/components/dashboard/seed-demo-button";
import { CashFlowTeaserCard } from "@/components/dashboard/cash-flow-teaser-card";
import { UpcomingBillsCard } from "@/components/dashboard/upcoming-bills-card";
import { formatMoney } from "@/lib/format";
import {
  buildDashboardHeroSummary,
  netWorthTrendStatLabel,
} from "@/lib/dashboard/hero-copy";
import { estimateMonthlyCashFlowFromRules } from "@/lib/finance/cash-flow-monthly-estimate";
import { computeNetWorthBreakdown } from "@/lib/finance/net-worth";
import { createClient } from "@/lib/supabase/server";
import type { Account, Asset, CashFlowRule, Debt, NetWorthSnapshot, Transaction } from "@/types/database";

function startOfMonth(d = new Date()): string {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString().slice(0, 10);
}

function cashTotal(accounts: Account[]): number {
  return accounts
    .filter((a) => a.type === "checking" || a.type === "savings")
    .reduce((s, a) => s + a.balance_cents, 0);
}

function monthFlow(transactions: Transaction[], start: string) {
  let inflow = 0;
  let outflow = 0;
  for (const t of transactions) {
    if (t.occurred_on < start) continue;
    if (t.amount_cents > 0) inflow += t.amount_cents;
    else outflow += -t.amount_cents;
  }
  return { inflow, outflow };
}

function netWorthSnapshotContext(sorted: NetWorthSnapshot[]): string | undefined {
  if (sorted.length < 2) return "Add month-end snapshots in Worth Tracker to see momentum.";
  const latest = sorted[sorted.length - 1]!;
  const prior = sorted[sorted.length - 2]!;
  const d = latest.net_worth_cents - prior.net_worth_cents;
  if (d === 0) return "Flat vs your prior snapshot.";
  if (d > 0) return `Up ${formatMoney(d)} vs prior snapshot.`;
  return `Down ${formatMoney(-d)} vs prior snapshot.`;
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [accountsRes, debtsRes, txRes, billsRes, snapshotsRes, insightsRes, cfRulesRes, assetsRes] =
    await Promise.all([
      supabase.from("accounts").select("*").eq("user_id", user.id),
      supabase.from("debts").select("*").eq("user_id", user.id),
      supabase
        .from("transactions")
        .select("*")
        .eq("user_id", user.id)
        .order("occurred_on", { ascending: false })
        .limit(500),
      supabase
        .from("bills")
        .select("id, name, amount_cents, due_date")
        .eq("user_id", user.id)
        .gte("due_date", new Date().toISOString().slice(0, 10))
        .order("due_date", { ascending: true })
        .limit(8),
      supabase
        .from("net_worth_snapshots")
        .select("*")
        .eq("user_id", user.id)
        .order("snapshot_month", { ascending: true })
        .limit(24),
      supabase
        .from("ai_insights")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(6),
      supabase.from("cash_flow_rules").select("*").eq("user_id", user.id),
      supabase.from("assets").select("*").eq("user_id", user.id),
    ]);

  const accounts = (accountsRes.data ?? []) as Account[];
  const debts = (debtsRes.data ?? []) as Debt[];
  const transactions = (txRes.data ?? []) as Transaction[];
  const bills = billsRes.data ?? [];
  const snapshotsRaw = (snapshotsRes.data ?? []) as NetWorthSnapshot[];
  const insights = insightsRes.data ?? [];
  const cfRules = (cfRulesRes.data ?? []) as CashFlowRule[];
  const assetRows = (assetsRes.data ?? []) as Asset[];

  const snapshots = [...snapshotsRaw].sort((a, b) => a.snapshot_month.localeCompare(b.snapshot_month));

  const nw = computeNetWorthBreakdown(accounts, debts, assetRows);
  const net = nw.netWorthCents;
  const liabilities = nw.totalLiabilitiesCents;
  const cash = cashTotal(accounts);
  const cashFlowRuleCount = cfRules.filter((r) => r.is_active).length;
  const monthlyModel = estimateMonthlyCashFlowFromRules(cfRules);
  const modeledFreeCash = monthlyModel.incomeCents - monthlyModel.outflowCents;
  const sm = startOfMonth();
  const flow = monthFlow(transactions, sm);

  const chartData = snapshots.map((s) => ({
    month: s.snapshot_month,
    netWorthCents: s.net_worth_cents,
  }));

  const empty = accounts.length === 0 && debts.length === 0;

  const summaryLine = buildDashboardHeroSummary({ snapshots, flow });
  const trendLabel = netWorthTrendStatLabel(snapshots);
  const updatedLabel = new Date().toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <AppPageShell>
      <div className="flex flex-col gap-10 md:gap-12">
        <DashboardHero
          title="Command Center"
          subtitle="Your financial position at a glance."
          summaryLine={summaryLine}
          updatedLabel={updatedLabel}
          syncBadge={
            empty ? (
              <Badge variant="outline" className="text-muted-foreground font-normal">
                Awaiting data
              </Badge>
            ) : undefined
          }
          utility={
            <>
              <RefreshInsightsButton />
              {empty ? <SeedDemoButton /> : null}
            </>
          }
        />

        {empty ? <DashboardOnboarding /> : null}

        <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiStatCard
            label="Net worth"
            value={formatMoney(net)}
            context={netWorthSnapshotContext(snapshots)}
            icon={TrendingUp}
            sentiment={net >= 0 ? "positive" : "negative"}
          />
          <KpiStatCard
            label="Liquid cash"
            value={formatMoney(cash)}
            context="Checking and savings only — your near-term optionality."
            icon={Wallet}
            sentiment={cash > 0 ? "positive" : "neutral"}
          />
          <KpiStatCard
            label="Total debt"
            value={formatMoney(liabilities)}
            context="Principal balances on linked liabilities."
            icon={CreditCard}
            sentiment="negative"
          />
          <CashFlowKpiCard inflow={flow.inflow} outflow={flow.outflow} />
        </section>

        {!empty ? (
          <section aria-label="Equity and modeled cash flow" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiStatCard
              label="Home equity (est.)"
              value={nw.homeEquityCents != null ? formatMoney(nw.homeEquityCents) : "—"}
              context="Residence value − mortgage balance (Worth Tracker assets)."
              icon={Building2}
              sentiment="neutral"
            />
            <KpiStatCard
              label="Vehicle equity (est.)"
              value={formatMoney(nw.vehicleEquityCents)}
              context="Vehicle values − linked auto loans."
              icon={Car}
              sentiment={nw.vehicleEquityCents >= 0 ? "positive" : "negative"}
            />
            <KpiStatCard
              label="Modeled monthly income"
              value={formatMoney(monthlyModel.incomeCents)}
              context="From active Cash Flow rules (rough annualization)."
              icon={TrendingUp}
              sentiment="positive"
            />
            <KpiStatCard
              label="Modeled free cash flow"
              value={formatMoney(modeledFreeCash, { signDisplay: "always" })}
              context="Modeled income − bills & transfers from rules (not bank truth)."
              icon={Gauge}
              sentiment={modeledFreeCash >= 0 ? "positive" : "negative"}
            />
          </section>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
          <div className="space-y-6 lg:col-span-2">
            <NetWorthTrajectoryClient data={chartData} trendLabel={trendLabel} />
          </div>
          <div className="flex flex-col gap-6 lg:col-span-1">
            <UpcomingBillsCard bills={bills} />
            <CashFlowTeaserCard ruleCount={cashFlowRuleCount} />
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
          <DebtPayoffOutlookCard debts={debts} />
          <AdvisorInsightsSection insights={insights} />
        </div>
      </div>
    </AppPageShell>
  );
}
