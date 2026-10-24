-- D-371: resource edits replay atomically; clocks are private and bounded per account.
create table public.edit_clocks (
  user_id uuid not null references auth.users on delete cascade,
  target text not null check(length(target)<=100),
  edited_at timestamptz not null,
  mutation uuid not null,
  primary key(user_id,target)
);
alter table public.edit_clocks enable row level security;
revoke all on public.edit_clocks from public,anon,authenticated,service_role;

create table public.workspace_revisions(user_id uuid primary key references auth.users on delete cascade, version bigint not null default 0);
alter table public.workspace_revisions enable row level security;
revoke all on public.workspace_revisions from public,anon,authenticated,service_role;
create function public.bump_workspace_revision() returns trigger language plpgsql security definer set search_path='' as $$
declare u uuid;
begin
  if tg_table_name in ('items','tags') then u:=case when tg_op='DELETE' then old.user_id else new.user_id end;
  elsif tg_table_name='item_tags' then select user_id into u from public.items where id=case when tg_op='DELETE' then old.item_id else new.item_id end;
  else select user_id into u from public.items where id=case when tg_op='DELETE' then old.source_id else new.source_id end; end if;
  if u is not null then insert into public.workspace_revisions values(u,1) on conflict(user_id) do update set version=public.workspace_revisions.version+1; end if;
  return null;
end $$;
revoke all on function public.bump_workspace_revision() from public,anon,authenticated,service_role;
create trigger sync_revision after insert or update or delete on public.items for each row execute function public.bump_workspace_revision();
create trigger sync_revision after insert or update or delete on public.tags for each row execute function public.bump_workspace_revision();
create trigger sync_revision after insert or update or delete on public.item_tags for each row execute function public.bump_workspace_revision();
create trigger sync_revision after insert or update or delete on public.item_links for each row execute function public.bump_workspace_revision();
create function public.workspace_revision() returns text language sql stable security definer set search_path='' as $$
  select coalesce((select version::text from public.workspace_revisions where user_id=auth.uid()),'0');
$$;
revoke all on function public.workspace_revision() from public,anon,service_role;
grant execute on function public.workspace_revision() to authenticated;

-- Ordinary writes (including AI retagging) also supersede older offline edits.
create function public.stamp_resource_edit() returns trigger
language plpgsql security definer set search_path='' as $$
declare u uuid; item uuid; field text; a uuid; b uuid;
begin
  if current_setting('pandora.replaying',true)='yes' then return null; end if;
  if tg_table_name='items' then
    u:=old.user_id; item:=old.id;
    if tg_op='DELETE' then
      delete from public.edit_clocks where user_id=u and (target like item::text||':%' or target like '%:'||item::text);
    else
      foreach field in array array['title','note','favorite'] loop
        if to_jsonb(new)->field is distinct from to_jsonb(old)->field then
          insert into public.edit_clocks values(u,item::text||':'||field,clock_timestamp(),gen_random_uuid())
          on conflict(user_id,target) do update set edited_at=excluded.edited_at,mutation=excluded.mutation;
        end if;
      end loop;
    end if;
  elsif tg_table_name='item_tags' then
    item:=case when tg_op='DELETE' then old.item_id else new.item_id end;
    select user_id into u from public.items where id=item;
    if u is not null then
      insert into public.edit_clocks values(u,item::text||':tags',clock_timestamp(),gen_random_uuid())
      on conflict(user_id,target) do update set edited_at=excluded.edited_at,mutation=excluded.mutation;
    end if;
  else
    a:=case when tg_op='DELETE' then old.source_id else new.source_id end;
    b:=case when tg_op='DELETE' then old.target_id else new.target_id end;
    select user_id into u from public.items where id=a;
    if u is not null then
      insert into public.edit_clocks values(u,a::text||':'||b::text,clock_timestamp(),gen_random_uuid())
      on conflict(user_id,target) do update set edited_at=excluded.edited_at,mutation=excluded.mutation;
    end if;
  end if;
  if u is not null then
    delete from public.edit_clocks where user_id=u and edited_at<now()-interval '31 days';
    if (select count(*) from public.edit_clocks where user_id=u)>20000 then raise exception 'Edit history is full; retry later'; end if;
  end if;
  return null;
end $$;
revoke all on function public.stamp_resource_edit() from public,anon,authenticated,service_role;
create trigger edit_stamp after update or delete on public.items for each row execute function public.stamp_resource_edit();
create trigger edit_stamp after insert or update or delete on public.item_tags for each row execute function public.stamp_resource_edit();
create trigger edit_stamp after insert or delete on public.item_links for each row execute function public.stamp_resource_edit();

create function public.replay_resource_edit(p_id uuid,p_item uuid,p_field text,p_value jsonb,p_at timestamptz,p_roots jsonb default '{}')
returns text language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); key text; previous public.edit_clocks; other uuid; leaf text; tag_ids uuid[]; paths text[]; alias_path text;
begin
  if u is null then raise exception 'Sign in again to sync edits'; end if;
  if p_id is null or p_item is null or p_at is null or p_at>now()+interval '5 minutes' or p_at<now()-interval '30 days'
    then raise exception 'Edit expired or device clock is incorrect'; end if;
  if p_field not in ('title','note','favorite','tags','connection','delete') or p_value is null
    then raise exception 'Invalid edit'; end if;
  perform public.lock_account(u);
  if not public.consume_limit(u,'save') then raise exception 'Too many edits; retry shortly'; end if;
  delete from public.edit_clocks where user_id=u and edited_at<now()-interval '31 days';
  if not exists(select 1 from public.items where id=p_item and user_id=u) then return 'missing'; end if;
  key:=p_item::text||':'||p_field;
  if p_field='connection' then
    other:=(p_value->>'other')::uuid;
    if other is null or other=p_item or not exists(select 1 from public.items where id=other and user_id=u)
      or jsonb_typeof(p_value->'linked')<>'boolean' then raise exception 'Invalid connection'; end if;
    key:=least(p_item,other)::text||':'||greatest(p_item,other)::text;
  end if;
  select * into previous from public.edit_clocks where user_id=u and target=key;
  if found and (previous.edited_at,previous.mutation)>=(p_at,p_id) then return 'stale'; end if;
  if p_field='delete' and exists(select 1 from public.edit_clocks where user_id=u and target like p_item::text||':%' and (edited_at,mutation)>(p_at,p_id)) then return 'stale'; end if;
  if not exists(select 1 from public.edit_clocks where user_id=u and target=key)
    and p_field<>'delete' and (select count(*) from public.edit_clocks where user_id=u)>=20000 then raise exception 'Edit history is full; retry later'; end if;
  perform set_config('pandora.replaying','yes',true);
  case p_field
    when 'title' then
      if jsonb_typeof(p_value)<>'string' or length(p_value#>>'{}')>300 then raise exception 'Invalid title'; end if;
      update public.items set title=nullif(trim(p_value#>>'{}'),'') where id=p_item;
    when 'note' then
      if jsonb_typeof(p_value)<>'string' or length(p_value#>>'{}')>5000 then raise exception 'Invalid note'; end if;
      update public.items set note=nullif(trim(p_value#>>'{}'),'') where id=p_item;
    when 'favorite' then
      if jsonb_typeof(p_value)<>'boolean' then raise exception 'Invalid favourite'; end if;
      update public.items set favorite=(p_value#>>'{}')::boolean where id=p_item;
    when 'tags' then
      if jsonb_typeof(p_value)<>'array' or jsonb_array_length(p_value)>10 then raise exception 'Choose up to ten tags'; end if;
      tag_ids:='{}';
      for leaf in select jsonb_array_elements_text(p_value) loop
        if length(leaf)>120 or leaf!~'^[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)*$' then raise exception 'Invalid tag'; end if;
        select t.path into alias_path from public.tag_aliases a join public.tags t on t.id=a.tag_id where a.user_id=u and a.alias=leaf;
        leaf:=coalesce(alias_path,leaf);
        paths:=string_to_array(leaf,'/');
        for i in 1..array_length(paths,1) loop
          insert into public.tags(user_id,path,color) values(u,array_to_string(paths[1:i],'/'),case when i=1 then left(p_roots->>paths[1],64) else null end) on conflict(user_id,path) do nothing;
        end loop;
        tag_ids:=array_append(tag_ids,(select id from public.tags where user_id=u and public.tags.path=leaf));
      end loop;
      perform public.replace_item_tags(p_item,tag_ids);
      update public.items set needs_tag=false where id=p_item;
    when 'connection' then
      if (p_value->>'linked')::boolean then
        insert into public.item_links(source_id,target_id) values(least(p_item,other),greatest(p_item,other)) on conflict do nothing;
      else delete from public.item_links where source_id=least(p_item,other) and target_id=greatest(p_item,other); end if;
    when 'delete' then delete from public.items where id=p_item;
  end case;
  if p_field='delete' then
    delete from public.edit_clocks where user_id=u and (target like p_item::text||':%' or target like '%:'||p_item::text);
  else
    insert into public.edit_clocks values(u,key,p_at,p_id)
      on conflict(user_id,target) do update set edited_at=excluded.edited_at,mutation=excluded.mutation;
  end if;
  perform set_config('pandora.replaying','',true);
  return 'applied';
end $$;
revoke all on function public.replay_resource_edit(uuid,uuid,text,jsonb,timestamptz,jsonb) from public,anon,service_role;
grant execute on function public.replay_resource_edit(uuid,uuid,text,jsonb,timestamptz,jsonb) to authenticated;
