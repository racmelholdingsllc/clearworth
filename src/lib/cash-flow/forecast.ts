import type { Account, CashFlowExpectedEffect } from "@/types/database";
import { compareIsoDate } from "./dates";

export type AccountProjection = {
  accountId: string;
  name: string;
  currentCents: number;
  projected7Cents: number;
  projected14Cents: number;
  projectedMonthEndCents: number;
};

export type LowBalanceWarning = {
  accountId: string;
  accountName: string;
  horizon: "7d" | "14d" | "month_end";
  projectedCents: number;
  thresholdCents: number;
};

export type CashPressureWarning = {
  kind: "low_cash" | "negative_cash";
  message: string;
  accountId?: string;
  horizon: "7d" | "14d" | "month_end";
  projectedCents: number;
};

function isEffect(x: unknown): x is CashFlowExpectedEffect {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  if (o.type === "account") {
    return typeof o.id === "string" && typeof o.delta_cents === "number";
  }
  if (o.type === "debt") {
    return typeof o.id === "string" && typeof o.delta_cents === "number";
  }
  return false;
}

export function parseExpectedEffects(raw: unknown): CashFlowExpectedEffect[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isEffect);
}

function applyEffectsToAccounts(
  balances: Map<string, number>,
  effects: CashFlowExpectedEffect[]
) {
  for (const e of effects) {
    if (e.type !== "account") continue;
    balances.set(e.id, (balances.get(e.id) ?? 0) + e.delta_cents);
  }
}

export function buildForecastMaps(input: {
  accounts: Account[];
  occurrences: { scheduled_date: string; expected_effects: unknown; status: string }[];
  todayIso: string;
  horizonIso: string;
}): Map<string, number> {
  const accountBalances = new Map<string, number>(
    input.accounts.map((a) => [a.id, a.balance_cents])
  );

  for (const occ of input.occurrences) {
    if (occ.status !== "scheduled") continue;
    if (compareIsoDate(occ.scheduled_date, input.todayIso) < 0) continue;
    if (compareIsoDate(occ.scheduled_date, input.horizonIso) > 0) continue;
    const fx = parseExpectedEffects(occ.expected_effects);
    applyEffectsToAccounts(accountBalances, fx);
  }

  return accountBalances;
}

const DEFAULT_LOW_THRESHOLD_CENTS = 500_00;

export function projectAccountBalances(input: {
  accounts: Account[];
  occurrences: { scheduled_date: string; expected_effects: unknown; status: string }[];
  todayIso: string;
  horizon7: string;
  horizon14: string;
  monthEndIso: string;
  lowThresholdCents?: number;
}): {
  byAccount: AccountProjection[];
  lowBalanceWarnings: LowBalanceWarning[];
  cashPressure: CashPressureWarning[];
} {
  const threshold = input.lowThresholdCents ?? DEFAULT_LOW_THRESHOLD_CENTS;
  const names = new Map(input.accounts.map((a) => [a.id, a.name]));

  const map7 = buildForecastMaps({
    accounts: input.accounts,
    occurrences: input.occurrences,
    todayIso: input.todayIso,
    horizonIso: input.horizon7,
  });
  const map14 = buildForecastMaps({
    accounts: input.accounts,
    occurrences: input.occurrences,
    todayIso: input.todayIso,
    horizonIso: input.horizon14,
  });
  const mapMe = buildForecastMaps({
    accounts: input.accounts,
    occurrences: input.occurrences,
    todayIso: input.todayIso,
    horizonIso: input.monthEndIso,
  });

  const byAccount: AccountProjection[] = input.accounts.map((a) => ({
    accountId: a.id,
    name: a.name,
    currentCents: a.balance_cents,
    projected7Cents: map7.get(a.id) ?? a.balance_cents,
    projected14Cents: map14.get(a.id) ?? a.balance_cents,
    projectedMonthEndCents: mapMe.get(a.id) ?? a.balance_cents,
  }));

  const lowBalanceWarnings: LowBalanceWarning[] = [];
  const cashPressure: CashPressureWarning[] = [];
  const accountById = new Map(input.accounts.map((a) => [a.id, a]));

  for (const p of byAccount) {
    const acct = accountById.get(p.accountId);
    if (!acct || (acct.type !== "checking" && acct.type !== "savings")) {
      continue;
    }
    const checks: { horizon: LowBalanceWarning["horizon"]; cents: number; label: string }[] = [
      { horizon: "7d", cents: p.projected7Cents, label: "7 days" },
      { horizon: "14d", cents: p.projected14Cents, label: "14 days" },
      { horizon: "month_end", cents: p.projectedMonthEndCents, label: "month end" },
    ];
    for (const c of checks) {
      if (c.cents < 0) {
        cashPressure.push({
          kind: "negative_cash",
          message: `"${p.name}" may go negative by ${c.label} based on scheduled cash flow.`,
          accountId: p.accountId,
          horizon: c.horizon,
          projectedCents: c.cents,
        });
      } else if (c.cents <= threshold) {
        lowBalanceWarnings.push({
          accountId: p.accountId,
          accountName: p.name,
          horizon: c.horizon,
          projectedCents: c.cents,
          thresholdCents: threshold,
        });
        cashPressure.push({
          kind: "low_cash",
          message: `"${p.name}" may dip near your ${(threshold / 100).toFixed(0)} buffer by ${c.label}.`,
          accountId: p.accountId,
          horizon: c.horizon,
          projectedCents: c.cents,
        });
      }
    }
  }

  return { byAccount, lowBalanceWarnings, cashPressure };
}
