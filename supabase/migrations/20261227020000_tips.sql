-- Suggesting a movie to one friend, with a short note on why. The friend decides what to do with it.

create table public.tips (
  from_id uuid not null references public.profiles on delete cascade,
  to_id uuid not null references public.profiles on delete cascade,
  title_id text not null,
  title jsonb not null check (public.good_title(title) and title ->> 'id' = title_id),
  note text not null default '' check (char_length(note) <= 200),
  answer text not null default 'new' check (answer in ('new', 'added', 'seen', 'no')),
  sent_at timestamptz not null default now(),
  primary key (from_id, to_id, title_id),
  check (from_id <> to_id)
);
create index tips_to on public.tips (to_id, title_id);

-- Nobody reads or writes the table directly. The functions below decide who sees what.
alter table public.tips enable row level security;
revoke all on public.tips from anon, authenticated;

create function public.send_tip(friend uuid, t jsonb, why text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not logged in' using errcode = '42501'; end if;
  if not exists (
    select 1 from public.friendships f
    where f.accepted and ((f.from_id = me and f.to_id = friend) or (f.from_id = friend and f.to_id = me))
  ) then raise exception 'not_friends'; end if;
  if not public.good_title(t) then raise exception 'bad_title'; end if;
  if (select count(*) from public.tips s where s.from_id = me and s.sent_at > now() - interval '1 day') >= 50 then raise exception 'too_many_today'; end if;
  -- Sending it again only changes the note, whatever the answer was. So nobody can find out about a "no" this way.
  insert into public.tips as s (from_id, to_id, title_id, title, note)
  values (me, friend, t ->> 'id', t, left(btrim(regexp_replace(coalesce(why, ''), '\s+', ' ', 'g')), 200))
  on conflict (from_id, to_id, title_id) do update set note = excluded.note;
end $$;

-- Answers everyone who suggested this title at once. Adding it or having seen it also updates the list.
create function public.answer_tip(wanted text, reply text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  found_title jsonb;
begin
  if me is null then raise exception 'not logged in' using errcode = '42501'; end if;
  if reply is null or reply not in ('added', 'seen', 'no') then raise exception 'bad_answer'; end if;
  select s.title into found_title from public.tips s
    where s.to_id = me and s.title_id = wanted and s.answer = 'new' order by s.sent_at limit 1 for update;
  if found_title is null then raise exception 'no_tip'; end if;
  if reply = 'added' then
    insert into public.list_items (user_id, title_id, title, status) values (me, wanted, found_title, 'pending') on conflict do nothing;
  elsif reply = 'seen' then
    insert into public.list_items (user_id, title_id, title, status) values (me, wanted, found_title, 'watched')
    on conflict (user_id, title_id) do update set status = 'watched';
  end if;
  update public.tips s set answer = reply where s.to_id = me and s.title_id = wanted and s.answer = 'new';
end $$;

-- Works the same after a "no", so taking it back doesn't give the answer away either.
create function public.take_back_tip(friend uuid, wanted text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not logged in' using errcode = '42501'; end if;
  delete from public.tips s where s.from_id = auth.uid() and s.to_id = friend and s.title_id = wanted and s.answer in ('new', 'no');
end $$;

-- What friends suggested to you, and what became of yours. A "no" looks the same as no answer yet.
create function public.my_tips() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'received', coalesce((
      select jsonb_agg(jsonb_build_object('title', x.title, 'note', x.note, 'answer', x.answer, 'from', jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'face', p.face)) order by x.sent_at desc)
      from (select * from public.tips where to_id = auth.uid() and answer <> 'no' order by sent_at desc limit 300) x
      join public.profiles p on p.id = x.from_id), '[]'),
    'sent', coalesce((
      select jsonb_agg(jsonb_build_object('title', x.title, 'note', x.note, 'to', jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'face', p.face), 'answer',
        case
          when x.answer = 'no' then 'new'
          when x.answer = 'added' and exists (select 1 from public.list_items l where l.user_id = x.to_id and l.title_id = x.title_id and l.status = 'watched') then 'watched'
          else x.answer
        end) order by x.sent_at desc)
      from (select * from public.tips where from_id = auth.uid() order by sent_at desc limit 300) x
      join public.profiles p on p.id = x.to_id), '[]'))
$$;

-- When a friendship ends, the suggestions between the two go with it.
create function public.forget_tips() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.tips s where (s.from_id = old.from_id and s.to_id = old.to_id) or (s.from_id = old.to_id and s.to_id = old.from_id);
  return old;
end $$;
create trigger forget_tips after delete on public.friendships for each row execute function public.forget_tips();

revoke execute on function public.send_tip(uuid, jsonb, text), public.answer_tip(text, text), public.take_back_tip(uuid, text), public.my_tips() from public, anon;
revoke execute on function public.forget_tips() from public, anon, authenticated;
grant execute on function public.send_tip(uuid, jsonb, text), public.answer_tip(text, text), public.take_back_tip(uuid, text), public.my_tips() to authenticated;
