-- #TEAMDNGL Grind Tracker: who downloaded the app and when. Run once in Supabase > SQL Editor.
create table if not exists public.download_log (
  id bigserial primary key,
  email text not null,
  version text,
  at timestamptz not null default now()
);
alter table public.download_log enable row level security;  -- only you (in Supabase) can see it

-- see the latest downloads:
-- select email, version, at from public.download_log order by at desc limit 50;
