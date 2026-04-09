import type { Transaction } from "@/types/database";

export type RecurringCandidate = {
  key: string;
  merchant: string | null;
  count: number;
  avgAmountCents: number;
  lastOccurred: string;
};

/**
 * Groups transactions by normalized merchant/description and similar amount (±2%)
 * to surface likely recurring charges.
 */
export function detectRecurringCandidates(
  transactions: Transaction[],
  options?: { minCount?: number }
): RecurringCandidate[] {
  const minCount = options?.minCount ?? 3;
  const groups = new Map<
    string,
    { amounts: number[]; dates: string[]; merchant: string | null }
  >();

  for (const t of transactions) {
    const label = (t.merchant ?? t.description).trim().toLowerCase().slice(0, 80);
    if (!label) continue;
    const key = `${label}|${Math.round(Math.abs(t.amount_cents) / 50) * 50}`;
    const g = groups.get(key) ?? { amounts: [], dates: [], merchant: t.merchant };
    g.amounts.push(Math.abs(t.amount_cents));
    g.dates.push(t.occurred_on);
    g.merchant = g.merchant ?? t.merchant;
    groups.set(key, g);
  }

  const out: RecurringCandidate[] = [];
  for (const [key, g] of groups) {
    if (g.amounts.length < minCount) continue;
    const avg =
      g.amounts.reduce((a, b) => a + b, 0) / Math.max(1, g.amounts.length);
    const variance =
      g.amounts.reduce((s, x) => s + (x - avg) ** 2, 0) / g.amounts.length;
    if (variance > avg * avg * 0.04) continue;
    const last = g.dates.sort().at(-1) ?? "";
    const shortKey = key.split("|")[0] ?? key;
    out.push({
      key: shortKey,
      merchant: g.merchant,
      count: g.amounts.length,
      avgAmountCents: Math.round(avg),
      lastOccurred: last,
    });
  }

  return out.sort((a, b) => b.count - a.count).slice(0, 20);
}
