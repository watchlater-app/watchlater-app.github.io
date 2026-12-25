-- For a lost phone: logging out on all devices also stops alerts on all of them.
create function public.alerts_off_everywhere() returns void
language sql security definer set search_path = '' as $$
  delete from public.alert_devices d where d.user_id = auth.uid()
$$;
revoke execute on function public.alerts_off_everywhere() from public, anon;
grant execute on function public.alerts_off_everywhere() to authenticated;
