"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CreditCard,
  Landmark,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  deleteCashFlowRule,
  syncCashFlowOccurrencesForUser,
  toggleCashFlowRuleActive,
} from "@/actions/cash-flow";
import type { AccountProjection, CashPressureWarning } from "@/lib/cash-flow/forecast";
import type {
  Account,
  CashFlowExpectedEffect,
  CashFlowEventType,
  CashFlowRule,
  CashFlowRuleSplit,
  Category,
  Debt,
} from "@/types/database";
import { formatMoney } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { PageHeader } from "@/components/layout/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CashFlowRuleDialog } from "@/components/cash-flow/cash-flow-rule-dialog";

const EVENT_LABELS: Record<CashFlowEventType, string> = {
  income: "Income",
  bill: "Bill",
  transfer: "Transfer",
  planned_spend: "Planned spend",
};

const FREQ_SHORT: Record<string, string> = {
  weekly: "Weekly",
  biweekly: "Biweekly",
  semimonthly: "2× / mo",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
  custom: "Custom",
};

export type RuleWithSplits = CashFlowRule & { splits: CashFlowRuleSplit[] };

export type UpcomingRow = {
  id: string;
  scheduled_date: string;
  expected_amount_cents: number;
  rule_id: string;
  rule_name: string;
  event_type: CashFlowEventType;
  autopay: boolean;
  effects: CashFlowExpectedEffect[];
};

function liquidAggregate(accounts: Account[], projections: AccountProjection[]) {
  const liquidIds = new Set(
    accounts.filter((a) => a.type === "checking" || a.type === "savings").map((a) => a.id)
  );
  let cur = 0;
  let p7 = 0;
  let p14 = 0;
  let pm = 0;
  for (const p of projections) {
    if (!liquidIds.has(p.accountId)) continue;
    cur += p.currentCents;
    p7 += p.projected7Cents;
    p14 += p.projected14Cents;
    pm += p.projectedMonthEndCents;
  }
  return { cur, p7, p14, pm };
}

function UpcomingList({
  title,
  rows,
  tone,
}: {
  title: string;
  rows: UpcomingRow[];
  tone: "income" | "out" | "neutral";
}) {
  if (rows.length === 0) {
    return (
      <Card className="border-border/60 shadow-none ring-1 ring-border/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>Nothing scheduled in this window.</CardDescription>
        </CardHeader>
      </Card>
    );
  }
  const color =
    tone === "income"
      ? "text-emerald-600 dark:text-chart-1"
      : tone === "out"
        ? "text-rose-600 dark:text-chart-3"
        : "text-foreground";
  return (
    <Card className="border-border/60 shadow-none ring-1 ring-border/40">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>Next scheduled items</CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        <ul className="space-y-2">
          {rows.slice(0, 6).map((r) => (
            <li
              key={r.id}
              className="border-border/50 flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-0"
            >
              <div>
                <p className="text-sm font-medium">{r.rule_name}</p>
                <p className="text-muted-foreground text-xs tabular-nums">
                  {r.scheduled_date}
                  {r.autopay ? (
                    <Badge variant="secondary" className="ml-2 text-[10px]">
                      Autopay
                    </Badge>
                  ) : null}
                </p>
              </div>
              <span className={`font-sans text-sm font-semibold tabular-nums ${color}`}>
                {tone === "income" ? "+" : tone === "out" ? "−" : ""}
                {formatMoney(r.expected_amount_cents)}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export function CashFlowClient({
  accounts,
  debts,
  categories,
  rules,
  upcoming,
  forecast,
  monthly,
  todayIso,
}: {
  accounts: Account[];
  debts: Debt[];
  categories: Category[];
  rules: RuleWithSplits[];
  upcoming: UpcomingRow[];
  forecast: {
    byAccount: AccountProjection[];
    lowBalanceWarnings: unknown[];
    cashPressure: CashPressureWarning[];
  };
  monthly: { income: number; bill: number; transfer: number; planned_spend: number };
  todayIso: string;
}) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pending, start] = useTransition();

  const liquid = useMemo(
    () => liquidAggregate(accounts, forecast.byAccount),
    [accounts, forecast.byAccount]
  );

  const incomeUp = useMemo(() => upcoming.filter((u) => u.event_type === "income"), [upcoming]);
  const billUp = useMemo(
    () => upcoming.filter((u) => u.event_type === "bill" || u.event_type === "planned_spend"),
    [upcoming]
  );
  const xferUp = useMemo(() => upcoming.filter((u) => u.event_type === "transfer"), [upcoming]);

  const pressureDeduped = useMemo(() => {
    const seen = new Set<string>();
    const out: CashPressureWarning[] = [];
    for (const p of forecast.cashPressure) {
      const k = `${p.accountId ?? ""}-${p.horizon}-${p.kind}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(p);
    }
    return out.slice(0, 6);
  }, [forecast.cashPressure]);

  function onSync() {
    start(async () => {
      const res = await syncCashFlowOccurrencesForUser();
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Schedule refreshed (${res.inserted ?? 0} upcoming items)`);
      router.refresh();
    });
  }

  function onDeleteRule(id: string, name: string) {
    if (!window.confirm(`Delete rule “${name}”? Future scheduled items will be removed.`)) return;
    start(async () => {
      const res = await deleteCashFlowRule(id);
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Rule deleted");
      router.refresh();
    });
  }

  function onToggleActive(id: string, next: boolean) {
    start(async () => {
      const res = await toggleCashFlowRuleActive(id, next);
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      router.refresh();
    });
  }

  const empty = rules.length === 0;

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Forecasting"
        title="Cash Flow"
        description="Recurring income, bills, transfers, and planned spending — projected against your real balances for Command Center and Advisor."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" disabled={pending} onClick={onSync}>
              <RefreshCw className="size-3.5" />
              Refresh schedule
            </Button>
            <Button size="sm" className="gap-1.5" onClick={() => setDialogOpen(true)}>
              <Plus className="size-3.5" />
              New rule
            </Button>
          </div>
        }
      />

      <CashFlowRuleDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        accounts={accounts}
        debts={debts}
        categories={categories}
        todayIso={todayIso}
      />

      {empty ? (
        <Card className="border-primary/20 from-primary/6 via-card to-chart-1/8 border-dashed bg-gradient-to-br shadow-none ring-1 ring-primary/15">
          <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="bg-primary/12 text-primary flex size-12 shrink-0 items-center justify-center rounded-2xl">
              <Sparkles className="size-6" strokeWidth={1.5} aria-hidden />
            </div>
            <div className="space-y-2">
              <CardTitle className="font-heading text-lg">Model your future cash flow</CardTitle>
              <CardDescription className="max-w-2xl text-[13px] leading-relaxed">
                Add recurring income (with optional paycheck splits), bills tied to liabilities, transfers between
                accounts, and planned spending. ClearWorth projects balances at 7 days, 14 days, and month-end —
                and surfaces pressure before it hits your accounts.
              </CardDescription>
              <ul className="text-muted-foreground mt-3 space-y-2 text-sm">
                <li className="flex gap-2">
                  <Landmark className="text-primary mt-0.5 size-4 shrink-0" />
                  <span>Link accounts first so projections start from real balances.</span>
                </li>
                <li className="flex gap-2">
                  <CreditCard className="text-chart-3 mt-0.5 size-4 shrink-0" />
                  <span>Connect bills to debts to reflect paydown in forecasts and advisor context.</span>
                </li>
                <li className="flex gap-2">
                  <Wallet className="text-chart-1 mt-0.5 size-4 shrink-0" />
                  <span>Use splits for fixed + percentage routing; remainder lands in your main deposit account.</span>
                </li>
              </ul>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button asChild variant="secondary" size="sm" className="gap-1 rounded-xl">
                  <Link href="/accounts">
                    Accounts
                    <ArrowRight className="size-3.5 opacity-70" />
                  </Link>
                </Button>
                <Button size="sm" className="gap-1 rounded-xl" onClick={() => setDialogOpen(true)}>
                  Create your first rule
                  <CalendarClock className="size-3.5 opacity-90" />
                </Button>
              </div>
            </div>
          </CardHeader>
        </Card>
      ) : null}

      <section aria-label="Liquid cash projections" className="grid gap-4 md:grid-cols-3">
        <Card className="cw-card-hover border-border/60 shadow-none ring-1 ring-border/45">
          <CardHeader className="pb-2">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wide">
              Liquid · 7 days
            </CardDescription>
            <CardTitle className="font-sans text-2xl font-bold tabular-nums">
              {formatMoney(liquid.p7)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            Checking + savings, including scheduled flows through {todayIso} → +7d.
          </CardContent>
        </Card>
        <Card className="cw-card-hover border-border/60 shadow-none ring-1 ring-border/45">
          <CardHeader className="pb-2">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wide">
              Liquid · 14 days
            </CardDescription>
            <CardTitle className="font-sans text-2xl font-bold tabular-nums">
              {formatMoney(liquid.p14)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">Mid-horizon cushion signal.</CardContent>
        </Card>
        <Card className="cw-card-hover border-border/60 shadow-none ring-1 ring-border/45">
          <CardHeader className="pb-2">
            <CardDescription className="text-[11px] font-semibold uppercase tracking-wide">
              Liquid · month end
            </CardDescription>
            <CardTitle className="font-sans text-2xl font-bold tabular-nums">
              {formatMoney(liquid.pm)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-xs">
            Today: {formatMoney(liquid.cur)} combined liquid starting point.
          </CardContent>
        </Card>
      </section>

      {pressureDeduped.length > 0 ? (
        <section aria-label="Cash pressure warnings" className="space-y-3">
          <h2 className="font-heading text-lg font-semibold tracking-tight">Cash pressure</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {pressureDeduped.map((p, i) => (
              <div
                key={`${p.message}-${i}`}
                className="border-amber-500/35 bg-amber-500/8 flex gap-3 rounded-2xl border p-4 dark:border-amber-400/25 dark:bg-amber-500/10"
              >
                <AlertTriangle className="text-amber-600 dark:text-amber-400 mt-0.5 size-5 shrink-0" />
                <p className="text-sm leading-relaxed">{p.message}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section aria-label="This month recurring summary" className="space-y-3">
        <h2 className="font-heading text-lg font-semibold tracking-tight">This month · scheduled recurring</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-border/60 shadow-none ring-1 ring-border/40">
            <CardHeader className="pb-1">
              <CardDescription>Income</CardDescription>
              <CardTitle className="text-chart-1 text-lg tabular-nums">
                +{formatMoney(monthly.income)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-border/60 shadow-none ring-1 ring-border/40">
            <CardHeader className="pb-1">
              <CardDescription>Bills & planned</CardDescription>
              <CardTitle className="text-chart-3 text-lg tabular-nums">
                −{formatMoney(monthly.bill + monthly.planned_spend)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-border/60 shadow-none ring-1 ring-border/40">
            <CardHeader className="pb-1">
              <CardDescription>Transfers</CardDescription>
              <CardTitle className="text-lg tabular-nums">{formatMoney(monthly.transfer)}</CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-border/60 shadow-none ring-1 ring-border/40">
            <CardHeader className="pb-1">
              <CardDescription>Net (in − out excl. internal xfer)</CardDescription>
              <CardTitle className="text-lg tabular-nums">
                {formatMoney(monthly.income - monthly.bill - monthly.planned_spend, {
                  signDisplay: "always",
                })}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      </section>

      <section aria-label="Upcoming" className="space-y-3">
        <h2 className="font-heading text-lg font-semibold tracking-tight">Upcoming</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          <UpcomingList title="Income" rows={incomeUp} tone="income" />
          <UpcomingList title="Bills & planned spend" rows={billUp} tone="out" />
          <UpcomingList title="Transfers" rows={xferUp} tone="neutral" />
        </div>
      </section>

      <section aria-label="Per-account projections" className="space-y-3">
        <h2 className="font-heading text-lg font-semibold tracking-tight">Projected balances by account</h2>
        <Card className="border-border/60 overflow-hidden shadow-none ring-1 ring-border/40">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead className="text-right">Current</TableHead>
                <TableHead className="text-right">+7d</TableHead>
                <TableHead className="text-right">+14d</TableHead>
                <TableHead className="text-right">Month end</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {forecast.byAccount.map((p) => (
                <TableRow key={p.accountId}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(p.currentCents)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(p.projected7Cents)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(p.projected14Cents)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(p.projectedMonthEndCents)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </section>

      <section aria-label="Rules" className="space-y-3">
        <h2 className="font-heading text-lg font-semibold tracking-tight">Recurring rules</h2>
        {rules.length === 0 ? (
          <p className="text-muted-foreground text-sm">No rules yet.</p>
        ) : (
          <Card className="border-border/60 overflow-hidden shadow-none ring-1 ring-border/40">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rule</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Frequency</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead className="w-[52px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((r) => (
                  <TableRow key={r.id} className={!r.is_active ? "opacity-60" : undefined}>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium">{r.name}</span>
                        <span className="text-muted-foreground flex flex-wrap gap-1 text-xs">
                          {r.autopay ? <Badge variant="outline">Autopay</Badge> : null}
                          {r.splits.length > 0 ? (
                            <Badge variant="secondary">{r.splits.length} splits</Badge>
                          ) : null}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{EVENT_LABELS[r.event_type]}</TableCell>
                    <TableCell className="text-sm">{FREQ_SHORT[r.frequency] ?? r.frequency}</TableCell>
                    <TableCell className="text-right text-sm tabular-nums">
                      {formatMoney(r.amount_cents)}
                    </TableCell>
                    <TableCell>
                      <Checkbox
                        checked={r.is_active}
                        onCheckedChange={(c) => onToggleActive(r.id, c === true)}
                        aria-label={`Active ${r.name}`}
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-destructive"
                        aria-label={`Delete ${r.name}`}
                        onClick={() => onDeleteRule(r.id, r.name)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </section>
    </div>
  );
}
