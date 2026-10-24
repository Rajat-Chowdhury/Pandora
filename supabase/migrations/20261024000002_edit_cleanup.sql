-- Skip edge tombstones during resource cascades; keep deletion available at the history cap.
create or replace function public.stamp_resource_edit() returns trigger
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
    select user_id into u from public.items where id=a and exists(select 1 from public.items where id=b);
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
