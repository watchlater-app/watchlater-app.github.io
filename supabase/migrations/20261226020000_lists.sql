-- Each person's own list. The title is kept as it was found, so the list opens without asking TMDB again.
create table public.list_items (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  title_id text not null check (title_id ~ '^(movie|tv)-[0-9]{1,9}$'),
  title jsonb not null check (jsonb_typeof(title) = 'object' and title ->> 'id' = title_id and octet_length(title::text) < 6000),
  status text not null check (status in ('pending', 'watched')),
  rating smallint check (rating between 1 and 5),
  added_at timestamptz not null default now(),
  primary key (user_id, title_id)
);

alter table public.list_items enable row level security;
revoke all on public.list_items from anon, authenticated;
grant select, insert, update, delete on public.list_items to authenticated;

create policy "People keep their own list" on public.list_items
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
