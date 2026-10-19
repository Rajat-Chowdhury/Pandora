-- Open sign-up and first-run onboarding (D-195, D-196).

-- The waitlist ended with invite-only (supersedes D-25).
drop table if exists public.waitlist;

create table public.profiles (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  display_name text check (char_length(display_name) between 1 and 60),
  avatar text check (avatar ~ '^voxel-(art|bot)/[a-z0-9]{1,24}$'), -- DiceBear style/seed, rendered by /avatar/…
  interests text[] not null default '{}' check (cardinality(interests) <= 12),
  onboarded_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy "own profile" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant select, insert, update on public.profiles to authenticated;
