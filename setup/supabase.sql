-- #TEAMDNGL Grind Tracker: run this once in Supabase > SQL Editor > New query > Run
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  gamer_tag text,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
-- people can read only their own row
drop policy if exists "read own" on public.profiles;
create policy "read own" on public.profiles for select using (auth.uid() = id);
-- people can create only their own row, and only as not approved
drop policy if exists "request own" on public.profiles;
create policy "request own" on public.profiles for insert with check (auth.uid() = id and approved = false);
-- no update/delete policies: only you (in the dashboard) can approve or remove people
