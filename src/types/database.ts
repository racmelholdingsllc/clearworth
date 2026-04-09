export type AccountType =
  | "checking"
  | "savings"
  | "investment"
  | "retirement"
  | "crypto"
  | "credit_card"
  | "other";

export type DebtType =
  | "credit_card"
  | "auto_loan"
  | "mortgage"
  | "student_loan"
  | "installment"
  | "other";

export type DocumentStatus = "pending" | "processing" | "completed" | "failed";

export type ParsedItemType = "balance" | "due_date" | "transaction";

export type Profile = {
  id: string;
  display_name: string | null;
  default_currency: string;
  seed_review_pending?: boolean;
  seed_review_dismissed_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type Account = {
  id: string;
  user_id: string;
  name: string;
  institution: string | null;
  type: AccountType;
  currency: string;
  balance_cents: number;
  last_reconciled_at: string | null;
  needs_confirmation?: boolean;
  is_seed_estimated?: boolean;
  created_at: string;
  updated_at: string;
};

export type Category = {
  id: string;
  user_id: string;
  name: string;
  parent_id: string | null;
  color: string | null;
  is_system: boolean;
  created_at: string;
  updated_at: string;
};

export type Transaction = {
  id: string;
  user_id: string;
  account_id: string;
  category_id: string | null;
  amount_cents: number;
  description: string;
  occurred_on: string;
  is_recurring: boolean;
  recurring_pattern: string | null;
  merchant: string | null;
  created_at: string;
  updated_at: string;
};

export type DebtStatus = "active" | "paid_off";

export type Debt = {
  id: string;
  user_id: string;
  name: string;
  debt_type: DebtType;
  original_balance_cents: number;
  balance_cents: number;
  interest_rate_apr: number;
  minimum_payment_cents: number;
  due_day_of_month: number | null;
  maturity_date: string | null;
  linked_account_id: string | null;
  lender: string | null;
  status: DebtStatus;
  needs_confirmation?: boolean;
  is_seed_estimated?: boolean;
  created_at: string;
  updated_at: string;
};

export type AssetType =
  | "real_estate"
  | "vehicle"
  | "cash_and_equivalents"
  | "savings_goal"
  | "investment"
  | "other";

export type Asset = {
  id: string;
  user_id: string;
  name: string;
  asset_type: AssetType;
  estimated_value_cents: number;
  valuation_method: string;
  linked_liability_id: string | null;
  linked_account_id: string | null;
  notes: string | null;
  is_estimated: boolean;
  needs_confirmation: boolean;
  created_at: string;
  updated_at: string;
};

export type Bill = {
  id: string;
  user_id: string;
  name: string;
  amount_cents: number;
  due_date: string;
  recurring: string | null;
  debt_id: string | null;
  created_at: string;
  updated_at: string;
};

export type NetWorthSnapshot = {
  id: string;
  user_id: string;
  snapshot_month: string;
  net_worth_cents: number;
  assets_cents: number;
  liabilities_cents: number;
  breakdown: Record<string, number> | null;
  created_at: string;
};

export type DocumentUpload = {
  id: string;
  user_id: string;
  storage_path: string;
  original_filename: string;
  mime_type: string;
  status: DocumentStatus;
  error_message: string | null;
  created_at: string;
  updated_at: string;
};

export type ParsedStatementItem = {
  id: string;
  document_upload_id: string;
  user_id: string;
  item_type: ParsedItemType;
  raw_text: string | null;
  parsed_data: Record<string, unknown>;
  confidence: number | null;
  created_at: string;
};

export type AiInsight = {
  id: string;
  user_id: string;
  insight_type: string;
  title: string;
  body: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
  expires_at: string | null;
};

export type CashFlowEventType = "income" | "bill" | "transfer" | "planned_spend";

export type CashFlowFrequency =
  | "weekly"
  | "biweekly"
  | "semimonthly"
  | "monthly"
  | "quarterly"
  | "yearly"
  | "custom";

export type CashFlowSplitType = "fixed_amount" | "percentage" | "remainder";

export type CashFlowOccurrenceStatus = "scheduled" | "posted" | "skipped";

export type CashFlowIncomeSubtype = "salary" | "bonus" | "commission" | "side_income";

export type CashFlowBillSubtype =
  | "mortgage"
  | "auto_loan"
  | "student_loan"
  | "insurance"
  | "subscription"
  | "utility"
  | "credit_card"
  | "other";

export type CashFlowExpectedEffect =
  | { type: "account"; id: string; delta_cents: number }
  | { type: "debt"; id: string; delta_cents: number };

export type CashFlowRule = {
  id: string;
  user_id: string;
  name: string;
  event_type: CashFlowEventType;
  income_subtype: CashFlowIncomeSubtype | null;
  bill_subtype: CashFlowBillSubtype | null;
  frequency: CashFlowFrequency;
  custom_interval_days: number | null;
  amount_cents: number;
  amount_is_estimate: boolean;
  source_account_id: string | null;
  destination_account_id: string | null;
  debt_id: string | null;
  category_id: string | null;
  start_date: string;
  end_date: string | null;
  autopay: boolean;
  notes: string | null;
  is_active: boolean;
  weekly_dow: number | null;
  monthly_dom: number | null;
  semimonthly_second_dom: number | null;
  biweekly_anchor: string | null;
  created_at: string;
  updated_at: string;
};

export type CashFlowRuleSplit = {
  id: string;
  rule_id: string;
  position: number;
  split_type: CashFlowSplitType;
  amount_cents: number | null;
  percent: number | null;
  target_account_id: string;
};

export type CashFlowOccurrence = {
  id: string;
  user_id: string;
  rule_id: string;
  scheduled_date: string;
  expected_amount_cents: number;
  actual_amount_cents: number | null;
  status: CashFlowOccurrenceStatus;
  expected_effects: CashFlowExpectedEffect[];
  transaction_id: string | null;
  created_at: string;
  updated_at: string;
};
