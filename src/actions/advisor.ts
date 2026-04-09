"use server";

import { revalidatePath } from "next/cache";
import { addDaysUtc } from "@/lib/cash-flow/dates";
import { createClient } from "@/lib/supabase/server";
import { buildDeterministicInsights } from "@/lib/advisor/engine";

/** Refreshes advisor rows from current data (deterministic; optional LLM later). */
export async function refreshAdvisorInsights() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" as const };

  const today = new Date().toISOString().slice(0, 10);
  const horizon14 = addDaysUtc(today, 14);

  const [accounts, debts, transactions, occRes, rulesRes] = await Promise.all([
    supabase.from("accounts").select("*").eq("user_id", user.id),
    supabase.from("debts").select("*").eq("user_id", user.id),
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("occurred_on", { ascending: false })
      .limit(400),
    supabase
      .from("cash_flow_occurrences")
      .select("expected_amount_cents, rule_id")
      .eq("user_id", user.id)
      .eq("status", "scheduled")
      .gte("scheduled_date", today)
      .lte("scheduled_date", horizon14),
    supabase.from("cash_flow_rules").select("id, event_type").eq("user_id", user.id),
  ]);

  const ruleType = new Map(
    (rulesRes.data ?? []).map((r: { id: string; event_type: string }) => [r.id, r.event_type])
  );
  let cashFlowScheduledOutflows14dCents = 0;
  for (const o of occRes.data ?? []) {
    const t = ruleType.get(o.rule_id as string);
    if (t === "bill" || t === "planned_spend") {
      cashFlowScheduledOutflows14dCents += o.expected_amount_cents as number;
    }
  }

  const insights = buildDeterministicInsights({
    accounts: accounts.data ?? [],
    debts: debts.data ?? [],
    transactions: transactions.data ?? [],
    cashFlowScheduledOutflows14dCents,
  });

  await supabase.from("ai_insights").delete().eq("user_id", user.id);

  if (insights.length === 0) {
    revalidatePath("/dashboard");
    revalidatePath("/advisor");
    revalidatePath("/cash-flow");
    return { count: 0 };
  }

  const { error } = await supabase.from("ai_insights").insert(
    insights.map((i) => ({
      user_id: user.id,
      insight_type: i.insight_type,
      title: i.title,
      body: i.body,
      metadata: i.metadata,
    }))
  );

  if (error) return { error: error.message };
  revalidatePath("/dashboard");
  revalidatePath("/advisor");
  revalidatePath("/cash-flow");
  return { count: insights.length };
}
