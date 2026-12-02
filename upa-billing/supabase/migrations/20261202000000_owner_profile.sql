-- Owner account support for the login page.
--
-- The owner's email/password account itself lives in Supabase Auth (auth.users)
-- and is created in the dashboard: Authentication -> Users -> Add user.
-- Passwords are never stored in this repository.
--
-- This migration adds a profiles table so the owner can sign in with a
-- username ("Edralyn") as well as an email, and so the app can check that
-- whoever signed in is the owner.

create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null,
  role       text not null default 'owner' check (role in ('owner')),
  created_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username));

alter table public.profiles enable row level security;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

-- Turns a username into the email Supabase Auth needs for sign-in.
-- Runs with elevated rights so the login page (not signed in yet) can call it,
-- but it only ever returns the single matching email, never the table.
create or replace function public.email_for_username(p_username text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.email
  from public.profiles p
  join auth.users u on u.id = p.id
  where lower(p.username) = lower(trim(p_username))
  limit 1;
$$;

revoke all on function public.email_for_username(text) from public;
grant execute on function public.email_for_username(text) to anon, authenticated;

-- Link the owner's Auth account to the username "Edralyn".
-- Safe to run again: if you create the Auth user after this migration,
-- re-run just this statement in the SQL editor.
insert into public.profiles (id, username, role)
select id, 'Edralyn', 'owner'
from auth.users
where lower(email) = 'cruzedralyn47@gmail.com'
on conflict (id) do update set username = excluded.username, role = excluded.role;
