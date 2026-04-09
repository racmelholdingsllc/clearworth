-- Assets (separate from account balances), credit card account type, seed/review flags.

do $$ begin
  alter type public.account_type add value 'credit_card';
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.asset_type as enum (
    'real_estate',
    'vehicle',
    'cash_and_equivalents',
    'savings_goal',
    'investment',
    'other'
  );
exception
  when duplicate_object then null;
end $$;

alter table public.profiles
  add column if not exists seed_review_pending boolean not null default false;

alter table public.profiles
  add column if not exists seed_review_dismissed_at timestamptz;

alter table public.accounts
  add column if not exists needs_confirmation boolean not null default false;

alter table public.accounts
  add column if not exists is_seed_estimated boolean not null default false;

alter table public.debts
  add column if not exists lender text;

alter table public.debts
  add column if not exists status text not null default 'active';

alter table public.debts
  add column if not exists needs_confirmation boolean not null default false;

alter table public.debts
  add column if not exists is_seed_estimated boolean not null default false;

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  asset_type public.asset_type not null default 'other',
  estimated_value_cents bigint not null default 0,
  valuation_method text not null default 'user_provided',
  linked_liability_id uuid references public.debts (id) on delete set null,
  linked_account_id uuid references public.accounts (id) on delete set null,
  notes text,
  is_estimated boolean not null default true,
  needs_confirmation boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists assets_user_id_idx on public.assets (user_id);

drop trigger if exists assets_updated_at on public.assets;
create trigger assets_updated_at before update on public.assets
  for each row execute function public.set_updated_at();

alter table public.assets enable row level security;

create policy "assets_all_own" on public.assets for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
