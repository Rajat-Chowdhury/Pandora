begin;
update public.profiles
set avatar = 'gaze/' || (array['sprout','comet','pebble','clover','orbit','petal','mango','ripple','moss','dune','cloud','coral','poppy','moon','fern','bloom'])[(('x' || substr(md5(id::text), 1, 4))::bit(16)::int % 16) + 1]
where avatar is not null and avatar !~ '^gaze/[a-z0-9]{1,24}$';
alter table public.profiles drop constraint profiles_avatar_check;
alter table public.profiles add constraint profiles_avatar_check check (avatar ~ '^gaze/[a-z0-9]{1,24}$');
commit;
