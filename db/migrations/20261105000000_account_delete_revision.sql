-- Account deletion cascades into items/tags after auth.users is gone; skip the revision bump then.
create or replace function public.bump_workspace_revision() returns trigger language plpgsql security definer set search_path='' as $$
declare u uuid;
begin
  if tg_table_name in ('items','tags') then u:=case when tg_op='DELETE' then old.user_id else new.user_id end;
  elsif tg_table_name='item_tags' then select user_id into u from public.items where id=case when tg_op='DELETE' then old.item_id else new.item_id end;
  else select user_id into u from public.items where id=case when tg_op='DELETE' then old.source_id else new.source_id end; end if;
  if u is not null and exists(select 1 from auth.users where id=u) then
    insert into public.workspace_revisions values(u,1) on conflict(user_id) do update set version=public.workspace_revisions.version+1;
  end if;
  return null;
end $$;
revoke all on function public.bump_workspace_revision() from public,anon,authenticated,service_role;
