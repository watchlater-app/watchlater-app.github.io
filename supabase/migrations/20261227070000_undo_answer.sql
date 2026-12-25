-- A wrong press on a suggestion can be undone for ten minutes. After a "no" the sender saw nothing, and still sees nothing.
alter table public.tips add column answered_at timestamptz;

create or replace function public.answer_tip(wanted text, reply text) returns void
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
  update public.tips s set answer = reply, answered_at = now() where s.to_id = me and s.title_id = wanted and s.answer = 'new';
end $$;

create function public.undo_answer(wanted text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not logged in' using errcode = '42501'; end if;
  update public.tips s set answer = 'new', answered_at = null
    where s.to_id = auth.uid() and s.title_id = wanted and s.answer <> 'new' and s.answered_at > now() - interval '10 minutes';
  if not found then raise exception 'too_late'; end if;
end $$;
revoke execute on function public.undo_answer(text) from public, anon;
grant execute on function public.undo_answer(text) to authenticated;

/* Keeps only what the app shows, so a friend can't send something that breaks someone's Home. */
create function public.clean_title(t jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_object_agg(e.key, e.value) from jsonb_each(t) e
    where e.key in ('id', 'title', 'kind', 'genres', 'overview', 'poster', 'scene')
      or (e.key in ('year', 'minutes', 'seasons') and jsonb_typeof(e.value) = 'number')
$$;
revoke execute on function public.clean_title(jsonb) from public, anon, authenticated;
create function public.clean_tip() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.title := public.clean_title(new.title);
  return new;
end $$;
revoke execute on function public.clean_tip() from public, anon, authenticated;
create trigger clean_tip before insert or update of title on public.tips for each row execute function public.clean_tip();
