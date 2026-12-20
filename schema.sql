create extension if not exists pgcrypto;

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'הבית שלנו',
  invite_code text unique not null default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid references public.households(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  display_name text not null,
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table if not exists public.household_snapshots (
  household_id uuid primary key references public.households(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_snapshots enable row level security;

create or replace function public.is_household_member(target_household uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.household_members where household_id = target_household and user_id = auth.uid());
$$;

create or replace function public.create_household_for_user(display_name text default 'יצחק')
returns uuid language plpgsql security definer set search_path = public as $$
declare new_household uuid;
begin
  insert into public.households(name) values ('הבית שלנו') returning id into new_household;
  insert into public.household_members(household_id, user_id, display_name) values (new_household, auth.uid(), display_name);
  insert into public.household_snapshots(household_id) values (new_household);
  return new_household;
end; $$;

create or replace function public.join_household_by_code(code text, display_name text default 'מוריה')
returns uuid language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  select id into target from public.households where invite_code = upper(trim(code));
  if target is null then raise exception 'קוד הזמנה לא נמצא'; end if;
  insert into public.household_members(household_id, user_id, display_name) values (target, auth.uid(), display_name) on conflict do nothing;
  return target;
end; $$;

drop policy if exists "members can view households" on public.households;
drop policy if exists "members can view members" on public.household_members;
drop policy if exists "members can view snapshot" on public.household_snapshots;
drop policy if exists "members can write snapshot" on public.household_snapshots;

create policy "members can view households" on public.households for select using (public.is_household_member(id));
create policy "members can view members" on public.household_members for select using (public.is_household_member(household_id));
create policy "members can view snapshot" on public.household_snapshots for select using (public.is_household_member(household_id));
create policy "members can write snapshot" on public.household_snapshots for all using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));

grant select on public.households, public.household_members, public.household_snapshots to authenticated;
grant insert, update, delete on public.household_snapshots to authenticated;
grant execute on function public.create_household_for_user(text), public.join_household_by_code(text, text) to authenticated;
