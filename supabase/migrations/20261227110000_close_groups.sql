-- Groups and movie nights are not in the app any more, so nobody needs these doors. The data and the functions stay.
revoke execute on function
  public.create_group(text), public.invite_info(text), public.join_group(text), public.rename_group(uuid, text), public.new_invite(uuid),
  public.leave_group(uuid, uuid), public.share_title(uuid, jsonb), public.unshare_title(uuid, text), public.suggest(uuid, jsonb),
  public.not_tonight(uuid), public.cross_out(uuid, text), public.cast_vote(uuid, text), public.move_on(uuid, text), public.undo_move(uuid),
  public.clear_table(uuid), public.night(uuid), public.my_groups(), public.group_state(uuid)
  from public, anon, authenticated;
