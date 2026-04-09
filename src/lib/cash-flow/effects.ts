import type {
  CashFlowExpectedEffect,
  CashFlowRule,
  CashFlowRuleSplit,
} from "@/types/database";

function sortSplits(splits: CashFlowRuleSplit[]): CashFlowRuleSplit[] {
  return [...splits].sort((a, b) => a.position - b.position);
}

/**
 * Resolves income splits (fixed, percentage, remainder) and optional remainder to destination.
 */
export function computeIncomeEffects(
  grossCents: number,
  rule: Pick<CashFlowRule, "destination_account_id">,
  splits: CashFlowRuleSplit[]
): CashFlowExpectedEffect[] {
  const ordered = sortSplits(splits);
  const effects: CashFlowExpectedEffect[] = [];
  let allocated = 0;

  const nonRemainder = ordered.filter((s) => s.split_type !== "remainder");
  const remainderSplits = ordered.filter((s) => s.split_type === "remainder");

  for (const s of nonRemainder) {
    if (s.split_type === "fixed_amount") {
      const c = Math.max(0, s.amount_cents ?? 0);
      effects.push({ type: "account", id: s.target_account_id, delta_cents: c });
      allocated += c;
    } else if (s.split_type === "percentage") {
      const p = Number(s.percent ?? 0);
      const c = Math.round((grossCents * p) / 100);
      effects.push({ type: "account", id: s.target_account_id, delta_cents: c });
      allocated += c;
    }
  }

  let afterFixedPct = grossCents - allocated;

  for (const s of remainderSplits) {
    const c = Math.max(0, afterFixedPct);
    if (c !== 0) {
      effects.push({ type: "account", id: s.target_account_id, delta_cents: c });
    }
    afterFixedPct = 0;
  }

  if (remainderSplits.length === 0 && rule.destination_account_id && afterFixedPct !== 0) {
    effects.push({
      type: "account",
      id: rule.destination_account_id,
      delta_cents: afterFixedPct,
    });
  }

  return mergeAccountEffects(effects);
}

function mergeAccountEffects(effects: CashFlowExpectedEffect[]): CashFlowExpectedEffect[] {
  const byAccount = new Map<string, number>();
  const debts: CashFlowExpectedEffect[] = [];
  for (const e of effects) {
    if (e.type === "debt") {
      debts.push(e);
      continue;
    }
    byAccount.set(e.id, (byAccount.get(e.id) ?? 0) + e.delta_cents);
  }
  const accounts: CashFlowExpectedEffect[] = [...byAccount.entries()].map(([id, delta_cents]) => ({
    type: "account" as const,
    id,
    delta_cents,
  }));
  return [...accounts, ...debts];
}

export function computeOccurrenceEffects(
  rule: CashFlowRule,
  splits: CashFlowRuleSplit[]
): CashFlowExpectedEffect[] {
  const amt = Math.abs(rule.amount_cents);

  switch (rule.event_type) {
    case "income": {
      const gross = Math.max(0, rule.amount_cents);
      if (splits.length === 0 && rule.destination_account_id) {
        return [{ type: "account", id: rule.destination_account_id, delta_cents: gross }];
      }
      return computeIncomeEffects(gross, rule, splits);
    }
    case "bill": {
      const out = -amt;
      const fx: CashFlowExpectedEffect[] = [];
      if (rule.source_account_id) {
        fx.push({ type: "account", id: rule.source_account_id, delta_cents: out });
      }
      if (rule.debt_id) {
        fx.push({ type: "debt", id: rule.debt_id, delta_cents: out });
      }
      return fx;
    }
    case "transfer": {
      if (!rule.source_account_id || !rule.destination_account_id) return [];
      return [
        { type: "account", id: rule.source_account_id, delta_cents: -amt },
        { type: "account", id: rule.destination_account_id, delta_cents: amt },
      ];
    }
    case "planned_spend": {
      if (!rule.source_account_id) return [];
      return [{ type: "account", id: rule.source_account_id, delta_cents: -amt }];
    }
  }
}

export function primaryExpectedAmountCents(
  rule: CashFlowRule,
  effects: CashFlowExpectedEffect[]
): number {
  switch (rule.event_type) {
    case "income":
      return Math.max(0, rule.amount_cents);
    case "bill":
    case "planned_spend":
      return Math.abs(rule.amount_cents);
    case "transfer":
      return Math.abs(rule.amount_cents);
  }
}
