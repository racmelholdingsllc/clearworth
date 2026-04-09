"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { computeOccurrenceEffects, primaryExpectedAmountCents } from "@/lib/cash-flow/effects";
import { addDaysUtc, endOfMonthUtc } from "@/lib/cash-flow/dates";
import { listOccurrenceDatesInRange } from "@/lib/cash-flow/schedule";
import type {
  CashFlowBillSubtype,
  CashFlowEventType,
  CashFlowFrequency,
  CashFlowIncomeSubtype,
  CashFlowRule,
  CashFlowRuleSplit,
} from "@/types/database";

const eventTypeSchema = z.enum(["income", "bill", "transfer", "planned_spend"]);
const frequencySchema = z.enum([
  "weekly",
  "biweekly",
  "semimonthly",
  "monthly",
  "quarterly",
  "yearly",
  "custom",
]);
const incomeSubtypeSchema = z.enum(["salary", "bonus", "commission", "side_income"]);
const billSubtypeSchema = z.enum([
  "mortgage",
  "auto_loan",
  "student_loan",
  "insurance",
  "subscription",
  "utility",
  "credit_card",
  "other",
]);
const splitTypeSchema = z.enum(["fixed_amount", "percentage", "remainder"]);

const splitRowSchema = z.object({
  position: z.number().int().min(0).max(50),
  split_type: splitTypeSchema,
  amount_cents: z.number().int().min(0).nullable().optional(),
  percent: z.number().min(0).max(100).nullable().optional(),
  target_account_id: z.string().uuid(),
});

const ruleBodySchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    event_type: eventTypeSchema,
    income_subtype: incomeSubtypeSchema.nullable().optional(),
    bill_subtype: billSubtypeSchema.nullable().optional(),
    frequency: frequencySchema,
    custom_interval_days: z.number().int().min(1).max(365).nullable().optional(),
    amount_cents: z.number().int(),
    amount_is_estimate: z.boolean().optional(),
    source_account_id: z.string().uuid().nullable().optional(),
    destination_account_id: z.string().uuid().nullable().optional(),
    debt_id: z.string().uuid().nullable().optional(),
    category_id: z.string().uuid().nullable().optional(),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    autopay: z.boolean().optional(),
    notes: z.string().max(2000).nullable().optional(),
    is_active: z.boolean().optional(),
    weekly_dow: z.number().int().min(0).max(6).nullable().optional(),
    monthly_dom: z.number().int().min(1).max(31).nullable().optional(),
    semimonthly_second_dom: z.number().int().min(1).max(31).nullable().optional(),
    biweekly_anchor: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    splits: z.array(splitRowSchema).max(20).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.frequency === "custom" && !val.custom_interval_days) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Custom frequency requires custom_interval_days",
        path: ["custom_interval_days"],
      });
    }
    if (val.event_type === "income" && !val.destination_account_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Income needs a main deposit account (remainder after splits lands here)",
        path: ["destination_account_id"],
      });
    }
    if (val.event_type === "bill" || val.event_type === "planned_spend") {
      if (!val.source_account_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Select a source account",
          path: ["source_account_id"],
        });
      }
    }
    if (val.event_type === "transfer") {
      if (!val.source_account_id || !val.destination_account_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Transfer needs from and to accounts",
          path: ["source_account_id"],
        });
      } else if (val.source_account_id === val.destination_account_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "From and to accounts must differ",
          path: ["destination_account_id"],
        });
      }
    }
    if (val.amount_cents <= 0 && val.event_type !== "income") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Amount must be positive",
        path: ["amount_cents"],
      });
    }
    if (val.event_type === "income" && val.amount_cents <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Income amount must be positive",
        path: ["amount_cents"],
      });
    }
  });

export type CashFlowRuleInput = z.infer<typeof ruleBodySchema>;

const SYNC_HORIZON_DAYS = 120;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

async function assertAccountsBelongToUser(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  ids: (string | null | undefined)[]
) {
  const unique = [...new Set(ids.filter(Boolean) as string[])];
  if (unique.length === 0) return true;
  const { data, error } = await supabase
    .from("accounts")
    .select("id")
    .eq("user_id", userId)
    .in("id", unique);
  if (error) return false;
  return (data?.length ?? 0) === unique.length;
}

async function assertDebtBelongsToUser(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  debtId: string | null | undefined
) {
  if (!debtId) return true;
  const { data, error } = await supabase
    .from("debts")
    .select("id")
    .eq("user_id", userId)
    .eq("id", debtId)
    .maybeSingle();
  if (error) return false;
  return !!data;
}

export type SyncCashFlowOccurrencesOptions = {
  /** Set false when calling from a Server Component render; revalidatePath is only valid from actions/route handlers. */
  revalidatePaths?: boolean;
};

export async function syncCashFlowOccurrencesForUser(
  options?: SyncCashFlowOccurrencesOptions
): Promise<{ error?: string; inserted?: number }> {
  const revalidatePaths = options?.revalidatePaths !== false;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" };

  const today = todayIso();
  const horizon = addDaysUtc(today, SYNC_HORIZON_DAYS);

  const { data: rulesRaw, error: rulesErr } = await supabase
    .from("cash_flow_rules")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_active", true);
  if (rulesErr) return { error: rulesErr.message };

  const rules = (rulesRaw ?? []) as CashFlowRule[];
  const ruleIds = rules.map((r) => r.id);
  let splitsByRule = new Map<string, CashFlowRuleSplit[]>();
  if (ruleIds.length > 0) {
    const { data: splitsRaw, error: spErr } = await supabase
      .from("cash_flow_rule_splits")
      .select("*")
      .in("rule_id", ruleIds);
    if (spErr) return { error: spErr.message };
    for (const s of splitsRaw ?? []) {
      const row = s as CashFlowRuleSplit;
      const list = splitsByRule.get(row.rule_id) ?? [];
      list.push(row);
      splitsByRule.set(row.rule_id, list);
    }
  }

  const { error: delErr } = await supabase
    .from("cash_flow_occurrences")
    .delete()
    .eq("user_id", user.id)
    .eq("status", "scheduled")
    .gte("scheduled_date", today);
  if (delErr) return { error: delErr.message };

  const rows: {
    user_id: string;
    rule_id: string;
    scheduled_date: string;
    expected_amount_cents: number;
    status: "scheduled";
    expected_effects: unknown;
  }[] = [];

  for (const rule of rules) {
    const dates = listOccurrenceDatesInRange(rule, today, horizon);
    const splits = splitsByRule.get(rule.id) ?? [];
    for (const d of dates) {
      const effects = computeOccurrenceEffects(rule, splits);
      const expected_amount_cents = primaryExpectedAmountCents(rule, effects);
      rows.push({
        user_id: user.id,
        rule_id: rule.id,
        scheduled_date: d,
        expected_amount_cents,
        status: "scheduled",
        expected_effects: effects,
      });
    }
  }

  if (rows.length === 0) {
    if (revalidatePaths) {
      revalidatePath("/cash-flow");
      revalidatePath("/dashboard");
    }
    return { inserted: 0 };
  }

  const chunk = 400;
  let inserted = 0;
  for (let i = 0; i < rows.length; i += chunk) {
    const slice = rows.slice(i, i + chunk);
    const { error: insErr } = await supabase.from("cash_flow_occurrences").insert(slice);
    if (insErr) return { error: insErr.message };
    inserted += slice.length;
  }

  if (revalidatePaths) {
    revalidatePath("/cash-flow");
    revalidatePath("/dashboard");
    revalidatePath("/advisor");
  }
  return { inserted };
}

export async function createCashFlowRule(input: unknown) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" as const };

  const parsed = ruleBodySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join("; ") };

  const v = parsed.data;
  const accountIds = [
    v.source_account_id,
    v.destination_account_id,
    ...(v.splits?.map((s) => s.target_account_id) ?? []),
  ];
  const okAcc = await assertAccountsBelongToUser(supabase, user.id, accountIds);
  if (!okAcc) return { error: "Invalid account selection" };
  const okDebt = await assertDebtBelongsToUser(supabase, user.id, v.debt_id);
  if (!okDebt) return { error: "Invalid liability" };

  const row = {
    user_id: user.id,
    name: v.name,
    event_type: v.event_type as CashFlowEventType,
    income_subtype: (v.income_subtype ?? null) as CashFlowIncomeSubtype | null,
    bill_subtype: (v.bill_subtype ?? null) as CashFlowBillSubtype | null,
    frequency: v.frequency as CashFlowFrequency,
    custom_interval_days: v.custom_interval_days ?? null,
    amount_cents: v.amount_cents,
    amount_is_estimate: v.amount_is_estimate ?? false,
    source_account_id: v.source_account_id ?? null,
    destination_account_id: v.destination_account_id ?? null,
    debt_id: v.debt_id ?? null,
    category_id: v.category_id ?? null,
    start_date: v.start_date,
    end_date: v.end_date ?? null,
    autopay: v.autopay ?? false,
    notes: v.notes ?? null,
    is_active: v.is_active ?? true,
    weekly_dow: v.weekly_dow ?? null,
    monthly_dom: v.monthly_dom ?? null,
    semimonthly_second_dom: v.semimonthly_second_dom ?? null,
    biweekly_anchor: v.biweekly_anchor ?? null,
  };

  const { data: inserted, error } = await supabase.from("cash_flow_rules").insert(row).select("id").single();
  if (error) return { error: error.message };
  if (!inserted?.id) return { error: "Insert failed" };
  const ruleId = inserted.id as string;

  if (v.splits?.length) {
    const splitRows = v.splits.map((s) => ({
      rule_id: ruleId,
      position: s.position,
      split_type: s.split_type,
      amount_cents: s.amount_cents ?? null,
      percent: s.percent ?? null,
      target_account_id: s.target_account_id,
    }));
    const { error: spErr } = await supabase.from("cash_flow_rule_splits").insert(splitRows);
    if (spErr) return { error: spErr.message };
  }

  await syncCashFlowOccurrencesForUser();
  revalidatePath("/liabilities");
  return { success: true as const, id: ruleId };
}

export async function updateCashFlowRule(ruleId: string, input: unknown) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" as const };

  const parsed = ruleBodySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join("; ") };

  const { data: existing, error: exErr } = await supabase
    .from("cash_flow_rules")
    .select("id")
    .eq("id", ruleId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (exErr) return { error: exErr.message };
  if (!existing) return { error: "Rule not found" };

  const v = parsed.data;
  const accountIds = [
    v.source_account_id,
    v.destination_account_id,
    ...(v.splits?.map((s) => s.target_account_id) ?? []),
  ];
  const okAcc = await assertAccountsBelongToUser(supabase, user.id, accountIds);
  if (!okAcc) return { error: "Invalid account selection" };
  const okDebt = await assertDebtBelongsToUser(supabase, user.id, v.debt_id);
  if (!okDebt) return { error: "Invalid liability" };

  const row = {
    name: v.name,
    event_type: v.event_type as CashFlowEventType,
    income_subtype: (v.income_subtype ?? null) as CashFlowIncomeSubtype | null,
    bill_subtype: (v.bill_subtype ?? null) as CashFlowBillSubtype | null,
    frequency: v.frequency as CashFlowFrequency,
    custom_interval_days: v.custom_interval_days ?? null,
    amount_cents: v.amount_cents,
    amount_is_estimate: v.amount_is_estimate ?? false,
    source_account_id: v.source_account_id ?? null,
    destination_account_id: v.destination_account_id ?? null,
    debt_id: v.debt_id ?? null,
    category_id: v.category_id ?? null,
    start_date: v.start_date,
    end_date: v.end_date ?? null,
    autopay: v.autopay ?? false,
    notes: v.notes ?? null,
    is_active: v.is_active ?? true,
    weekly_dow: v.weekly_dow ?? null,
    monthly_dom: v.monthly_dom ?? null,
    semimonthly_second_dom: v.semimonthly_second_dom ?? null,
    biweekly_anchor: v.biweekly_anchor ?? null,
  };

  const { error: upErr } = await supabase
    .from("cash_flow_rules")
    .update(row)
    .eq("id", ruleId)
    .eq("user_id", user.id);
  if (upErr) return { error: upErr.message };

  await supabase.from("cash_flow_rule_splits").delete().eq("rule_id", ruleId);
  if (v.splits?.length) {
    const splitRows = v.splits.map((s) => ({
      rule_id: ruleId,
      position: s.position,
      split_type: s.split_type,
      amount_cents: s.amount_cents ?? null,
      percent: s.percent ?? null,
      target_account_id: s.target_account_id,
    }));
    const { error: spErr } = await supabase.from("cash_flow_rule_splits").insert(splitRows);
    if (spErr) return { error: spErr.message };
  }

  await syncCashFlowOccurrencesForUser();
  revalidatePath("/liabilities");
  return { success: true as const };
}

export async function deleteCashFlowRule(ruleId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" as const };

  const { error } = await supabase
    .from("cash_flow_rules")
    .delete()
    .eq("id", ruleId)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  await syncCashFlowOccurrencesForUser();
  revalidatePath("/liabilities");
  return { success: true as const };
}

export async function toggleCashFlowRuleActive(ruleId: string, isActive: boolean) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" as const };

  const { error } = await supabase
    .from("cash_flow_rules")
    .update({ is_active: isActive })
    .eq("id", ruleId)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  await syncCashFlowOccurrencesForUser();
  revalidatePath("/cash-flow");
  revalidatePath("/dashboard");
  return { success: true as const };
}
