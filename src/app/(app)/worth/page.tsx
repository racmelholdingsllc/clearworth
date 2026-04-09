import { AccountAllocationDonut } from "@/components/charts/account-allocation-donut";
import { NetWorthTrendChart } from "@/components/dashboard/net-worth-trend-chart";
import { AppPageShell } from "@/components/layout/app-page-shell";
import { PageHeader } from "@/components/layout/page-header";
import { AssetsPanel } from "@/components/worth/assets-panel";
import { AccountBreakdownChart } from "@/components/worth/account-breakdown-chart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/format";
import { computeNetWorthBreakdown } from "@/lib/finance/net-worth";
import { createClient } from "@/lib/supabase/server";
import type { Account, Asset, Debt, NetWorthSnapshot } from "@/types/database";

const cardChrome = "shadow-none transition-shadow duration-200 hover:shadow-md";

export default async function WorthPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [accountsRes, snapshotsRes, debtsRes, assetsRes] = await Promise.all([
    supabase.from("accounts").select("*").eq("user_id", user.id).order("name"),
    supabase
      .from("net_worth_snapshots")
      .select("*")
      .eq("user_id", user.id)
      .order("snapshot_month", { ascending: true })
      .limit(36),
    supabase.from("debts").select("*").eq("user_id", user.id),
    supabase.from("assets").select("*").eq("user_id", user.id).order("name"),
  ]);

  const accounts = (accountsRes.data ?? []) as Account[];
  const snapshots = (snapshotsRes.data ?? []) as NetWorthSnapshot[];
  const debts = (debtsRes.data ?? []) as Debt[];
  const assets = (assetsRes.data ?? []) as Asset[];

  const nw = computeNetWorthBreakdown(accounts, debts, assets);

  const chartData = snapshots.map((s) => ({
    month: s.snapshot_month,
    netWorthCents: s.net_worth_cents,
  }));

  const breakdown = accounts.map((a) => ({
    name: a.name,
    balanceCents: a.balance_cents,
  }));

  return (
    <AppPageShell maxWidth="wide">
      <PageHeader
        eyebrow="Net worth"
        title="Worth Tracker"
        description="Account balances plus separate valuations for home and vehicles. Liabilities are not netted inside those rows — home and auto equity are computed here for reporting."
      />

      <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className={cardChrome}>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground font-sans text-[11px] font-semibold uppercase tracking-wide">
              Live net worth
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-foreground font-sans text-2xl font-semibold tabular-nums tracking-tight md:text-[1.65rem]">
              {formatMoney(nw.netWorthCents)}
            </p>
            <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
              Accounts + manual asset values − all active liabilities.
            </p>
          </CardContent>
        </Card>
        <Card className={cardChrome}>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground font-sans text-[11px] font-semibold uppercase tracking-wide">
              Gross assets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-foreground font-sans text-2xl font-semibold tabular-nums tracking-tight md:text-[1.65rem]">
              {formatMoney(nw.totalAssetsCents)}
            </p>
            <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
              Deposits & investments (excl. credit card accounts) + home/vehicle estimates.
            </p>
          </CardContent>
        </Card>
        <Card className={cardChrome}>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground font-sans text-[11px] font-semibold uppercase tracking-wide">
              Liabilities
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-foreground font-sans text-2xl font-semibold tabular-nums tracking-tight md:text-[1.65rem]">
              {formatMoney(nw.totalLiabilitiesCents)}
            </p>
            <p className="text-muted-foreground mt-2 text-xs leading-relaxed">Principal on recorded debts.</p>
          </CardContent>
        </Card>
        <Card className={cardChrome}>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground font-sans text-[11px] font-semibold uppercase tracking-wide">
              Equity (reporting)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-foreground text-sm font-medium">
              Home:{" "}
              {nw.homeEquityCents != null ? formatMoney(nw.homeEquityCents) : "—"}
            </p>
            <p className="text-foreground mt-2 text-sm font-medium">
              Vehicles: {formatMoney(nw.vehicleEquityCents)}
            </p>
            <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
              Value estimates − linked loan balances. Edit under Assets below.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="mb-10">
        <Card className={`${cardChrome} overflow-hidden`}>
          <CardHeader className="border-border/40 border-b bg-muted/15">
            <CardTitle className="text-base font-semibold">Assets & valuations</CardTitle>
            <CardDescription className="text-[13px]">
              Manual updates for property and cars; optional links to liabilities and savings accounts.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <AssetsPanel assets={assets} accounts={accounts} debts={debts} />
          </CardContent>
        </Card>
      </div>

      <div className="mb-10 grid gap-6 lg:grid-cols-2">
        <Card className={`${cardChrome} overflow-hidden`}>
          <CardHeader className="border-border/40 border-b bg-muted/15">
            <CardTitle className="text-base font-semibold">Net worth trend</CardTitle>
            <CardDescription className="text-[13px]">From stored monthly snapshots.</CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <NetWorthTrendChart data={chartData} />
          </CardContent>
        </Card>
        <Card className={`${cardChrome} overflow-hidden`}>
          <CardHeader className="border-border/40 border-b bg-muted/15">
            <CardTitle className="text-base font-semibold">By account</CardTitle>
            <CardDescription className="text-[13px]">
              Allocation ring and ranked bars — current balances only.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,220px)_1fr]">
              <AccountAllocationDonut accounts={accounts} />
              <AccountBreakdownChart data={breakdown} />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className={`${cardChrome} overflow-hidden`}>
        <CardHeader className="border-border/40 border-b bg-muted/15">
          <CardTitle className="text-base font-semibold">Snapshot history</CardTitle>
          <CardDescription className="text-[13px]">Most recent rows in net worth snapshots.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-border/50 hover:bg-transparent">
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Net</TableHead>
                <TableHead className="text-right">Assets</TableHead>
                <TableHead className="text-right">Liabilities</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {snapshots.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-muted-foreground h-24 text-center text-sm">
                    No snapshots yet. Demo seed creates twelve months of history.
                  </TableCell>
                </TableRow>
              ) : (
                [...snapshots].reverse().map((s) => (
                  <TableRow key={s.id} className="border-border/40">
                    <TableCell className="tabular-nums">{s.snapshot_month}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatMoney(s.net_worth_cents)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(s.assets_cents)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatMoney(s.liabilities_cents)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </AppPageShell>
  );
}
