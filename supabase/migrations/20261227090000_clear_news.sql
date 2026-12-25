-- News someone cleared stays cleared, on every device they use. Nobody else can see this.
create table public.cleared_news (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  keys jsonb not null default '[]'
);
alter table public.cleared_news enable row level security;
revoke all on public.cleared_news from public, anon, authenticated;

create function public.my_cleared() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select c.keys from public.cleared_news c where c.user_id = auth.uid()), '[]')
$$;
revoke execute on function public.my_cleared() from public, anon;
grant execute on function public.my_cleared() to authenticated;

/* The app sends the whole list each time, without news that is long gone, so it stays small. */
create function public.keep_cleared(wanted jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not logged in' using errcode = '42501'; end if;
  if wanted is null or jsonb_typeof(wanted) <> 'array' or pg_column_size(wanted) > 100000 then raise exception 'bad_keys'; end if;
  if exists (select 1 from jsonb_array_elements(wanted) x where jsonb_typeof(x) <> 'string') then raise exception 'bad_keys'; end if;
  insert into public.cleared_news as c (user_id, keys) values (auth.uid(), wanted)
  on conflict (user_id) do update set keys = excluded.keys;
end $$;
revoke execute on function public.keep_cleared(jsonb) from public, anon;
grant execute on function public.keep_cleared(jsonb) to authenticated;
