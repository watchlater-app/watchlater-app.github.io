-- The name and colour friends see. The email stays in auth.users and is never shared.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 24),
  color text not null check (color in ('amber', 'coral', 'blue', 'sage', 'lavender')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, update (name, color) on public.profiles to authenticated;

create policy "People read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "People change their own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Every new account gets a profile. Bad input falls back instead of blocking the sign-up.
create function public.add_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  wanted text := new.raw_user_meta_data ->> 'color';
begin
  insert into public.profiles (id, name, color) values (
    new.id,
    coalesce(nullif(btrim(left(btrim(new.raw_user_meta_data ->> 'name'), 24)), ''), 'Friend'),
    case when wanted in ('amber', 'coral', 'blue', 'sage', 'lavender') then wanted else 'amber' end
  );
  return new;
end $$;
revoke execute on function public.add_profile() from public, anon, authenticated;

create trigger add_profile after insert on auth.users
  for each row execute function public.add_profile();
