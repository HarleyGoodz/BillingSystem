-- Tenants: one row per tenant living in a room.
-- Only the owner (profiles.role = 'owner') can read or change this table.

create table if not exists public.tenants (
  id                   uuid primary key default gen_random_uuid(),
  room_number          int  not null check (room_number between 1 and 10),
  full_name            text not null check (length(trim(full_name)) > 0),
  phone                text not null,
  move_in_date         date not null,
  deposit_amount       numeric(10, 2) not null default 0 check (deposit_amount >= 0),
  deposit_paid         boolean not null default false,
  billing_period_start date not null,
  billing_period_end   date not null,
  due_date             date not null,
  occupants            int  not null default 1 check (occupants between 1 and 20),
  moved_out_at         date,
  created_at           timestamptz not null default now(),

  constraint tenants_period_order check (billing_period_end >= billing_period_start),
  constraint tenants_due_after_start check (due_date >= billing_period_start)
);

-- A room can only have one current tenant (one who hasn't moved out).
create unique index if not exists tenants_one_current_per_room
  on public.tenants (room_number)
  where moved_out_at is null;

alter table public.tenants enable row level security;

-- True when the signed-in user is the owner.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'owner'
  );
$$;

revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to authenticated;

drop policy if exists "Owner manages tenants" on public.tenants;
create policy "Owner manages tenants"
  on public.tenants for all
  to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));