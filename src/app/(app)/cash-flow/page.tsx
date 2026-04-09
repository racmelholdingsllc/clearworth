import { AppPageShell } from "@/components/layout/app-page-shell";
import { CashFlowClient } from "@/components/cash-flow/cash-flow-client";
import { syncCashFlowOccurrencesForUser } from "@/actions/cash-flow";
import {
  addDaysUtc,
  compareIsoDate,
  endOfMonthUtc,
  startOfMonthUtc,
} from "@/lib/cash-flow/dates";
import { parseExpectedEffects, projectAccountBalances } from "@/lib/cash-flow/forecast";
import { createClient } from "@/lib/supabase/server";
import type {
  Account,
  CashFlowOccurrence,
  CashFlowRule,
  CashFlowRuleSplit,
  Category,
  Debt,
} from "@/types/database";

export default async function CashFlowPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  await syncCashFlowOccurrencesForUser({ revalidatePaths: false });

  const today = new Date().toISOString().slice(0, 10);
  const horizon7 = addDaysUtc(today, 7);
  const horizon14 = addDaysUtc(today, 14);
  const monthEnd = endOfMonthUtc(today);
  const monthStart = startOfMonthUtc(today);

  const [accountsRes, debtsRes, categoriesRes, rulesRes, occRes] = await Promise.all([
    supabase.from("accounts").select("*").eq("user_id", user.id).order("name"),
    supabase.from("debts").select("*").eq("user_id", user.id).order("name"),
    supabase.from("categories").select("*").eq("user_id", user.id).order("name"),
    supabase.from("cash_flow_rules").select("*").eq("user_id", user.id).order("name"),
    supabase
      .from("cash_flow_occurrences")
      .select("*")
      .eq("user_id", user.id)
      .gte("scheduled_date", addDaysUtc(today, -14))
      .lte("scheduled_date", addDaysUtc(today, 120))
      .order("scheduled_date", { ascending: true }),
  ]);

  const accounts = (accountsRes.data ?? []) as Account[];
  const debts = (debtsRes.data ?? []) as Debt[];
  const categories = (categoriesRes.data ?? []) as Category[];
  const rules = (rulesRes.data ?? []) as CashFlowRule[];
  const ruleIdList = rules.map((r) => r.id);
  const splitsRes =
    ruleIdList.length > 0
      ? await supabase.from("cash_flow_rule_splits").select("*").in("rule_id", ruleIdList)
      : { data: [] as CashFlowRuleSplit[] };
  const splitsAll = (splitsRes.data ?? []) as CashFlowRuleSplit[];
  const splitsByRule: Record<string, CashFlowRuleSplit[]> = {};
  for (const s of splitsAll) {
    splitsByRule[s.rule_id] = splitsByRule[s.rule_id] ?? [];
    splitsByRule[s.rule_id]!.push(s);
  }
  for (const k of Object.keys(splitsByRule)) {
    splitsByRule[k]!.sort((a, b) => a.position - b.position);
  }

  const occRaw = (occRes.data ?? []) as CashFlowOccurrence[];
  const ruleById = new Map(rules.map((r) => [r.id, r]));

  const occurrencesForForecast = occRaw.map((o) => ({
    scheduled_date: o.scheduled_date,
    expected_effects: o.expected_effects,
    status: o.status,
  }));

  const forecast = projectAccountBalances({
    accounts,
    occurrences: occurrencesForForecast,
    todayIso: today,
    horizon7,
    horizon14,
    monthEndIso: monthEnd,
  });

  const monthly = {
    income: 0,
    bill: 0,
    transfer: 0,
    planned_spend: 0,
  };
  for (const o of occRaw) {
    if (o.status !== "scheduled") continue;
    if (compareIsoDate(o.scheduled_date, monthStart) < 0 || compareIsoDate(o.scheduled_date, monthEnd) > 0) {
      continue;
    }
    const r = ruleById.get(o.rule_id);
    if (!r) continue;
    if (r.event_type === "income") monthly.income += o.expected_amount_cents;
    else if (r.event_type === "bill") monthly.bill += o.expected_amount_cents;
    else if (r.event_type === "transfer") monthly.transfer += o.expected_amount_cents;
    else if (r.event_type === "planned_spend") monthly.planned_spend += o.expected_amount_cents;
  }

  const upcoming = occRaw
    .filter((o) => o.status === "scheduled" && compareIsoDate(o.scheduled_date, today) >= 0)
    .slice(0, 40)
    .map((o) => {
      const r = ruleById.get(o.rule_id);
      return {
        id: o.id,
        scheduled_date: o.scheduled_date,
        expected_amount_cents: o.expected_amount_cents,
        status: o.status,
        rule_id: o.rule_id,
        rule_name: r?.name ?? "Rule",
        event_type: r?.event_type ?? "bill",
        autopay: r?.autopay ?? false,
        effects: parseExpectedEffects(o.expected_effects),
      };
    });

  const rulesPayload = rules.map((r) => ({
    ...r,
    splits: splitsByRule[r.id] ?? [],
  }));

  return (
    <AppPageShell>
      <CashFlowClient
        accounts={accounts}
        debts={debts}
        categories={categories}
        rules={rulesPayload}
        upcoming={upcoming}
        forecast={forecast}
        monthly={monthly}
        todayIso={today}
      />
    </AppPageShell>
  );
}
