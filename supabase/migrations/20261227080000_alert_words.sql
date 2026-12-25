-- Alerts say who suggested what. They are locked for one device, so the companies that deliver them can't read them.
-- Nobody had alerts on yet, so nothing is lost by asking for the two device keys from now on.
delete from public.alert_devices;
alter table public.alert_devices
  add column p256dh text not null check (p256dh ~ '^B[A-Za-z0-9_-]{86}$'),
  add column auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  add column last_from uuid;

drop function public.alerts_on(text);
create function public.alerts_on(device text, p256dh text, auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not logged in' using errcode = '42501'; end if;
  insert into public.alert_devices as d (endpoint, user_id, p256dh, auth) values (device, me, alerts_on.p256dh, alerts_on.auth)
  on conflict (endpoint) do update set user_id = me, p256dh = excluded.p256dh, auth = excluded.auth,
    last_at = case when d.user_id = me then d.last_at end, last_from = case when d.user_id = me then d.last_from end, added_at = now();
  delete from public.alert_devices d where d.user_id = me and d.endpoint not in (
    select x.endpoint from public.alert_devices x where x.user_id = me order by x.added_at desc, x.endpoint = device desc limit 10);
end $$;

/* The devices to alert, and what to say. Each suggestion counts once. After an alert, the same friend can't cause another one on that device for ten minutes. */
drop function public.claim_alert(uuid, uuid, text);
create function public.claim_alert(sender uuid, friend uuid, wanted text) returns table (endpoint text, p256dh text, auth text, who text, title text, scene text)
language plpgsql security definer set search_path = '' as $$
declare
  found_title jsonb;
begin
  update public.tips t set alerted = true
    where t.from_id = sender and t.to_id = friend and t.title_id = wanted and t.answer = 'new' and not t.alerted
    returning t.title into found_title;
  if found_title is null then return; end if;
  return query update public.alert_devices d set last_at = now(), last_from = sender
    where d.user_id = friend and (d.last_at is null or d.last_at < now() - interval '10 minutes' or d.last_from is distinct from sender)
    returning d.endpoint, d.p256dh, d.auth, (select p.name from public.profiles p where p.id = sender), left(found_title ->> 'title', 200), left(found_title ->> 'scene', 100);
end $$;

revoke execute on function public.alerts_on(text, text, text) from public, anon;
grant execute on function public.alerts_on(text, text, text) to authenticated;
revoke execute on function public.claim_alert(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_alert(uuid, uuid, text) to service_role;

-- A friend request alerts once too. Nothing can be suggested before it is accepted, so it shouldn't wait unseen.
alter table public.friendships add column alerted boolean not null default false;
create function public.claim_request(sender uuid, friend_code text) returns table (endpoint text, p256dh text, auth text, who text)
language plpgsql security definer set search_path = '' as $$
declare
  friend uuid;
begin
  update public.friendships f set alerted = true from public.profiles p
    where p.code = friend_code and f.to_id = p.id and f.from_id = sender and not f.accepted and not f.alerted returning f.to_id into friend;
  if friend is null then return; end if;
  return query update public.alert_devices d set last_at = now(), last_from = sender
    where d.user_id = friend and (d.last_at is null or d.last_at < now() - interval '10 minutes' or d.last_from is distinct from sender)
    returning d.endpoint, d.p256dh, d.auth, (select p.name from public.profiles p where p.id = sender);
end $$;
revoke execute on function public.claim_request(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_request(uuid, text) to service_role;
