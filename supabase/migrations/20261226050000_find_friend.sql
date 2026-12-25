-- Shows who a friend ID belongs to before adding them. Only the full ID works, so nobody can browse people.
create function public.find_friend(friend_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  them public.profiles;
begin
  if me is null then raise exception 'not logged in' using errcode = '42501'; end if;
  select * into them from public.profiles
    where code = upper(regexp_replace(friend_code, '[^A-Za-z0-9]', '', 'g'));
  if them.id is null then return null; end if;
  return jsonb_build_object('name', them.name, 'color', them.color, 'face', them.face, 'link', case
    when them.id = me then 'self'
    else coalesce((
      select case when f.accepted then 'friends' when f.from_id = me then 'asked' else 'asking' end
      from public.friendships f where (f.from_id, f.to_id) in ((me, them.id), (them.id, me))), 'none') end);
end $$;
revoke execute on function public.find_friend(text) from public, anon;
grant execute on function public.find_friend(text) to authenticated;
