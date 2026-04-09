import type { CashFlowFrequency, CashFlowRule } from "@/types/database";

/** Rough annualized-to-monthly factor for dashboard hints (not accounting precision). */
function frequencyToMonthlyMultiplier(rule: CashFlowRule): number {
  const f: CashFlowFrequency = rule.frequency;
  switch (f) {
    case "weekly":
      return 52 / 12;
    case "biweekly":
      return 26 / 12;
    case "semimonthly":
      return 2;
    case "monthly":
      return 1;
    case "quarterly":
      return 1 / 3;
    case "yearly":
      return 1 / 12;
    case "custom": {
      const d = rule.custom_interval_days ?? 30;
      return 30 / Math.max(1, d);
    }
    default: {
      const _exhaustive: never = f;
      return _exhaustive;
    }
  }
}

export function estimateMonthlyCashFlowFromRules(rules: CashFlowRule[]): {
  incomeCents: number;
  outflowCents: number;
} {
  let incomeCents = 0;
  let outflowCents = 0;
  const m = frequencyToMonthlyMultiplier;
  for (const r of rules) {
    if (!r.is_active) continue;
    const mult = m(r);
    const amt = Math.abs(r.amount_cents);
    switch (r.event_type) {
      case "income":
        incomeCents += Math.round(amt * mult);
        break;
      case "bill":
      case "planned_spend":
        outflowCents += Math.round(amt * mult);
        break;
      case "transfer":
        outflowCents += Math.round(amt * mult);
        break;
    }
  }
  return { incomeCents, outflowCents };
}
