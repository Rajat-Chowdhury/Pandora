-- Add Gaze without invalidating or replacing anyone's existing portrait.
begin;
alter table public.profiles drop constraint profiles_avatar_check;
alter table public.profiles add constraint profiles_avatar_check
  check (avatar ~ '^(gaze|voxel-(art|bot))/[a-z0-9]{1,24}$');
commit;
