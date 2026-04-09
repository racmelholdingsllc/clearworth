-- Cash Flow: recurring rules, optional split routing, scheduled occurrences, forecasting hooks.

do $$ begin
  create type public.cash_flow_event_type as enum (
    'income', 'bill', 'transfer', 'planned_spend'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.cash_flow_frequency as enum (
    'weekly', 'biweekly', 'semimonthly', 'monthly', 'quarterly', 'yearly', 'custom'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.cash_flow_split_type as enum (
    'fixed_amount', 'percentage', 'remainder'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.cash_flow_occurrence_status as enum (
    'scheduled', 'posted', 'skipped'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.cash_flow_income_subtype as enum (
    'salary', 'bonus', 'commission', 'side_income'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.cash_flow_bill_subtype as enum (
    'mortgage', 'auto_loan', 'student_loan', 'insurance', 'subscription', 'utility', 'credit_card', 'other'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists public.cash_flow_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  event_type public.cash_flow_event_type not null,
  income_subtype public.cash_flow_income_subtype,
  bill_subtype public.cash_flow_bill_subtype,
  frequency public.cash_flow_frequency not null,
  custom_interval_days smallint check (custom_interval_days is null or custom_interval_days > 0),
  amount_cents bigint not null default 0,
  amount_is_estimate boolean not null default false,
  source_account_id uuid references public.accounts (id) on delete set null,
  destination_account_id uuid references public.accounts (id) on delete set null,
  debt_id uuid references public.debts (id) on delete set null,
  category_id uuid references public.categories (id) on delete set null,
  start_date date not null,
  end_date date,
  autopay boolean not null default false,
  notes text,
  is_active boolean not null default true,
  weekly_dow smallint check (weekly_dow is null or (weekly_dow >= 0 and weekly_dow <= 6)),
  monthly_dom smallint check (monthly_dom is null or (monthly_dom >= 1 and monthly_dom <= 31)),
  semimonthly_second_dom smallint check (semimonthly_second_dom is null or (semimonthly_second_dom >= 1 and semimonthly_second_dom <= 31)),
  biweekly_anchor date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cash_flow_rules_user_idx on public.cash_flow_rules (user_id);
create index if not exists cash_flow_rules_user_active_idx on public.cash_flow_rules (user_id, is_active);

create table if not exists public.cash_flow_rule_splits (
  id uuid primary key default gen_random_uuid(),
  rule_id uuid not null references public.cash_flow_rules (id) on delete cascade,
  position smallint not null check (position >= 0),
  split_type public.cash_flow_split_type not null,
  amount_cents bigint check (amount_cents is null or amount_cents >= 0),
  percent numeric(7, 4) check (percent is null or (percent >= 0 and percent <= 100)),
  target_account_id uuid not null references public.accounts (id) on delete cascade,
  unique (rule_id, position)
);

create index if not exists cash_flow_rule_splits_rule_idx on public.cash_flow_rule_splits (rule_id);

create table if not exists public.cash_flow_occurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  rule_id uuid not null references public.cash_flow_rules (id) on delete cascade,
  scheduled_date date not null,
  expected_amount_cents bigint not null default 0,
  actual_amount_cents bigint,
  status public.cash_flow_occurrence_status not null default 'scheduled',
  expected_effects jsonb not null default '[]'::jsonb,
  transaction_id uuid references public.transactions (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (rule_id, scheduled_date)
);

create index if not exists cash_flow_occurrences_user_date_idx
  on public.cash_flow_occurrences (user_id, scheduled_date);
create index if not exists cash_flow_occurrences_rule_idx on public.cash_flow_occurrences (rule_id);

drop trigger if exists cash_flow_rules_updated_at on public.cash_flow_rules;
create trigger cash_flow_rules_updated_at before update on public.cash_flow_rules
  for each row execute function public.set_updated_at();

drop trigger if exists cash_flow_occurrences_updated_at on public.cash_flow_occurrences;
create trigger cash_flow_occurrences_updated_at before update on public.cash_flow_occurrences
  for each row execute function public.set_updated_at();

alter table public.cash_flow_rules enable row level security;
alter table public.cash_flow_rule_splits enable row level security;
alter table public.cash_flow_occurrences enable row level security;

create policy "cash_flow_rules_all_own" on public.cash_flow_rules for all using (auth.uid() = user_id);

create policy "cash_flow_rule_splits_all_own" on public.cash_flow_rule_splits for all
  using (
    exists (
      select 1 from public.cash_flow_rules r
      where r.id = cash_flow_rule_splits.rule_id and r.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.cash_flow_rules r
      where r.id = cash_flow_rule_splits.rule_id and r.user_id = auth.uid()
    )
  );

create policy "cash_flow_occurrences_all_own" on public.cash_flow_occurrences for all using (auth.uid() = user_id);
