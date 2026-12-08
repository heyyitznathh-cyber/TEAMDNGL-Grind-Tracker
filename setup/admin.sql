-- Admin panel for the Grind Tracker. Run once in Supabase > SQL Editor.
-- FIRST change CHANGE-THIS-PASSCODE (near the bottom) to your own long passcode.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.admin_pass (id int primary key default 1 check (id = 1), pass_hash text not null);
alter table public.admin_pass enable row level security;  -- nobody can read it from the site

create or replace function public.admin_check(p_pass text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from admin_pass where pass_hash = crypt(coalesce(p_pass, ''), pass_hash)) then
    perform pg_sleep(1);  -- slows down guessing
    raise exception 'wrong passcode';
  end if;
end $$;

create or replace function public.admin_list(p_pass text)
returns table(email text, gamer_tag text, approved boolean, created_at timestamptz)
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_check(p_pass);
  return query select a.email, a.gamer_tag, a.approved, a.created_at from access a order by a.created_at desc;
end $$;

create or replace function public.admin_set(p_pass text, p_email text, p_approved boolean) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_check(p_pass);
  update access set approved = p_approved where email = lower(trim(p_email));
end $$;

create or replace function public.admin_remove(p_pass text, p_email text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_check(p_pass);
  delete from access where email = lower(trim(p_email));
end $$;

-- simpler email check for requests
create or replace function public.request_access(p_email text, p_tag text)
returns text language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(p_email)); r text;
begin
  if e not like '%_@_%._%' or position(' ' in e) > 0 or length(e) > 200 then raise exception 'invalid email'; end if;
  insert into access(email, gamer_tag) values (e, left(coalesce(trim(p_tag), ''), 40)) on conflict (email) do nothing;
  if found then return 'new'; end if;
  select case when approved then 'approved' else 'pending' end into r from access where email = e;
  return r;
end $$;

revoke all on function public.admin_check(text) from public, anon, authenticated;
grant execute on function public.admin_list(text) to anon, authenticated;
grant execute on function public.admin_set(text, text, boolean) to anon, authenticated;
grant execute on function public.admin_remove(text, text) to anon, authenticated;
grant execute on function public.request_access(text, text) to anon, authenticated;

-- your passcode (run this part again any time to change it)
insert into public.admin_pass (id, pass_hash) values (1, extensions.crypt('CHANGE-THIS-PASSCODE', extensions.gen_salt('bf')))
on conflict (id) do update set pass_hash = excluded.pass_hash;
