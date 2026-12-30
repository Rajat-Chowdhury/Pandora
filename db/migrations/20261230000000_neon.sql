-- D-438: thumbnails are files in Neon Object Storage, recorded in storage.objects so guard_thumbnail keeps its limits.
create function public.record_thumb(p_path text) returns void
language sql security definer set search_path='' as $$
  insert into storage.objects(bucket_id,name) values('thumbs',p_path);
$$;
revoke all on function public.record_thumb(text) from public,anon,authenticated;
grant execute on function public.record_thumb(text) to service_role;

-- Forgets the caller's own thumbnails and returns the paths whose files may be deleted.
create function public.remove_thumbs(p_paths text[]) returns text[]
language sql security definer set search_path='' as $$
  with gone as (delete from storage.objects where bucket_id='thumbs' and name=any(p_paths)
    and split_part(name,'/',1)=auth.uid()::text returning name)
  select coalesce(array_agg(name),'{}') from gone;
$$;
revoke all on function public.remove_thumbs(text[]) from public,anon,service_role;
grant execute on function public.remove_thumbs(text[]) to authenticated;

drop function public.rls_auto_enable();
-- New tables and functions start closed: each migration grants what the API needs.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke execute on functions from anon, authenticated, service_role;
