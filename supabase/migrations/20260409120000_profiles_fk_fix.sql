-- Fix: accounts.user_id (and other tables) reference public.profiles(id).
-- If signup ran before the trigger existed or the trigger failed, there is no profile row and inserts fail with:
--   violates foreign key constraint "accounts_user_id_fkey"

-- 1) Backfill profiles for any auth user missing a row (runs as migration owner; bypasses RLS).
insert into public.profiles (id, display_name)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1))
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

-- 2) Let the signed-in user insert only their own profile (self-heal if trigger ever misses).
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert
  with check (auth.uid() = id);

-- 3) Make the auth trigger idempotent so duplicate signups / replays do not error.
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
