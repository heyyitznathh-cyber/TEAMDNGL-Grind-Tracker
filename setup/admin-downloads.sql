-- #TEAMDNGL Grind Tracker: lets the admin page (admin.html) show who downloaded the app.
-- Run once in Supabase > SQL Editor, after download.sql. Uses the same admin passcode.
create or replace function public.admin_downloads(p_pass text, p_limit int default 300)
returns table(email text, gamer_tag text, version text, at timestamptz)
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform admin_check(p_pass);
  return query
    select d.email, a.gamer_tag, d.version, d.at
    from download_log d left join access a on a.email = d.email
    order by d.at desc
    limit least(greatest(coalesce(p_limit, 300), 1), 2000);
end $$;

-- add someone and approve them straight away (for people you already know)
create or replace function public.admin_add(p_pass text, p_email text, p_tag text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare e text := lower(trim(p_email));
begin
  perform admin_check(p_pass);
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 200 then raise exception 'invalid email'; end if;
  insert into access(email, gamer_tag, approved) values (e, left(coalesce(trim(p_tag), ''), 40), true)
  on conflict (email) do update set approved = true,
    gamer_tag = coalesce(nullif(left(trim(p_tag), 40), ''), access.gamer_tag);
end $$;

revoke all on function public.admin_downloads(text, int) from public;
revoke all on function public.admin_add(text, text, text) from public;
grant execute on function public.admin_downloads(text, int) to anon, authenticated;
grant execute on function public.admin_add(text, text, text) to anon, authenticated;
