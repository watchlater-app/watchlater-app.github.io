-- Groups, their shared list, and movie nights.
-- Nobody touches these tables directly. Every read and change goes through a function below that checks who is asking.

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 30),
  owner uuid references public.profiles on delete set null,
  invite text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

create table public.members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  joined_at timestamptz not null default clock_timestamp(),
  primary key (group_id, user_id)
);
create index members_user on public.members (user_id);

create table public.shared_titles (
  group_id uuid not null references public.groups on delete cascade,
  title_id text not null,
  title jsonb not null,
  added_by uuid references public.profiles on delete set null,
  added_at timestamptz not null default clock_timestamp(),
  primary key (group_id, title_id)
);

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  step text not null default 'suggest' check (step in ('suggest', 'cut', 'vote', 'done')),
  started_at timestamptz not null default now(),
  touched_at timestamptz not null default now(),
  moved_by uuid references public.profiles on delete set null,
  moved_at timestamptz,
  winner jsonb,
  tied boolean not null default false,
  check ((step = 'done') = (winner is not null))
);
create unique index rounds_one_open on public.rounds (group_id) where step <> 'done';
create index rounds_group on public.rounds (group_id, started_at desc);

-- One row per person who took part tonight, or said they won't.
create table public.seats (
  round_id uuid not null references public.rounds on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  away boolean not null default false,
  cut text,
  ballot text,
  seated_at timestamptz not null default clock_timestamp(),
  primary key (round_id, user_id),
  check (not away or (cut is null and ballot is null))
);
create unique index seats_cut_once on public.seats (round_id, cut);

create table public.suggestions (
  round_id uuid not null,
  user_id uuid not null,
  title_id text not null,
  title jsonb not null,
  at timestamptz not null default clock_timestamp(),
  primary key (round_id, user_id, title_id),
  foreign key (round_id, user_id) references public.seats on delete cascade
);

alter table public.groups enable row level security;
alter table public.members enable row level security;
alter table public.shared_titles enable row level security;
alter table public.rounds enable row level security;
alter table public.seats enable row level security;
alter table public.suggestions enable row level security;
revoke all on public.groups, public.members, public.shared_titles, public.rounds, public.seats, public.suggestions from anon, authenticated;

-- Helpers ------------------------------------------------------------------------------------------------------

/* Who is asking, if they belong to this group. A stranger gets the same answer as for a group that doesn't exist. */
create function public.member_of(g uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.members where group_id = g and user_id = auth.uid()) then
    raise exception 'no_group';
  end if;
  return auth.uid();
end $$;

create function public.good_title(t jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(t) = 'object' and t ->> 'id' ~ '^(movie|tv)-[0-9]{1,9}$' and octet_length(t::text) < 6000, false)
$$;

/* Locks the round, so two phones can't change it at the same moment, and checks the step it is on. */
create function public.lock_round(r uuid, wanted text) returns public.rounds
language plpgsql security definer set search_path = '' as $$
declare
  found_round public.rounds;
begin
  select * into found_round from public.rounds where id = r for update;
  if not found then raise exception 'no_group'; end if;
  perform public.member_of(found_round.group_id);
  if found_round.step <> wanted then raise exception 'moved_on'; end if;
  return found_round;
end $$;

/* Movies still on the table, in the order they were first suggested. */
create function public.on_table(r uuid) returns table (title_id text, title jsonb, first_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.title_id, (array_agg(s.title order by s.at))[1], min(s.at)
  from public.suggestions s
  where s.round_id = r and not exists (select 1 from public.seats x where x.round_id = r and x.cut = s.title_id)
  group by s.title_id
$$;

create function public.most_suggestions(g uuid) returns int
language sql stable security definer set search_path = '' as $$
  select case when count(*) > 5 then 1 else 2 end::int from public.members where group_id = g
$$;

-- Groups -------------------------------------------------------------------------------------------------------

create function public.create_group(group_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g uuid;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'not_logged_in'; end if;
  if (select count(*) from public.members where user_id = me) >= 20 then raise exception 'too_many_groups'; end if;
  insert into public.groups (name, owner) values (btrim(group_name), me) returning id into g;
  insert into public.members (group_id, user_id) values (g, me);
  return g;
end $$;

/* What someone sees after opening an invite link, also before they have an account. */
create function public.invite_info(code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', g.name,
    'full', (select count(*) from public.members m where m.group_id = g.id) >= 10,
    'people', (select jsonb_agg(jsonb_build_object('name', p.name, 'color', p.color, 'face', p.face) order by m.joined_at)
               from public.members m join public.profiles p on p.id = m.user_id where m.group_id = g.id))
  from public.groups g where g.invite = code
$$;

create function public.join_group(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g uuid;
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'not_logged_in'; end if;
  select id into g from public.groups where invite = code for update;
  if g is null then raise exception 'no_invite'; end if;
  if exists (select 1 from public.members where group_id = g and user_id = me) then return g; end if;
  if (select count(*) from public.members where group_id = g) >= 10 then raise exception 'group_full'; end if;
  if (select count(*) from public.members where user_id = me) >= 20 then raise exception 'too_many_groups'; end if;
  insert into public.members (group_id, user_id) values (g, me);
  return g;
end $$;

create function public.rename_group(g uuid, group_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.member_of(g);
  update public.groups set name = btrim(group_name) where id = g and owner = auth.uid();
  if not found then raise exception 'owner_only'; end if;
end $$;

/* Makes the old link stop working. */
create function public.new_invite(g uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.member_of(g);
  update public.groups set invite = replace(gen_random_uuid()::text, '-', '') where id = g and owner = auth.uid();
  if not found then raise exception 'owner_only'; end if;
end $$;

/* Leave, or remove someone from a group you own. The last one out closes the group. */
create function public.leave_group(g uuid, who uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.member_of(g);
  boss uuid;
begin
  select owner into boss from public.groups where id = g for update;
  if who <> me and boss is distinct from me then raise exception 'owner_only'; end if;
  delete from public.members where group_id = g and user_id = who;
  delete from public.seats s using public.rounds r where r.id = s.round_id and r.group_id = g and r.step <> 'done' and s.user_id = who;
  if not exists (select 1 from public.members where group_id = g) then
    delete from public.groups where id = g;
  elsif boss is null or boss = who then
    update public.groups set owner = (select user_id from public.members where group_id = g order by joined_at limit 1) where id = g;
  end if;
end $$;

create function public.share_title(g uuid, t jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.member_of(g);
begin
  if not public.good_title(t) then raise exception 'bad_title'; end if;
  if (select count(*) from public.shared_titles where group_id = g) >= 300 then raise exception 'list_full'; end if;
  insert into public.shared_titles (group_id, title_id, title, added_by) values (g, t ->> 'id', t, me) on conflict do nothing;
end $$;

create function public.unshare_title(g uuid, t text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.member_of(g);
begin
  delete from public.shared_titles where group_id = g and title_id = t and (added_by = me or added_by is null);
end $$;

-- Movie night --------------------------------------------------------------------------------------------------

/* Your suggestions for tonight. The first one starts the night, and suggesting gives you a seat. */
create function public.suggest(g uuid, picks jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.member_of(g);
  r public.rounds;
begin
  if jsonb_typeof(picks) is distinct from 'array' then raise exception 'bad_title'; end if;
  if jsonb_array_length(picks) not between 1 and public.most_suggestions(g) then raise exception 'too_many'; end if;
  if exists (select 1 from jsonb_array_elements(picks) p where not public.good_title(p)) then raise exception 'bad_title'; end if;
  perform 1 from public.groups where id = g for update;
  select * into r from public.rounds where group_id = g and step <> 'done' for update;
  if not found then insert into public.rounds (group_id) values (g) returning * into r; end if;
  if r.step <> 'suggest' then raise exception 'moved_on'; end if;
  insert into public.seats (round_id, user_id) values (r.id, me) on conflict (round_id, user_id) do update set away = false;
  delete from public.suggestions where round_id = r.id and user_id = me;
  insert into public.suggestions (round_id, user_id, title_id, title)
    select r.id, me, p ->> 'id', p from jsonb_array_elements(picks) p on conflict do nothing;
  update public.rounds set touched_at = now() where id = r.id;
end $$;

/* "Not tonight". Taking part later brings you back by itself. */
create function public.not_tonight(r uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  it public.rounds;
begin
  select * into it from public.rounds where id = r for update;
  if not found then raise exception 'no_group'; end if;
  perform public.member_of(it.group_id);
  if it.step = 'done' then raise exception 'moved_on'; end if;
  if exists (select 1 from public.seats where round_id = r and user_id = auth.uid() and not away) then raise exception 'already_seated'; end if;
  insert into public.seats (round_id, user_id, away) values (r, auth.uid(), true) on conflict do nothing;
end $$;

/* Cross one movie out. It stays that way, and two movies always remain. */
create function public.cross_out(r uuid, t text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_round(r, 'cut');
  if exists (select 1 from public.seats where round_id = r and user_id = auth.uid() and cut is not null) then raise exception 'already_cut'; end if;
  if (select count(*) from public.on_table(r)) <= 2 then raise exception 'two_left'; end if;
  if not exists (select 1 from public.on_table(r) where title_id = t) then raise exception 'not_on_table'; end if;
  insert into public.seats (round_id, user_id, cut) values (r, auth.uid(), t)
    on conflict (round_id, user_id) do update set cut = t, away = false;
  update public.rounds set touched_at = now() where id = r;
end $$;

/* One vote each. It can be changed until voting closes. */
create function public.cast_vote(r uuid, t text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_round(r, 'vote');
  if not exists (select 1 from public.on_table(r) where title_id = t) then raise exception 'not_on_table'; end if;
  insert into public.seats (round_id, user_id, ballot) values (r, auth.uid(), t)
    on conflict (round_id, user_id) do update set ballot = t, away = false;
  update public.rounds set touched_at = now() where id = r;
end $$;

/* Anyone seated can move the night on once two people are seated. The step is sent along, so two taps can't skip one. */
create function public.move_on(r uuid, from_step text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  top int;
  leaders int;
begin
  perform public.lock_round(r, from_step);
  if from_step = 'done' then raise exception 'moved_on'; end if;
  if not exists (select 1 from public.seats where round_id = r and user_id = auth.uid() and not away) then raise exception 'not_seated'; end if;
  if (select count(*) from public.seats where round_id = r and not away) < 2 then raise exception 'need_two_people'; end if;
  if (select count(*) from public.on_table(r)) < 2 then raise exception 'need_two_movies'; end if;

  if from_step <> 'vote' then
    update public.rounds set step = case from_step when 'suggest' then 'cut' else 'vote' end, moved_by = auth.uid(), moved_at = now(), touched_at = now() where id = r;
    return;
  end if;

  if (select count(*) from public.seats where round_id = r and ballot is not null) < 2 then raise exception 'need_two_votes'; end if;
  select max(n) into top from (select count(*) n from public.seats where round_id = r and ballot is not null group by ballot) c;
  select count(*) into leaders from (select 1 from public.seats where round_id = r and ballot is not null group by ballot having count(*) = top) c;
  update public.rounds set step = 'done', tied = leaders > 1, moved_by = auth.uid(), moved_at = now(), touched_at = now(), winner = (
    select o.title from public.on_table(r) o
    where (select count(*) from public.seats s where s.round_id = r and s.ballot = o.title_id) = top
    order by random() limit 1
  ) where id = r;
end $$;

/* Takes back the last move, for a few seconds and only while nobody has used the new step. The result is final. */
create function public.undo_move(r uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  it public.rounds;
begin
  select * into it from public.rounds where id = r for update;
  if not found then raise exception 'no_group'; end if;
  perform public.member_of(it.group_id);
  if it.step not in ('cut', 'vote') or it.moved_by is distinct from auth.uid() or it.moved_at < now() - interval '15 seconds'
    or exists (select 1 from public.seats where round_id = r and ((it.step = 'cut' and cut is not null) or ballot is not null))
  then raise exception 'too_late'; end if;
  update public.rounds set step = case it.step when 'cut' then 'suggest' else 'cut' end, moved_by = null, moved_at = null where id = r;
end $$;

/* Clears a night nobody finished. Someone with a seat can do it, and after 12 quiet hours any member can. */
create function public.clear_table(r uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  it public.rounds;
begin
  select * into it from public.rounds where id = r for update;
  if not found then raise exception 'no_group'; end if;
  perform public.member_of(it.group_id);
  if it.step = 'done' then raise exception 'moved_on'; end if;
  if it.touched_at > now() - interval '12 hours' and not exists (select 1 from public.seats where round_id = r and user_id = auth.uid() and not away)
  then raise exception 'not_seated'; end if;
  delete from public.rounds where id = r;
end $$;

-- Reading -----------------------------------------------------------------------------------------------------

/* One night as the person asking may see it: who voted is public, but not for what until voting is over. */
create function public.night(r uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', x.id, 'step', x.step, 'started', x.started_at, 'touched', x.touched_at, 'winner', x.winner, 'tied', x.tied, 'decided', case when x.step = 'done' then x.moved_at end,
    'undo', x.step in ('cut', 'vote') and x.moved_by = auth.uid() and x.moved_at > now() - interval '15 seconds'
      and not exists (select 1 from public.seats s where s.round_id = x.id and ((x.step = 'cut' and s.cut is not null) or s.ballot is not null)),
    'movedBy', (select name from public.profiles where id = x.moved_by),
    'titles', coalesce((select jsonb_agg(t.title order by t.first_at) from (
      select (array_agg(title order by at))[1] title, min(at) first_at from public.suggestions where round_id = x.id group by title_id) t), '[]'),
    'seats', coalesce((select jsonb_agg(jsonb_build_object(
      'id', s.user_id, 'name', p.name, 'color', p.color, 'face', p.face, 'away', s.away, 'cut', s.cut, 'voted', s.ballot is not null,
      'ballot', case when x.step = 'done' or s.user_id = auth.uid() then s.ballot end,
      'suggested', coalesce((select jsonb_agg(title_id order by at) from public.suggestions g where g.round_id = x.id and g.user_id = s.user_id), '[]')
    ) order by s.seated_at) from public.seats s join public.profiles p on p.id = s.user_id where s.round_id = x.id), '[]'))
  from public.rounds x where x.id = r
$$;

create function public.my_groups() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id, 'name', g.name,
    'step', (select step from public.rounds r where r.group_id = g.id and r.step <> 'done'),
    'people', (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'face', p.face) order by x.joined_at)
               from public.members x join public.profiles p on p.id = x.user_id where x.group_id = g.id)
  ) order by m.joined_at), '[]')
  from public.members m join public.groups g on g.id = m.group_id where m.user_id = auth.uid()
$$;

create function public.group_state(g uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.member_of(g);
  return (select jsonb_build_object(
    'id', x.id, 'name', x.name, 'owner', x.owner, 'invite', x.invite, 'most', public.most_suggestions(g),
    'people', (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'face', p.face) order by m.joined_at)
               from public.members m join public.profiles p on p.id = m.user_id where m.group_id = g),
    'shared', coalesce((select jsonb_agg(jsonb_build_object('title', s.title, 'by', s.added_by) order by s.added_at desc) from public.shared_titles s where s.group_id = g), '[]'),
    'tonight', (select public.night(r.id) from public.rounds r where r.group_id = g and r.step <> 'done'),
    'past', coalesce((select jsonb_agg(public.night(r.id) order by r.moved_at desc)
      from (select id, moved_at from public.rounds where group_id = g and step = 'done' order by moved_at desc limit 20) r), '[]'))
    from public.groups x where x.id = g);
end $$;

-- Only the functions the app calls can be called, and only by someone logged in. Opening an invite is the exception.
revoke execute on function
  public.member_of(uuid), public.good_title(jsonb), public.lock_round(uuid, text), public.on_table(uuid), public.most_suggestions(uuid), public.night(uuid),
  public.create_group(text), public.invite_info(text), public.join_group(text), public.rename_group(uuid, text), public.new_invite(uuid), public.leave_group(uuid, uuid),
  public.share_title(uuid, jsonb), public.unshare_title(uuid, text), public.suggest(uuid, jsonb), public.not_tonight(uuid), public.cross_out(uuid, text),
  public.cast_vote(uuid, text), public.move_on(uuid, text), public.undo_move(uuid), public.clear_table(uuid), public.my_groups(), public.group_state(uuid)
  from public, anon, authenticated;
grant execute on function
  public.create_group(text), public.join_group(text), public.rename_group(uuid, text), public.new_invite(uuid), public.leave_group(uuid, uuid),
  public.share_title(uuid, jsonb), public.unshare_title(uuid, text), public.suggest(uuid, jsonb), public.not_tonight(uuid), public.cross_out(uuid, text),
  public.cast_vote(uuid, text), public.move_on(uuid, text), public.undo_move(uuid), public.clear_table(uuid), public.my_groups(), public.group_state(uuid)
  to authenticated;
grant execute on function public.invite_info(text) to anon, authenticated;
