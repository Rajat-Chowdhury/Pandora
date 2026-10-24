-- D-372: retag shares the existing abort/charge protocol and fences tag replacement.
alter table public.workspace_operations drop constraint workspace_operations_kind_check;
alter table public.workspace_operations add constraint workspace_operations_kind_check check(kind in ('add','search','retag'));

create or replace function public.begin_workspace_operation(p_user uuid,p_id uuid,p_kind text) returns text
language plpgsql security definer set search_path='' as $$
declare state text;
begin
  if p_kind not in ('add','search','retag') or p_kind is null then raise exception 'Unknown operation'; end if;
  perform public.lock_account(p_user);
  update public.workspace_operations set status='cancelled' where user_id=p_user and status in ('running','cancel_requested') and expires_at<=now();
  select status into state from public.workspace_operations where id=p_id and user_id=p_user;
  if found then return case when state in ('cancel_requested','cancelled') then 'cancelled' else 'duplicate' end; end if;
  if exists(select 1 from public.workspace_operations where user_id=p_user and kind='add' and status in ('running','cancel_requested')) and p_kind='add' then return 'busy'; end if;
  if (select count(*) from public.workspace_operations where user_id=p_user and status in ('running','cancel_requested'))>=60 then return 'busy'; end if;
  perform public.prune_workspace_operations(p_user);
  insert into public.workspace_operations(id,user_id,kind,status) values(p_id,p_user,p_kind,'running');
  return 'running';
end $$;

create or replace function public.cancel_workspace_operation(p_user uuid,p_id uuid,p_kind text)
returns table(state text,charged boolean)
language plpgsql security definer set search_path='' as $$
begin
  if p_kind not in ('add','search','retag') or p_kind is null then raise exception 'Unknown operation'; end if;
  perform public.lock_account(p_user);
  -- A tombstone makes Stop-before-start safe without ever authorizing work.
  insert into public.workspace_operations(id,user_id,kind,status) values(p_id,p_user,p_kind,'cancelled') on conflict do nothing;
  update public.workspace_operations o set status='cancel_requested'
    where o.id=p_id and o.user_id=p_user and o.kind=p_kind and o.status='running';
  perform public.prune_workspace_operations(p_user);
  return query select o.status,o.charged from public.workspace_operations o where o.id=p_id and o.user_id=p_user and o.kind=p_kind;
end $$;

create function public.replace_operation_tags(p_item_id uuid,p_tag_ids uuid[],p_operation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
  if u is null then raise exception 'Sign in required'; end if;
  perform public.lock_account(u);
  if not exists(select 1 from public.workspace_operations where id=p_operation and user_id=u and kind='retag' and status='running' and expires_at>now()) then raise exception 'Retag stopped'; end if;
  perform public.replace_item_tags(p_item_id,p_tag_ids);
end $$;
revoke all on function public.replace_operation_tags(uuid,uuid[],uuid) from public,anon;
grant execute on function public.replace_operation_tags(uuid,uuid[],uuid) to authenticated;
