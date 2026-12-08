-- #TEAMDNGL Grind Tracker: cloud save. Run once in Supabase > SQL Editor.
create table if not exists public.grind_data (
  email text primary key references public.access(email) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.grind_data enable row level security;  -- the site can't read or change it directly

-- save someone's grinds (approved people only)
create or replace function public.save_grind(p_email text, p_data jsonb)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(p_email));
begin
  if not exists (select 1 from access where email = e and approved) then raise exception 'not approved'; end if;
  if pg_column_size(p_data) > 5000000 then raise exception 'too big'; end if;
  insert into grind_data(email, data, updated_at) values (e, p_data, now())
  on conflict (email) do update set data = excluded.data, updated_at = now();
  return now();
end $$;

-- load someone's grinds (approved people only)
create or replace function public.load_grind(p_email text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare e text := lower(trim(p_email)); r jsonb;
begin
  if not exists (select 1 from access where email = e and approved) then raise exception 'not approved'; end if;
  select jsonb_build_object('data', data, 'updated', updated_at) into r from grind_data where email = e;
  return r;
end $$;

revoke all on function public.save_grind(text, jsonb) from public;
revoke all on function public.load_grind(text) from public;
grant execute on function public.save_grind(text, jsonb) to anon, authenticated;
grant execute on function public.load_grind(text) to anon, authenticated;
