create table if not exists public.admin_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  badge_number text not null unique check (badge_number = '000'),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.admin_profiles
  drop constraint if exists admin_profiles_display_name_check;
update public.admin_profiles
  set display_name = 'Admin'
  where badge_number = '000';
alter table public.admin_profiles
  add constraint admin_profiles_display_name_check check (display_name = 'Admin');

alter table public.admin_profiles enable row level security;
revoke all on table public.admin_profiles from anon, authenticated;
grant select on table public.admin_profiles to authenticated;

drop policy if exists "Admins can read their own active profile" on public.admin_profiles;
create policy "Admins can read their own active profile"
  on public.admin_profiles
  for select
  to authenticated
  using (user_id = auth.uid() and is_active);

create or replace view public.admin_roster_public as
  select display_name
  from public.admin_profiles
  where is_active;
grant select on table public.admin_roster_public to anon, authenticated;

grant insert on table public.activity_logs to authenticated;
grant select on table public.activity_logs to authenticated;
drop policy if exists "Admins can read audit entries" on public.activity_logs;
create policy "Admins can read audit entries"
  on public.activity_logs
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.admin_profiles
      where user_id = auth.uid()
        and is_active
    )
  );

drop policy if exists "Admins can append their own audit entries" on public.activity_logs;
create policy "Admins can append their own audit entries"
  on public.activity_logs
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.admin_profiles
      where user_id = auth.uid()
        and is_active
        and officer_badge = 'ADMIN'
        and display_name = officer_name
    )
  );

-- Create a confirmed Auth user with the fixed internal email rahman-admin@lspd-mdt.local.
-- After that, run this profile insert once from the SQL editor:
-- insert into public.admin_profiles (user_id, display_name, badge_number)
-- select id, 'Admin', '000'
-- from auth.users
-- where email = 'rahman-admin@lspd-mdt.local'
-- on conflict (user_id) do update
-- set display_name = excluded.display_name, badge_number = excluded.badge_number;
