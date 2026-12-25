-- Friends find each other with an ID they choose to share. Nobody can browse or search for people.

-- 8 characters without I, O, 0 or 1, which are easy to mix up.
create function public.new_friend_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', get_byte(u.b, i) % 32 + 1, 1), '')
  from (select uuid_send(gen_random_uuid()) as b) u, unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) as i
$$;
revoke execute on function public.new_friend_code() from public, anon, authenticated;

alter table public.profiles add column code text not null unique default public.new_friend_code();

create table public.friendships (
  from_id uuid not null references public.profiles on delete cascade,
  to_id uuid not null references public.profiles on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create unique index friendships_one_per_pair on public.friendships (least(from_id, to_id), greatest(from_id, to_id));
create index friendships_to on public.friendships (to_id);

alter table public.friendships enable row level security;
revoke all on public.friendships from anon, authenticated;
grant select, delete, update (accepted) on public.friendships to authenticated;

create policy "People see their own friendships" on public.friendships
  for select to authenticated using ((select auth.uid()) in (from_id, to_id));
create policy "Either side can end it" on public.friendships
  for delete to authenticated using ((select auth.uid()) in (from_id, to_id));
create policy "Only the person asked can accept" on public.friendships
  for update to authenticated using ((select auth.uid()) = to_id) with check ((select auth.uid()) = to_id);

-- You see yourself, your friends, and people who asked you. Asking someone doesn't show you who they are.
drop policy "People read their own profile" on public.profiles;
create policy "People read themselves, friends and requests" on public.profiles
  for select to authenticated using (
    (select auth.uid()) = id
    or exists (
      select 1 from public.friendships f
      where (f.to_id = (select auth.uid()) and f.from_id = profiles.id)
         or (f.from_id = (select auth.uid()) and f.to_id = profiles.id and f.accepted)
    )
  );

-- Adding by ID is the only way to start a friendship. If they already asked you, this accepts.
create function public.add_friend(friend_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  them uuid;
begin
  if me is null then raise exception 'not logged in' using errcode = '42501'; end if;
  select id into them from public.profiles
    where code = upper(regexp_replace(friend_code, '[^A-Za-z0-9]', '', 'g'));
  if them is null then return 'unknown'; end if;
  if them = me then return 'self'; end if;
  update public.friendships set accepted = true where from_id = them and to_id = me;
  if found then return 'friends'; end if;
  insert into public.friendships (from_id, to_id) values (me, them) on conflict do nothing;
  if exists (select 1 from public.friendships where from_id = me and to_id = them and accepted) then return 'friends'; end if;
  return 'asked';
end $$;
revoke execute on function public.add_friend(text) from public, anon;
grant execute on function public.add_friend(text) to authenticated;
