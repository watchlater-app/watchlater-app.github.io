-- Optional alerts on someone's own device when a friend suggests something. Off until they turn them on.

create table public.alert_devices (
  endpoint text primary key check (char_length(endpoint) <= 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[!-~]+$'),
  user_id uuid not null references public.profiles on delete cascade,
  last_at timestamptz,
  added_at timestamptz not null default now()
);
create index alert_devices_user on public.alert_devices (user_id);

-- The key that proves an alert comes from WatchLater. The alerts function makes it once, and only that function can read it.
create table public.alert_key (
  one boolean primary key default true check (one),
  jwk jsonb not null
);
alter table public.tips add column alerted boolean not null default false;

alter table public.alert_devices enable row level security;
alter table public.alert_key enable row level security;
revoke all on public.alert_devices, public.alert_key from anon, authenticated;

/* Turns alerts on for this device. Someone's ten newest devices are kept. */
create function public.alerts_on(device text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not logged in' using errcode = '42501'; end if;
  insert into public.alert_devices as d (endpoint, user_id) values (device, me)
  on conflict (endpoint) do update set user_id = me, last_at = case when d.user_id = me then d.last_at end, added_at = now();
  delete from public.alert_devices d where d.user_id = me and d.endpoint not in (
    select x.endpoint from public.alert_devices x where x.user_id = me order by x.added_at desc, x.endpoint = device desc limit 10);
end $$;

create function public.alerts_off(device text) returns void
language sql security definer set search_path = '' as $$
  delete from public.alert_devices where endpoint = device and user_id = auth.uid()
$$;

/* The devices to alert about a suggestion. Each suggestion counts once, and a device is left alone for ten minutes after an alert. */
create function public.claim_alert(sender uuid, friend uuid, wanted text) returns setof text
language plpgsql security definer set search_path = '' as $$
begin
  update public.tips t set alerted = true
    where t.from_id = sender and t.to_id = friend and t.title_id = wanted and t.answer = 'new' and not t.alerted;
  if not found then return; end if;
  return query update public.alert_devices d set last_at = now()
    where d.user_id = friend and (d.last_at is null or d.last_at < now() - interval '10 minutes') returning d.endpoint;
end $$;

/* Keeps the first key ever offered and returns that one. */
create function public.keep_alert_key(offered jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if offered is not null then insert into public.alert_key (jwk) values (offered) on conflict do nothing; end if;
  return (select k.jwk from public.alert_key k);
end $$;

create function public.forget_devices(gone text[]) returns void
language sql security definer set search_path = '' as $$
  delete from public.alert_devices where endpoint = any(gone)
$$;

revoke execute on function public.alerts_on(text), public.alerts_off(text) from public, anon;
grant execute on function public.alerts_on(text), public.alerts_off(text) to authenticated;
revoke execute on function public.claim_alert(uuid, uuid, text), public.keep_alert_key(jsonb), public.forget_devices(text[]) from public, anon, authenticated;
grant execute on function public.claim_alert(uuid, uuid, text), public.keep_alert_key(jsonb), public.forget_devices(text[]) to service_role;
