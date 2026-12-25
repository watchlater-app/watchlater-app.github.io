-- What someone has watched, in numbers, with their top rated titles. Private until they open it to friends.
alter table public.profiles add column stats_open boolean not null default false;
grant update (stats_open) on public.profiles to authenticated;

/* Your own stats, or those of a friend who opened them. Anything else gives nothing. */
create function public.stats_of(person uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'open', p.stats_open,
    'movies', (select count(*) from public.list_items l where l.user_id = p.id and l.status = 'watched' and l.title_id like 'movie-%'),
    'series', (select count(*) from public.list_items l where l.user_id = p.id and l.status = 'watched' and l.title_id like 'tv-%'),
    'top', coalesce((
      select jsonb_agg(jsonb_build_object('title', x.title, 'rating', x.rating) order by x.rating desc, x.added_at desc)
      from (select l.title, l.rating, l.added_at from public.list_items l
        where l.user_id = p.id and l.status = 'watched' and l.rating is not null and public.good_title(l.title)
        order by l.rating desc, l.added_at desc limit 6) x), '[]'))
  from public.profiles p
  where p.id = person and (p.id = auth.uid() or (p.stats_open and exists (
    select 1 from public.friendships f
    where f.accepted and ((f.from_id = p.id and f.to_id = auth.uid()) or (f.from_id = auth.uid() and f.to_id = p.id)))))
$$;
revoke execute on function public.stats_of(uuid) from public, anon;
grant execute on function public.stats_of(uuid) to authenticated;
