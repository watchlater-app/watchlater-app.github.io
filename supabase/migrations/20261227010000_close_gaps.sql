-- Three gaps that only someone logged in could use.

-- 1. Removing someone also replaces the invite link. Otherwise they could come straight back with the old one.
create or replace function public.leave_group(g uuid, who uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.member_of(g);
  boss uuid;
begin
  select owner into boss from public.groups where id = g for update;
  if who <> me and boss is distinct from me then raise exception 'owner_only'; end if;
  delete from public.members where group_id = g and user_id = who;
  delete from public.seats s using public.rounds r where r.id = s.round_id and r.group_id = g and r.step <> 'done' and s.user_id = who;
  if who <> me then update public.groups set invite = replace(gen_random_uuid()::text, '-', '') where id = g; end if;
  if not exists (select 1 from public.members where group_id = g) then
    delete from public.groups where id = g;
  elsif boss is null or boss = who then
    update public.groups set owner = (select user_id from public.members where group_id = g order by joined_at limit 1) where id = g;
  end if;
end $$;

-- 2. A movie sent to a group must have everything the page shows, so a broken one can't break it for the others.
create or replace function public.good_title(t jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(t) = 'object' and t ->> 'id' ~ '^(movie|tv)-[0-9]{1,9}$' and octet_length(t::text) < 6000
    and jsonb_typeof(t -> 'title') = 'string' and t ->> 'kind' in ('Movie', 'Series') and jsonb_typeof(t -> 'overview') = 'string'
    and jsonb_typeof(t -> 'genres') = 'array' and not jsonb_path_exists(t, 'strict $.genres[*] ? (@.type() != "string")', '{}', true)
    and coalesce(t ->> 'poster', '/x.jpg') ~ '^/[A-Za-z0-9_-]+\.[a-z]+$' and coalesce(t ->> 'scene', '/x.jpg') ~ '^/[A-Za-z0-9_-]+\.[a-z]+$', false)
$$;

-- 3. A list holds up to 5,000 titles, so one account can't fill the database.
create function public.list_has_room() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.list_items where user_id = new.user_id) >= 5000
    and not exists (select 1 from public.list_items where user_id = new.user_id and title_id = new.title_id)
  then raise exception 'list_full'; end if;
  return new;
end $$;
revoke execute on function public.list_has_room() from public, anon, authenticated;
create trigger list_has_room before insert on public.list_items for each row execute function public.list_has_room();
