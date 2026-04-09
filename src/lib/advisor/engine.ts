import type { Account, Debt, Transaction } from "@/types/database";
import { formatMoney } from "@/lib/format";

export type GeneratedInsight = {
  insight_type: string;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
};

function sumBalances(accounts: Account[]): number {
  return accounts.reduce((s, a) => s + a.balance_cents, 0);
}

function sumDebts(debts: Debt[]): number {
  return debts.reduce((s, d) => s + d.balance_cents, 0);
}

function windowTotals(transactions: Transaction[], days: number): {
  inflow: number;
  outflow: number;
} {
  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - days);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  let inflow = 0;
  let outflow = 0;
  for (const t of transactions) {
    if (t.occurred_on < cutoffStr) continue;
    if (t.amount_cents > 0) inflow += t.amount_cents;
    else outflow += -t.amount_cents;
  }
  return { inflow, outflow };
}

export function buildDeterministicInsights(input: {
  accounts: Account[];
  debts: Debt[];
  transactions: Transaction[];
  /** Scheduled bills + planned spend in the next 14 days (cash flow module), cents */
  cashFlowScheduledOutflows14dCents?: number;
}): GeneratedInsight[] {
  const insights: GeneratedInsight[] = [];
  const cashLike = input.accounts.filter((a) =>
    ["checking", "savings"].includes(a.type)
  );
  const cash = sumBalances(cashLike);
  const investments = sumBalances(
    input.accounts.filter((a) => ["investment", "retirement", "crypto"].includes(a.type))
  );
  const liabilities = sumDebts(input.debts);
  const net = sumBalances(input.accounts) - liabilities;

  const scheduled14 = input.cashFlowScheduledOutflows14dCents ?? 0;
  if (cash > 0 && scheduled14 > 0) {
    const ratio14 = scheduled14 / cash;
    if (ratio14 > 0.45) {
      insights.push({
        insight_type: "cash_flow_forecast",
        title: "Heavy scheduled outflows in the next two weeks",
        body: `Based on your Cash Flow rules, roughly ${formatMoney(scheduled14)} is slated to leave liquid accounts in the next 14 days — about ${(ratio14 * 100).toFixed(0)}% of current checking + savings (${formatMoney(cash)}). Review timing on the Cash Flow page and consider shifting a transfer or building a one-week buffer.`,
        metadata: { scheduled14, cash, ratio14 },
      });
    }
  }

  const minPay = input.debts.reduce((s, d) => s + d.minimum_payment_cents, 0);
  if (cash > 0 && minPay > 0) {
    const ratio = minPay / cash;
    if (ratio > 0.35) {
      insights.push({
        insight_type: "cashflow",
        title: "Minimum debt payments are heavy versus cash",
        body: `Across your linked debts, minimum payments total ${formatMoney(minPay)} while liquid cash (checking + savings) is ${formatMoney(cash)} — about ${(ratio * 100).toFixed(0)}% of cash per month if all minimums were due at once. Consider consolidating the highest-APR line first or building a 1-month minimum-payment buffer before aggressive investing.`,
        metadata: { minPay, cash, ratio },
      });
    }
  }

  const w30 = windowTotals(input.transactions, 30);
  const w60prior = (() => {
    const end = new Date();
    end.setUTCDate(end.getUTCDate() - 30);
    const start = new Date();
    start.setUTCDate(start.getUTCDate() - 60);
    const startStr = start.toISOString().slice(0, 10);
    const endStr = end.toISOString().slice(0, 10);
    let inflow = 0;
    let outflow = 0;
    for (const t of input.transactions) {
      if (t.occurred_on < startStr || t.occurred_on >= endStr) continue;
      if (t.amount_cents > 0) inflow += t.amount_cents;
      else outflow += -t.amount_cents;
    }
    return { inflow, outflow };
  })();

  if (w30.outflow > 0 && w60prior.outflow > 0) {
    const delta = (w30.outflow - w60prior.outflow) / w60prior.outflow;
    if (delta > 0.12) {
      insights.push({
        insight_type: "spending",
        title: "Spending accelerated vs the prior 30 days",
        body: `Outflows in the last 30 days were ${formatMoney(w30.outflow)} vs ${formatMoney(w60prior.outflow)} in the previous window — roughly ${(delta * 100).toFixed(0)}% higher. Inflows were ${formatMoney(w30.inflow)} vs ${formatMoney(w60prior.inflow)}. Review the top merchants in Activity and tag them to see what drove the change.`,
        metadata: { w30, w60prior, delta },
      });
    }
  }

  const highApr = [...input.debts].sort(
    (a, b) => b.interest_rate_apr - a.interest_rate_apr
  )[0];
  if (highApr && highApr.interest_rate_apr >= 15 && highApr.balance_cents > 5_000_00) {
    insights.push({
      insight_type: "debt",
      title: `Prioritize "${highApr.name}" (${highApr.interest_rate_apr.toFixed(2)}% APR)`,
      body: `Balance ${formatMoney(highApr.balance_cents)} at ${highApr.interest_rate_apr.toFixed(2)}% costs roughly ${formatMoney(
        Math.round(highApr.balance_cents * (highApr.interest_rate_apr / 100 / 12))
      )} per month in interest alone before principal. Avalanche strategy: keep minimums elsewhere and route extra payments here until this APR band is cleared.`,
      metadata: { debtId: highApr.id, apr: highApr.interest_rate_apr },
    });
  }

  if (net > 0 && investments > 0 && liabilities > 0) {
    const leverage = liabilities / Math.max(1, investments + cash);
    if (leverage > 0.5) {
      insights.push({
        insight_type: "net_worth",
        title: "Leverage vs investable assets",
        body: `Net worth is ${formatMoney(net)} with ${formatMoney(liabilities)} in debt against roughly ${formatMoney(investments + cash)} in assets. Your debt is about ${(leverage * 100).toFixed(0)}% of investable + cash — worth modeling a split between retirement contributions and extra principal on debts above ~6–8% APR in the Liabilities planner.`,
        metadata: { net, liabilities, investable: investments + cash, leverage },
      });
    }
  }

  const weekStart = new Date();
  weekStart.setUTCDate(weekStart.getUTCDate() - 7);
  const weekStr = weekStart.toISOString().slice(0, 10);
  let weekOut = 0;
  let weekIn = 0;
  for (const t of input.transactions) {
    if (t.occurred_on < weekStr) continue;
    if (t.amount_cents > 0) weekIn += t.amount_cents;
    else weekOut += -t.amount_cents;
  }
  if (input.transactions.length > 0) {
    insights.push({
      insight_type: "weekly_summary",
      title: "Last 7 days cash movement",
      body: `Inflows ${formatMoney(weekIn)} vs outflows ${formatMoney(weekOut)}. Net ${formatMoney(weekIn - weekOut)}. Current net worth (accounts − debts): ${formatMoney(net)}.`,
      metadata: { weekIn, weekOut, net },
    });
  }

  return insights;
}
