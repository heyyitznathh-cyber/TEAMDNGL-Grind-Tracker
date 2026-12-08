-- Post every new Grind Tracker request into a private Discord channel.
-- 1) Replace PASTE_YOUR_WEBHOOK_URL_HERE below with your channel's webhook URL (keep the quotes).
-- 2) Run in Supabase > SQL Editor.
create extension if not exists pg_net;

create or replace function public.discord_new_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'PASTE_YOUR_WEBHOOK_URL_HERE',
    body := jsonb_build_object(
      'username', 'Grind Tracker',
      'content', '**New Grind Tracker request**' || chr(10) ||
                 'Gamer tag: ' || coalesce(nullif(new.gamer_tag, ''), '(none)') || chr(10) ||
                 'Email: ' || new.email || chr(10) ||
                 'Approve: Supabase > Table Editor > access > approved = TRUE'
    ),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  return new;
end $$;

drop trigger if exists discord_new_request on public.access;
create trigger discord_new_request after insert on public.access
for each row execute function public.discord_new_request();
