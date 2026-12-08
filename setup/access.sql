-- #TEAMDNGL Grind Tracker: email-only access list. Run once in Supabase > SQL Editor.
create table if not exists public.access (
  email text primary key,
  gamer_tag text,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.access enable row level security;  -- no policies: the site can't read or change the table directly

-- request access: adds the email as not approved; returns 'new', 'pending' or 'approved'
create or replace function public.request_access(p_email text, p_tag text)
returns text language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(p_email)); r text;
begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 200 then raise exception 'invalid email'; end if;
  insert into access(email, gamer_tag) values (e, left(coalesce(trim(p_tag), ''), 40))
  on conflict (email) do nothing;
  if found then return 'new'; end if;
  select case when approved then 'approved' else 'pending' end into r from access where email = e;
  return r;
end $$;

-- check an email: returns 'approved', 'pending' or 'none'
create or replace function public.access_status(p_email text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select case when approved then 'approved' else 'pending' end
                   from access where email = lower(trim(p_email))), 'none');
$$;

revoke all on function public.request_access(text, text) from public;
revoke all on function public.access_status(text) from public;
grant execute on function public.request_access(text, text) to anon, authenticated;
grant execute on function public.access_status(text) to anon, authenticated;

-- bring across everyone from the old setup
insert into public.access (email, gamer_tag, approved)
select lower(u.email), p.gamer_tag, coalesce(p.approved, false)
from auth.users u left join public.profiles p on p.id = u.id
where u.email is not null
on conflict (email) do update set approved = public.access.approved or excluded.approved;

select email, gamer_tag, approved from public.access order by created_at;
