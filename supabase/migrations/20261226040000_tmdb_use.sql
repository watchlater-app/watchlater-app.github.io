-- Counts how often each person asks TMDB, so one account can't use up the free limits for everyone.
create table public.tmdb_use (
  user_id uuid primary key references public.profiles on delete cascade,
  minute timestamptz not null default date_trunc('minute', now()),
  searches int not null default 0,
  others int not null default 0
);
alter table public.tmdb_use enable row level security;
revoke all on public.tmdb_use from anon, authenticated;

/* True if this person may ask now: 30 searches a minute, and 120 of everything else. */
create function public.use_tmdb(is_search boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  now_minute timestamptz := date_trunc('minute', now());
  mine public.tmdb_use;
begin
  insert into public.tmdb_use as u (user_id, searches, others)
    values (auth.uid(), case when is_search then 1 else 0 end, case when is_search then 0 else 1 end)
  on conflict (user_id) do update set
    minute = now_minute,
    searches = case when u.minute = now_minute then u.searches else 0 end + excluded.searches,
    others = case when u.minute = now_minute then u.others else 0 end + excluded.others
  returning * into mine;
  return mine.searches <= 30 and mine.others <= 120;
end $$;
revoke execute on function public.use_tmdb(boolean) from public, anon;
grant execute on function public.use_tmdb(boolean) to authenticated;
