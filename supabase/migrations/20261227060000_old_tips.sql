-- Suggestions don't stay forever, and a friend request you sent can be seen and taken back.

/* Past its time for the sender: 30 days if it was answered, 60 if not. A "no" waits as long as no answer, so it isn't given away. */
create function public.tip_is_old(answer text, sent_at timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select sent_at < now() - case when answer in ('added', 'seen') then interval '30 days' else interval '60 days' end
$$;
revoke execute on function public.tip_is_old(text, timestamptz) from public, anon, authenticated;

create or replace function public.send_tip(friend uuid, t jsonb, why text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  words text := left(btrim(regexp_replace(coalesce(why, ''), '\s+', ' ', 'g')), 200);
begin
  if me is null then raise exception 'not logged in' using errcode = '42501'; end if;
  if not exists (
    select 1 from public.friendships f
    where f.accepted and ((f.from_id = me and f.to_id = friend) or (f.from_id = friend and f.to_id = me))
  ) then raise exception 'not_friends'; end if;
  if not public.good_title(t) then raise exception 'bad_title'; end if;
  -- One at a time per person, so many at the same moment can't slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if (select count(*) from public.tips s where s.from_id = me and s.sent_at > now() - interval '1 day') >= 50 then raise exception 'too_many_today'; end if;
  -- An old one starts again as new. Otherwise sending it again only changes the note, whatever the answer was,
  -- so nobody can find out about a "no" this way.
  update public.tips s set title = t, note = words, answer = 'new', sent_at = now(), alerted = false
    where s.from_id = me and s.to_id = friend and s.title_id = t ->> 'id' and public.tip_is_old(s.answer, s.sent_at);
  if found then return; end if;
  insert into public.tips as s (from_id, to_id, title_id, title, note) values (me, friend, t ->> 'id', t, words)
  on conflict (from_id, to_id, title_id) do update set note = excluded.note;
end $$;

create or replace function public.my_tips() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'received', coalesce((
      select jsonb_agg(jsonb_build_object('title', x.title, 'note', x.note, 'answer', x.answer, 'from', jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'face', p.face)) order by x.sent_at desc)
      from (select * from public.tips s where s.to_id = auth.uid() and (s.answer in ('added', 'seen') or (s.answer = 'new' and not public.tip_is_old(s.answer, s.sent_at))) order by s.sent_at desc limit 300) x
      join public.profiles p on p.id = x.from_id), '[]'),
    'sent', coalesce((
      select jsonb_agg(jsonb_build_object('title', x.title, 'note', x.note, 'to', jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'face', p.face), 'answer',
        case
          when x.answer = 'no' then 'new'
          when x.answer = 'added' and exists (select 1 from public.list_items l where l.user_id = x.to_id and l.title_id = x.title_id and l.status = 'watched') then 'watched'
          else x.answer
        end) order by x.sent_at desc)
      from (select * from public.tips s where s.from_id = auth.uid() and not public.tip_is_old(s.answer, s.sent_at) order by s.sent_at desc limit 300) x
      join public.profiles p on p.id = x.to_id), '[]'))
$$;

/* The people you asked who haven't answered. You already saw their name when you typed their ID. */
create function public.my_requests() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'color', p.color, 'face', p.face) order by f.created_at desc), '[]')
  from public.friendships f join public.profiles p on p.id = f.to_id
  where f.from_id = auth.uid() and not f.accepted
$$;
revoke execute on function public.my_requests() from public, anon;
grant execute on function public.my_requests() to authenticated;
