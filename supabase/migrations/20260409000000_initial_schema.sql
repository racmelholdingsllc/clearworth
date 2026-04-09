-- ClearWorth initial schema: profiles, accounts, categories, transactions, debts, bills,
-- net worth snapshots, documents, parsed statement items, AI insights.
-- Run with Supabase CLI: supabase db push

-- Account types
do $$ begin
  create type public.account_type as enum (
    'checking', 'savings', 'investment', 'retirement', 'crypto', 'other'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.debt_type as enum (
    'credit_card', 'auto_loan', 'mortgage', 'student_loan', 'installment', 'other'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.document_status as enum (
    'pending', 'processing', 'completed', 'failed'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.parsed_item_type as enum (
    'balance', 'due_date', 'transaction'
  );
exception
  when duplicate_object then null;
end $$;

-- Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  default_currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  parent_id uuid references public.categories (id) on delete set null,
  color text,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  institution text,
  type public.account_type not null default 'other',
  currency text not null default 'USD',
  balance_cents bigint not null default 0,
  last_reconciled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists accounts_user_id_idx on public.accounts (user_id);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  account_id uuid not null references public.accounts (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  amount_cents bigint not null,
  description text not null default '',
  occurred_on date not null default (current_date),
  is_recurring boolean not null default false,
  recurring_pattern text,
  merchant text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists transactions_user_occurred_idx
  on public.transactions (user_id, occurred_on desc);
create index if not exists transactions_account_idx on public.transactions (account_id);

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  debt_type public.debt_type not null default 'other',
  original_balance_cents bigint not null default 0,
  balance_cents bigint not null default 0,
  interest_rate_apr numeric(7, 4) not null default 0,
  minimum_payment_cents bigint not null default 0,
  due_day_of_month smallint check (due_day_of_month is null or (due_day_of_month >= 1 and due_day_of_month <= 31)),
  maturity_date date,
  linked_account_id uuid references public.accounts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists debts_user_id_idx on public.debts (user_id);

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  amount_cents bigint not null default 0,
  due_date date not null,
  recurring text,
  debt_id uuid references public.debts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bills_user_due_idx on public.bills (user_id, due_date);

create table if not exists public.net_worth_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  snapshot_month date not null,
  net_worth_cents bigint not null,
  assets_cents bigint not null,
  liabilities_cents bigint not null,
  breakdown jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, snapshot_month)
);

create index if not exists net_worth_snapshots_user_idx on public.net_worth_snapshots (user_id, snapshot_month desc);

create table if not exists public.document_uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null,
  original_filename text not null,
  mime_type text not null,
  status public.document_status not null default 'pending',
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists document_uploads_user_idx on public.document_uploads (user_id, created_at desc);

create table if not exists public.parsed_statement_items (
  id uuid primary key default gen_random_uuid(),
  document_upload_id uuid not null references public.document_uploads (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_type public.parsed_item_type not null,
  raw_text text,
  parsed_data jsonb not null default '{}',
  confidence numeric(5, 4),
  created_at timestamptz not null default now()
);

create index if not exists parsed_items_doc_idx on public.parsed_statement_items (document_upload_id);

create table if not exists public.ai_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  insight_type text not null,
  title text not null,
  body text not null,
  metadata jsonb default '{}',
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create index if not exists ai_insights_user_idx on public.ai_insights (user_id, created_at desc);

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists categories_updated_at on public.categories;
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

drop trigger if exists accounts_updated_at on public.accounts;
create trigger accounts_updated_at before update on public.accounts
  for each row execute function public.set_updated_at();

drop trigger if exists transactions_updated_at on public.transactions;
create trigger transactions_updated_at before update on public.transactions
  for each row execute function public.set_updated_at();

drop trigger if exists debts_updated_at on public.debts;
create trigger debts_updated_at before update on public.debts
  for each row execute function public.set_updated_at();

drop trigger if exists bills_updated_at on public.bills;
create trigger bills_updated_at before update on public.bills
  for each row execute function public.set_updated_at();

drop trigger if exists document_uploads_updated_at on public.document_uploads;
create trigger document_uploads_updated_at before update on public.document_uploads
  for each row execute function public.set_updated_at();

-- New user -> profile
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.accounts enable row level security;
alter table public.transactions enable row level security;
alter table public.debts enable row level security;
alter table public.bills enable row level security;
alter table public.net_worth_snapshots enable row level security;
alter table public.document_uploads enable row level security;
alter table public.parsed_statement_items enable row level security;
alter table public.ai_insights enable row level security;

create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert
  with check (auth.uid() = id);

create policy "categories_all_own" on public.categories for all using (auth.uid() = user_id);

create policy "accounts_all_own" on public.accounts for all using (auth.uid() = user_id);

create policy "transactions_all_own" on public.transactions for all using (auth.uid() = user_id);

create policy "debts_all_own" on public.debts for all using (auth.uid() = user_id);

create policy "bills_all_own" on public.bills for all using (auth.uid() = user_id);

create policy "snapshots_all_own" on public.net_worth_snapshots for all using (auth.uid() = user_id);

create policy "documents_all_own" on public.document_uploads for all using (auth.uid() = user_id);

create policy "parsed_items_all_own" on public.parsed_statement_items for all using (auth.uid() = user_id);

create policy "ai_insights_all_own" on public.ai_insights for all using (auth.uid() = user_id);

-- Storage bucket for statements (create via dashboard or SQL)
insert into storage.buckets (id, name, public)
values ('statements', 'statements', false)
on conflict (id) do nothing;

create policy "Users upload own statements"
on storage.objects for insert
with check (
  bucket_id = 'statements'
  and split_part(name, '/', 1) = auth.uid()::text
);

create policy "Users read own statements"
on storage.objects for select
using (
  bucket_id = 'statements'
  and split_part(name, '/', 1) = auth.uid()::text
);

create policy "Users delete own statements"
on storage.objects for delete
using (
  bucket_id = 'statements'
  and split_part(name, '/', 1) = auth.uid()::text
);
