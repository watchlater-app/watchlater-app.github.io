-- The character each person sits as. Everyone starts with one, picked from their ID, and can change it.
create function public.any_face(id uuid) returns text
language sql immutable set search_path = '' as $$
  select (array['beanie', 'headphones', 'crown', 'hat', 'curls', 'bun', 'scarf', 'cat', 'ghost', 'moon', 'popcorn', 'moth'])[1 + abs(hashtext(id::text) % 12)]
$$;
revoke execute on function public.any_face(uuid) from public, anon, authenticated;

alter table public.profiles add column face text;
update public.profiles set face = public.any_face(id);
alter table public.profiles
  alter column face set not null,
  add check (face in ('beanie', 'headphones', 'crown', 'hat', 'curls', 'bun', 'scarf', 'cat', 'ghost', 'moon', 'popcorn', 'moth'));
grant update (face) on public.profiles to authenticated;

create or replace function public.add_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  wanted text := new.raw_user_meta_data ->> 'color';
  wanted_face text := new.raw_user_meta_data ->> 'face';
begin
  insert into public.profiles (id, name, color, face) values (
    new.id,
    coalesce(nullif(btrim(left(btrim(new.raw_user_meta_data ->> 'name'), 24)), ''), 'Friend'),
    case when wanted in ('amber', 'coral', 'blue', 'sage', 'lavender') then wanted else 'amber' end,
    case when wanted_face in ('beanie', 'headphones', 'crown', 'hat', 'curls', 'bun', 'scarf', 'cat', 'ghost', 'moon', 'popcorn', 'moth') then wanted_face else public.any_face(new.id) end
  );
  return new;
end $$;
