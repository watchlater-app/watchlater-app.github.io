-- Deletes the account of whoever asks: login, profile, list, ratings, friends and seats.
-- Their groups carry on. Movies they shared stay there, without their name.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  g uuid;
begin
  if me is null then raise exception 'not logged in' using errcode = '42501'; end if;
  -- Leaving first hands their groups to someone else, and closes the empty ones.
  for g in select group_id from public.members where user_id = me order by group_id loop
    perform public.leave_group(g, me);
  end loop;
  delete from auth.users where id = me;
end $$;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
