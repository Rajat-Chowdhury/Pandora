-- D-370: bounded owned operations, account-wide Add exclusion and linearized cancellation/AI charging.
create table public.workspace_operations (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check(kind in ('add','search')),
  status text not null check(status in ('running','cancel_requested','cancelled','done','failed')),
  charged boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default(now()+interval '10 minutes')
);
create index workspace_operations_owner_idx on public.workspace_operations(user_id,created_at desc);
create unique index one_running_add on public.workspace_operations(user_id)
  where kind='add' and status in ('running','cancel_requested');
alter table public.workspace_operations enable row level security;
revoke all on public.workspace_operations from public,anon,authenticated,service_role;

create function public.prune_workspace_operations(p_user uuid) returns void
language sql security definer set search_path='' as $$
  delete from public.workspace_operations where user_id=p_user and status not in ('running','cancel_requested')
    and id in(select id from public.workspace_operations where user_id=p_user and status not in ('running','cancel_requested') order by created_at desc,id offset 60);
$$;
revoke all on function public.prune_workspace_operations(uuid) from public,anon,authenticated,service_role;

create function public.begin_workspace_operation(p_user uuid,p_id uuid,p_kind text) returns text
language plpgsql security definer set search_path='' as $$
declare state text;
begin
  if p_kind not in ('add','search') or p_kind is null then raise exception 'Unknown operation'; end if;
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

create function public.cancel_workspace_operation(p_user uuid,p_id uuid,p_kind text)
returns table(state text,charged boolean)
language plpgsql security definer set search_path='' as $$
begin
  if p_kind not in ('add','search') or p_kind is null then raise exception 'Unknown operation'; end if;
  perform public.lock_account(p_user);
  -- A tombstone makes Stop-before-start safe without ever authorizing work.
  insert into public.workspace_operations(id,user_id,kind,status) values(p_id,p_user,p_kind,'cancelled') on conflict do nothing;
  update public.workspace_operations o set status='cancel_requested'
    where o.id=p_id and o.user_id=p_user and o.kind=p_kind and o.status='running';
  perform public.prune_workspace_operations(p_user);
  return query select o.status,o.charged from public.workspace_operations o where o.id=p_id and o.user_id=p_user and o.kind=p_kind;
end $$;

create function public.workspace_operation_state(p_user uuid,p_id uuid) returns text
language sql stable security definer set search_path='' as $$
  select case when expires_at<=now() and status in ('running','cancel_requested') then 'cancelled' else status end
  from public.workspace_operations where id=p_id and user_id=p_user;
$$;

create function public.finish_workspace_operation(p_user uuid,p_id uuid,p_failed boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform public.lock_account(p_user);
  update public.workspace_operations set status=case when status='cancel_requested' then 'cancelled' when p_failed then 'failed' else 'done' end
    where id=p_id and user_id=p_user and status in ('running','cancel_requested');
  perform public.prune_workspace_operations(p_user);
end $$;

revoke all on function public.begin_workspace_operation(uuid,uuid,text),public.cancel_workspace_operation(uuid,uuid,text),public.workspace_operation_state(uuid,uuid),public.finish_workspace_operation(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.begin_workspace_operation(uuid,uuid,text),public.cancel_workspace_operation(uuid,uuid,text),public.workspace_operation_state(uuid,uuid),public.finish_workspace_operation(uuid,uuid,boolean) to service_role;

alter table public.ai_reservations add column operation_id uuid;
create function public.reserve_operation_ai(p_user uuid,p_operation uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare token uuid;
begin
  perform public.lock_account(p_user);
  if not exists(select 1 from public.workspace_operations where id=p_operation and user_id=p_user and status='running' and expires_at>now()) then raise exception 'Operation stopped'; end if;
  token:=public.reserve_shared_ai(p_user);
  if token is not null then update public.ai_reservations set operation_id=p_operation where id=token; end if;
  return token;
end $$;
revoke all on function public.reserve_operation_ai(uuid,uuid) from public,anon,authenticated;
grant execute on function public.reserve_operation_ai(uuid,uuid) to service_role;

create or replace function public.finish_shared_ai(p_reservation uuid,p_success boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare r public.ai_reservations;
begin
  if p_success is null then return false; end if;
  select * into r from public.ai_reservations where id=p_reservation;
  if not found then return false; end if;
  -- Cancellation and charge compete under the same owner lock; only one can win first.
  if r.operation_id is not null then perform public.lock_account(r.user_id); end if;
  perform 1 from public.ai_usage where user_id=r.user_id and day=r.day for update;
  select * into r from public.ai_reservations where id=p_reservation for update;
  if not found then return false; end if;
  if r.status='charged' then return p_success; end if;
  if not p_success or r.expires_at<=now() or (r.operation_id is not null and not exists(
    select 1 from public.workspace_operations where id=r.operation_id and user_id=r.user_id and status='running' and expires_at>now())) then
    delete from public.ai_reservations where id=p_reservation;
    return not p_success;
  end if;
  update public.ai_usage set calls=calls+1 where user_id=r.user_id and day=r.day;
  update public.ai_reservations set status='charged' where id=p_reservation;
  if r.operation_id is not null then update public.workspace_operations set charged=true where id=r.operation_id; end if;
  return true;
end $$;

-- Direct inserts remain quota-bound, but cannot slip into another running Add.
create function public.guard_operation_insert() returns trigger
language plpgsql security definer set search_path='' as $$
declare running public.workspace_operations;
begin
  perform public.lock_account(new.user_id);
  select * into running from public.workspace_operations where user_id=new.user_id and kind='add' and status in ('running','cancel_requested') and expires_at>now();
  if found and (running.status<>'running' or running.id::text is distinct from current_setting('pandora.operation_id',true)) then raise exception 'Another Add is running or stopping'; end if;
  return new;
end $$;
revoke all on function public.guard_operation_insert() from public,anon,authenticated,service_role;
create trigger operation_insert_guard before insert on public.items for each row execute function public.guard_operation_insert();

create function public.insert_operation_item(p_user uuid,p_operation uuid,p_item jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare saved uuid;
begin
  perform public.lock_account(p_user);
  if not exists(select 1 from public.workspace_operations where id=p_operation and user_id=p_user and kind='add' and status='running' and expires_at>now()) then raise exception 'Add stopped'; end if;
  perform set_config('pandora.operation_id',p_operation::text,true);
  insert into public.items(user_id,url,url_normalized,title,description,note,site_name,favicon_url,needs_tag,save_source)
    values(p_user,p_item->>'url',p_item->>'url_normalized',p_item->>'title',p_item->>'description',p_item->>'note',p_item->>'site_name',p_item->>'favicon_url',coalesce((p_item->>'needs_tag')::boolean,false),coalesce(p_item->>'save_source','capture'))
    returning id into saved;
  return saved;
end $$;
revoke all on function public.insert_operation_item(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.insert_operation_item(uuid,uuid,jsonb) to service_role;

create function public.workspace_operation_status(p_ids uuid[])
returns table(id uuid,kind text,status text,charged boolean)
language sql stable security definer set search_path='' as $$
  select o.id,o.kind,case when o.expires_at<=now() and o.status in ('running','cancel_requested') then 'cancelled' else o.status end,o.charged
  from public.workspace_operations o where o.user_id=auth.uid() and coalesce(cardinality(p_ids),0)<=5
    and (o.id=any(p_ids) or (o.status in ('running','cancel_requested') and o.expires_at>now()))
  order by o.created_at desc limit 65;
$$;
revoke all on function public.workspace_operation_status(uuid[]) from public,anon;
grant execute on function public.workspace_operation_status(uuid[]) to authenticated;
