"use server";

import { revalidatePath } from "next/cache";
import { syncCashFlowOccurrencesForUser } from "@/actions/cash-flow";
import { addDaysUtc } from "@/lib/cash-flow/dates";
import { computeNetWorthBreakdown } from "@/lib/finance/net-worth";
import {
  STARTER_ACCOUNTS,
  STARTER_ASSETS,
  STARTER_DEBTS,
} from "@/lib/seed/starter-financial-structure";
import { createClient } from "@/lib/supabase/server";
import type { Account, Asset, Debt } from "@/types/database";

function nameMap(rows: { id: string; name: string }[]): Record<string, string> {
  return Object.fromEntries(rows.map((r) => [r.name, r.id]));
}

/** Realistic starter data: editable in-app; not treated as permanent truth. */
export async function seedDemoData() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unauthorized" as const };

  const { count } = await supabase
    .from("accounts")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id);

  if ((count ?? 0) > 0) {
    return { error: "Demo data already exists. Remove accounts first or use a fresh account." };
  }

  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);

  const accountRows = STARTER_ACCOUNTS.map((a) => ({
    user_id: user.id,
    name: a.name,
    institution: a.institution,
    type: a.type,
    balance_cents: a.balance_cents,
    needs_confirmation: a.needs_confirmation,
    is_seed_estimated: a.is_seed_estimated,
  }));

  const { data: insertedAccounts, error: accErr } = await supabase
    .from("accounts")
    .insert(accountRows)
    .select("id,name");

  if (accErr) return { error: accErr.message };
  const accByName = nameMap(insertedAccounts ?? []);

  const debtRows = STARTER_DEBTS.map((d) => ({
    user_id: user.id,
    name: d.name,
    debt_type: d.debt_type,
    lender: d.lender,
    status: d.status,
    balance_cents: d.balance_cents,
    original_balance_cents: d.original_balance_cents ?? d.balance_cents,
    interest_rate_apr: d.interest_rate_apr ?? 0,
    minimum_payment_cents: d.minimum_payment_cents,
    due_day_of_month: d.due_day_of_month,
    linked_account_id: d.linkAccountName ? accByName[d.linkAccountName] ?? null : null,
    needs_confirmation: d.needs_confirmation,
    is_seed_estimated: d.is_seed_estimated,
  }));

  const { data: insertedDebts, error: debtErr } = await supabase
    .from("debts")
    .insert(debtRows)
    .select("id,name");

  if (debtErr) return { error: debtErr.message };
  const debtByName = nameMap(insertedDebts ?? []);

  const assetRows = STARTER_ASSETS.map((a) => ({
    user_id: user.id,
    name: a.name,
    asset_type: a.asset_type,
    estimated_value_cents: a.estimated_value_cents,
    valuation_method: a.valuation_method,
    linked_liability_id: a.linkDebtName ? debtByName[a.linkDebtName] ?? null : null,
    linked_account_id: a.linkAccountName ? accByName[a.linkAccountName] ?? null : null,
    notes: a.notes,
    is_estimated: a.is_estimated,
    needs_confirmation: a.needs_confirmation,
  }));

  const { error: assetErr } = await supabase.from("assets").insert(assetRows);
  if (assetErr) return { error: assetErr.message };

  const { data: assetsData } = await supabase.from("assets").select("*").eq("user_id", user.id);
  const assetsList = (assetsData ?? []) as Asset[];

  const { data: cats, error: catErr } = await supabase
    .from("categories")
    .insert([
      { user_id: user.id, name: "Income", color: "#10b981", is_system: true },
      { user_id: user.id, name: "Housing", color: "#6366f1", is_system: true },
      { user_id: user.id, name: "Food", color: "#f59e0b", is_system: true },
      { user_id: user.id, name: "Transport", color: "#0ea5e9", is_system: true },
      { user_id: user.id, name: "Insurance", color: "#8b5cf6", is_system: true },
      { user_id: user.id, name: "Savings", color: "#14b8a6", is_system: true },
      { user_id: user.id, name: "Kids", color: "#ec4899", is_system: true },
    ])
    .select("id,name");

  if (catErr) return { error: catErr.message };
  const catMap = Object.fromEntries((cats ?? []).map((c) => [c.name, c.id]));

  const bills = accByName["Main Bills Checking"];
  const spend = accByName["Main Spending Checking"];
  const em = accByName["Emergency Savings"];
  const homeSav = accByName["Home Savings"];
  const child = accByName["Child Savings"];
  const fun = accByName["Fun Reserve"];
  const vac = accByName["Vacation Savings"];
  const autoRes = accByName["Auto Reserve Account"];
  const roth = accByName["Roth IRA"];

  if (!bills || !spend) return { error: "Seed failed: core checking accounts" };

  const dm = debtByName["Mortgage — LoanDepot"];
  const tesla = debtByName["Auto Loan — Tesla"];
  const honda = debtByName["Auto Loan — Honda"];
  const student = debtByName["Student Loans"];

  const anchorA = iso(today);
  const anchorB = addDaysUtc(anchorA, 7);

  const cashFlowRules: Record<string, unknown>[] = [
    {
      user_id: user.id,
      name: "Weekly Paycheck A (smaller leg)",
      event_type: "income",
      income_subtype: "salary",
      frequency: "biweekly",
      amount_cents: 1_825_00,
      amount_is_estimate: true,
      destination_account_id: spend,
      start_date: anchorA,
      biweekly_anchor: anchorA,
      notes: "Alternating weekly pattern — smaller leg; confirm amount and deposit account.",
    },
    {
      user_id: user.id,
      name: "Weekly Paycheck B (larger leg)",
      event_type: "income",
      income_subtype: "salary",
      frequency: "biweekly",
      amount_cents: 2_480_00,
      amount_is_estimate: true,
      destination_account_id: spend,
      start_date: anchorB,
      biweekly_anchor: anchorB,
      notes: "Alternating weekly pattern — larger leg; offset one week from Paycheck A.",
    },
    {
      user_id: user.id,
      name: "Monthly bonus",
      event_type: "income",
      income_subtype: "bonus",
      frequency: "monthly",
      monthly_dom: 15,
      amount_cents: 650_00,
      amount_is_estimate: true,
      destination_account_id: spend,
      start_date: anchorA,
      notes: "Confirm bonus variability — marked as estimate.",
    },
    {
      user_id: user.id,
      name: "Mortgage payment",
      event_type: "bill",
      bill_subtype: "mortgage",
      frequency: "monthly",
      monthly_dom: 1,
      amount_cents: 2_845_00,
      amount_is_estimate: true,
      source_account_id: bills,
      debt_id: dm ?? null,
      category_id: catMap["Housing"] ?? null,
      autopay: true,
      start_date: anchorA,
      notes: "PITI-style payment from bills account; confirm with lender statement.",
    },
    {
      user_id: user.id,
      name: "Tesla auto payment",
      event_type: "bill",
      bill_subtype: "auto_loan",
      frequency: "monthly",
      monthly_dom: 3,
      amount_cents: 725_00,
      source_account_id: bills,
      debt_id: tesla ?? null,
      autopay: true,
      start_date: anchorA,
    },
    {
      user_id: user.id,
      name: "Honda auto payment",
      event_type: "bill",
      bill_subtype: "auto_loan",
      frequency: "monthly",
      monthly_dom: 5,
      amount_cents: 385_00,
      source_account_id: bills,
      debt_id: honda ?? null,
      autopay: true,
      start_date: anchorA,
    },
    {
      user_id: user.id,
      name: "Student loan payment",
      event_type: "bill",
      bill_subtype: "student_loan",
      frequency: "monthly",
      monthly_dom: 10,
      amount_cents: 420_00,
      source_account_id: bills,
      debt_id: student ?? null,
      autopay: true,
      start_date: anchorA,
    },
    {
      user_id: user.id,
      name: "Health insurance",
      event_type: "bill",
      bill_subtype: "insurance",
      frequency: "monthly",
      monthly_dom: 12,
      amount_cents: 380_00,
      amount_is_estimate: true,
      source_account_id: bills,
      category_id: catMap["Insurance"] ?? null,
      autopay: true,
      start_date: anchorA,
    },
    {
      user_id: user.id,
      name: "Car insurance reserve",
      event_type: "transfer",
      frequency: "monthly",
      monthly_dom: 8,
      amount_cents: 240_00,
      source_account_id: bills,
      destination_account_id: autoRes,
      autopay: true,
      start_date: anchorA,
      notes: "Fund auto reserve for premiums.",
    },
    {
      user_id: user.id,
      name: "Roth IRA contribution",
      event_type: "transfer",
      frequency: "monthly",
      monthly_dom: 20,
      amount_cents: 500_00,
      source_account_id: bills,
      destination_account_id: roth,
      autopay: true,
      start_date: anchorA,
    },
    {
      user_id: user.id,
      name: "Food budget funding",
      event_type: "transfer",
      frequency: "monthly",
      monthly_dom: 6,
      amount_cents: 900_00,
      amount_is_estimate: true,
      source_account_id: bills,
      destination_account_id: spend,
      autopay: false,
      start_date: anchorA,
      category_id: catMap["Food"] ?? null,
      notes: "Estimated monthly food allocation to spending account.",
    },
    {
      user_id: user.id,
      name: "Emergency savings transfer",
      event_type: "transfer",
      frequency: "monthly",
      monthly_dom: 25,
      amount_cents: 400_00,
      source_account_id: bills,
      destination_account_id: em,
      autopay: true,
      start_date: anchorA,
      category_id: catMap["Savings"] ?? null,
    },
    {
      user_id: user.id,
      name: "Child savings transfer",
      event_type: "transfer",
      frequency: "monthly",
      monthly_dom: 25,
      amount_cents: 200_00,
      source_account_id: bills,
      destination_account_id: child,
      autopay: true,
      start_date: anchorA,
      category_id: catMap["Kids"] ?? null,
    },
    {
      user_id: user.id,
      name: "Fun reserve transfer",
      event_type: "transfer",
      frequency: "monthly",
      monthly_dom: 26,
      amount_cents: 150_00,
      source_account_id: bills,
      destination_account_id: fun,
      autopay: true,
      start_date: anchorA,
    },
    {
      user_id: user.id,
      name: "Vacation savings transfer",
      event_type: "transfer",
      frequency: "monthly",
      monthly_dom: 27,
      amount_cents: 100_00,
      source_account_id: bills,
      destination_account_id: vac,
      autopay: true,
      start_date: anchorA,
    },
    {
      user_id: user.id,
      name: "Home savings transfer",
      event_type: "transfer",
      frequency: "monthly",
      monthly_dom: 28,
      amount_cents: 250_00,
      source_account_id: bills,
      destination_account_id: homeSav,
      autopay: true,
      start_date: anchorA,
    },
  ];

  const { error: cfErr } = await supabase.from("cash_flow_rules").insert(cashFlowRules);
  if (cfErr) return { error: cfErr.message };

  const syncRes = await syncCashFlowOccurrencesForUser();
  if (syncRes.error) return { error: syncRes.error };

  const txRows: {
    user_id: string;
    account_id: string;
    category_id: string | null;
    amount_cents: number;
    description: string;
    occurred_on: string;
    merchant: string | null;
    is_recurring: boolean;
  }[] = [];

  for (let i = 0; i < 3; i++) {
    const d = new Date(today);
    d.setMonth(d.getMonth() - i);
    txRows.push({
      user_id: user.id,
      account_id: spend,
      category_id: catMap["Food"] ?? null,
      amount_cents: -780_00 - i * 25_00,
      description: "Groceries & household",
      occurred_on: iso(d),
      merchant: "Mixed retailers",
      is_recurring: false,
    });
    txRows.push({
      user_id: user.id,
      account_id: spend,
      category_id: catMap["Transport"] ?? null,
      amount_cents: -120_00,
      description: "Fuel",
      occurred_on: iso(d),
      merchant: "Gas",
      is_recurring: false,
    });
  }

  const { error: txErr } = await supabase.from("transactions").insert(txRows);
  if (txErr) return { error: txErr.message };

  const billRows = [
    {
      user_id: user.id,
      name: "Mortgage",
      amount_cents: 2_845_00,
      due_date: iso(new Date(today.getFullYear(), today.getMonth(), 1)),
      recurring: "monthly",
      debt_id: dm ?? null,
    },
    {
      user_id: user.id,
      name: "Tesla payment",
      amount_cents: 725_00,
      due_date: iso(new Date(today.getFullYear(), today.getMonth(), 3)),
      recurring: "monthly",
      debt_id: tesla ?? null,
    },
    {
      user_id: user.id,
      name: "Credit card — Amex Gold",
      amount_cents: 95_00,
      due_date: iso(new Date(today.getFullYear(), today.getMonth(), 11)),
      recurring: "monthly",
    },
  ];

  const { error: billErr } = await supabase.from("bills").insert(billRows);
  if (billErr) return { error: billErr.message };

  const accountsList = (insertedAccounts ?? []).map((r) => {
    const def = STARTER_ACCOUNTS.find((x) => x.name === r.name);
    return {
      id: r.id,
      user_id: user.id,
      name: r.name,
      institution: def?.institution ?? null,
      type: def?.type ?? "other",
      currency: "USD",
      balance_cents: def?.balance_cents ?? 0,
      last_reconciled_at: null,
      needs_confirmation: def?.needs_confirmation ?? false,
      is_seed_estimated: def?.is_seed_estimated ?? false,
      created_at: "",
      updated_at: "",
    };
  }) as Account[];

  const debtsList = (insertedDebts ?? []).map((r) => {
    const def = STARTER_DEBTS.find((x) => x.name === r.name);
    const link =
      def?.linkAccountName && accByName[def.linkAccountName]
        ? accByName[def.linkAccountName]
        : null;
    return {
      id: r.id,
      user_id: user.id,
      name: r.name,
      debt_type: def?.debt_type ?? "other",
      original_balance_cents: def?.original_balance_cents ?? def?.balance_cents ?? 0,
      balance_cents: def?.balance_cents ?? 0,
      interest_rate_apr: def?.interest_rate_apr ?? 0,
      minimum_payment_cents: def?.minimum_payment_cents ?? 0,
      due_day_of_month: def?.due_day_of_month ?? null,
      maturity_date: null,
      linked_account_id: link,
      lender: def?.lender ?? null,
      status: (def?.status ?? "active") as Debt["status"],
      needs_confirmation: def?.needs_confirmation ?? false,
      is_seed_estimated: def?.is_seed_estimated ?? false,
      created_at: "",
      updated_at: "",
    };
  }) as Debt[];

  const nw = computeNetWorthBreakdown(accountsList, debtsList, assetsList);

  const monthlyIncomeApprox =
    Math.round(1_825_00 * 2.17 + 2_480_00 * 2.17 + 650_00);
  const monthlyOutApprox =
    2_845_00 +
    725_00 +
    385_00 +
    420_00 +
    380_00 +
    240_00 +
    500_00 +
    900_00 +
    400_00 +
    200_00 +
    150_00 +
    100_00 +
    250_00;

  const snapshots: {
    user_id: string;
    snapshot_month: string;
    net_worth_cents: number;
    assets_cents: number;
    liabilities_cents: number;
    breakdown: Record<string, number>;
  }[] = [];

  for (let i = 11; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const drift = i * 3_800_00;
    const liabDrift = i * 2_100_00;
    const assetsCents = nw.totalAssetsCents + drift;
    const liabilitiesCents = nw.totalLiabilitiesCents - liabDrift * 0.3;
    const net = assetsCents - liabilitiesCents;
    snapshots.push({
      user_id: user.id,
      snapshot_month: iso(d),
      net_worth_cents: net,
      assets_cents: assetsCents,
      liabilities_cents: Math.round(liabilitiesCents),
      breakdown: {
        net_worth: net,
        home_equity: nw.homeEquityCents ?? 0,
        vehicle_equity: nw.vehicleEquityCents,
      },
    });
  }

  const { error: snapErr } = await supabase.from("net_worth_snapshots").insert(snapshots);
  if (snapErr) return { error: snapErr.message };

  await supabase.from("ai_insights").delete().eq("user_id", user.id);

  const { error: insErr } = await supabase.from("ai_insights").insert([
    {
      user_id: user.id,
      insight_type: "seed_structure",
      title: "Starter layout loaded — confirm balances and APRs",
      body: `ClearWorth prefilled accounts, liabilities, assets, and cash-flow rules from a realistic household template. Treat every number as editable: credit limits, APRs, home/vehicle values, and payment amounts should match your statements. Use the setup review checklist from the banner to walk section by section.`,
      metadata: { source: "starter_seed" },
    },
    {
      user_id: user.id,
      insight_type: "debt_utilization",
      title: "Revolving utilization snapshot",
      body: `With multiple card accounts at $0 balance and a few active balances (e.g. Amex Gold, Best Buy, Apple Card), overall utilization depends on reported limits — update limits in Liabilities as you confirm them. Paying statement balances on the highest APR lines first (avalanche) usually wins on interest.`,
      metadata: { source: "starter_seed" },
    },
    {
      user_id: user.id,
      insight_type: "cash_flow_pressure",
      title: "Bills account cash-flow cadence",
      body: `Your seeded rules route most obligations from Main Bills Checking while spending flows through Main Spending Checking. Rough recurring outflow from scheduled rules is about ${(monthlyOutApprox / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })} per month vs modeled income near ${(monthlyIncomeApprox / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })} — adjust rules to your real pay dates and amounts.`,
      metadata: { monthlyOutApprox, monthlyIncomeApprox },
    },
    {
      user_id: user.id,
      insight_type: "equity_visibility",
      title: "Home and vehicle equity (reporting layer)",
      body: `Primary residence and vehicles are tracked as separate asset valuations from mortgage and auto loan balances — equity is computed in Worth Tracker and Command Center, not by netting inside liability rows. Update property and car values monthly or when markets move.`,
      metadata: { source: "starter_seed" },
    },
    {
      user_id: user.id,
      insight_type: "savings_concentration",
      title: "Sinking funds and reserves",
      body: `Emergency, home, child, fun, vacation, mortgage reserve, and auto reserve buckets are modeled as savings accounts plus mirrored asset rows for reporting. Transfers from the bills account fund them on the seeded schedule — tweak amounts to match your actual automation.`,
      metadata: { source: "starter_seed" },
    },
    {
      user_id: user.id,
      insight_type: "payoff_opportunity",
      title: "Accelerate highest-APR revolving",
      body: `Where APRs are elevated (e.g. retail cards), even modest extra principal above minimums compounds. Use the Liabilities planner to simulate avalanche vs snowball once balances and APRs are confirmed.`,
      metadata: { source: "starter_seed" },
    },
  ]);

  if (insErr) return { error: insErr.message };

  const { error: profErr } = await supabase
    .from("profiles")
    .update({ seed_review_pending: true })
    .eq("id", user.id);

  if (profErr) return { error: profErr.message };

  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/accounts");
  revalidatePath("/liabilities");
  revalidatePath("/activity");
  revalidatePath("/worth");
  revalidatePath("/advisor");
  revalidatePath("/cash-flow");
  revalidatePath("/setup-review");

  return { success: true as const };
}
