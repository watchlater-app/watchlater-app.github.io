-- Remembers when a title moved to "watched", so the newest ones come first in a big collection.
alter table public.list_items add column changed_at timestamptz not null default now();
update public.list_items set changed_at = added_at;
create index list_items_newest on public.list_items (user_id, changed_at desc, title_id);

create function public.note_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.changed_at := case when tg_op = 'UPDATE' and new.status = old.status then old.changed_at else now() end;
  return new;
end $$;
revoke execute on function public.note_change() from public, anon, authenticated;
create trigger note_change before insert or update on public.list_items for each row execute function public.note_change();
