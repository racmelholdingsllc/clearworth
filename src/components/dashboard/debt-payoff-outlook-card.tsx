"use client";

import { Landmark, TrendingDown } from "lucide-react";
import { DebtCompositionDonut } from "@/components/charts/debt-composition-donut";
import { DebtPayoffComparisonChart } from "@/components/charts/debt-payoff-comparison-chart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatMoney } from "@/lib/format";
import { simulateMultiDebtPayoff } from "@/lib/finance/debt-strategies";
import type { Debt } from "@/types/database";

const EXTRA_MONTHLY_CENTS = 500_00;

function monthsSaved(baseline: number | null, withExtra: number | null): number | null {
  if (baseline == null || withExtra == null) return null;
  if (!Number.isFinite(baseline) || !Number.isFinite(withExtra)) return null;
  return Math.max(0, baseline - withExtra);
}

function StrategyBlock({
  title,
  baselineMonths,
  extraMonths,
  extraLabel,
}: {
  title: string;
  baselineMonths: number | null;
  extraMonths: number | null;
  extraLabel: string;
}) {
  const saved = monthsSaved(baselineMonths, extraMonths);
  return (
    <div className="border-border/60 relative flex flex-col rounded-2xl border bg-muted/25 p-5">
      <p className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.12em]">{title}</p>
      <p className="text-foreground mt-3 text-2xl font-bold tabular-nums tracking-tight">
        {baselineMonths != null ? `${baselineMonths} mo` : "—"}
      </p>
      <p className="text-muted-foreground mt-1 text-xs">Payoff duration (minimums only)</p>
      <Separator className="my-4 bg-border/40" />
      <p className="text-foreground text-lg font-bold tabular-nums">
        {extraMonths != null ? `${extraMonths} mo` : "—"}
      </p>
      <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{extraLabel}</p>
      {saved != null && saved > 0 ? (
        <p className="text-primary mt-3 text-xs font-semibold">
          {saved} month{saved === 1 ? "" : "s"} saved vs minimums-only
        </p>
      ) : (
        <p className="text-muted-foreground mt-3 text-xs">Add debts with APR + minimums for a sharper model.</p>
      )}
    </div>
  );
}

export function DebtPayoffOutlookCard({ debts }: { debts: Debt[] }) {
  const snow0 = simulateMultiDebtPayoff(debts, "snowball", 0);
  const snowExtra = simulateMultiDebtPayoff(debts, "snowball", EXTRA_MONTHLY_CENTS);
  const av0 = simulateMultiDebtPayoff(debts, "avalanche", 0);
  const avExtra = simulateMultiDebtPayoff(debts, "avalanche", EXTRA_MONTHLY_CENTS);

  return (
    <Card className="rounded-2xl shadow-sm transition-shadow duration-200 hover:shadow-md">
      <CardHeader className="space-y-3 border-b border-border/40 bg-muted/15 pb-5">
        <div className="flex items-start gap-3">
          <span className="bg-primary/12 text-primary mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl">
            <Landmark className="size-5" strokeWidth={1.75} aria-hidden />
          </span>
          <div className="space-y-1">
            <CardTitle className="font-heading text-base font-semibold tracking-tight md:text-lg">
              Debt payoff outlook
            </CardTitle>
            <CardDescription className="text-[13px] leading-relaxed">
              Composition ring plus timeline bars compare snowball vs avalanche with {formatMoney(EXTRA_MONTHLY_CENTS)}{" "}
              / mo on top of minimums. Full schedules live under Liabilities.
            </CardDescription>
          </div>
        </div>
        <div className="text-muted-foreground flex items-center gap-2 text-xs">
          <TrendingDown className="size-3.5 shrink-0" aria-hidden />
          <span>Shorter bars = faster debt-free; avalanche often wins on interest when APRs differ.</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        {debts.length === 0 ? (
          <div className="text-muted-foreground rounded-2xl border border-dashed border-border/50 bg-muted/15 px-4 py-12 text-center text-sm leading-relaxed">
            Add liabilities with balances, APRs, and minimums to see composition, payoff bars, and months saved with
            extra payments.
          </div>
        ) : (
          <>
            <div className="grid items-center gap-8 lg:grid-cols-2">
              <div>
                <p className="text-muted-foreground mb-3 text-center text-[11px] font-semibold uppercase tracking-widest">
                  Balance mix
                </p>
                <DebtCompositionDonut debts={debts} />
              </div>
              <div>
                <p className="text-muted-foreground mb-2 text-[11px] font-semibold uppercase tracking-widest">
                  Months to debt-free
                </p>
                <DebtPayoffComparisonChart
                  snowMin={snow0.months}
                  snowExtra={snowExtra.months}
                  avMin={av0.months}
                  avExtra={avExtra.months}
                  hasDebts
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <StrategyBlock
                title="Snowball"
                baselineMonths={snow0.months}
                extraMonths={snowExtra.months}
                extraLabel={`With ${formatMoney(EXTRA_MONTHLY_CENTS)} extra / mo (after minimums)`}
              />
              <StrategyBlock
                title="Avalanche"
                baselineMonths={av0.months}
                extraMonths={avExtra.months}
                extraLabel={`With ${formatMoney(EXTRA_MONTHLY_CENTS)} extra / mo (after minimums)`}
              />
            </div>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Simulation uses revolving-style monthly interest. Mortgages and installment loans may differ — open any
              liability for amortization tables and maturity-aware hints.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
