-- D-369: reserve before calling Pandora AI; only the server can settle or release a slot.
create table public.ai_reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  day date not null,
  status text not null default 'pending' check (status in ('pending','charged')),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  foreign key (user_id,day) references public.ai_usage(user_id,day) on delete cascade
);
create index ai_reservations_user_day_idx on public.ai_reservations(user_id,day);
alter table public.ai_reservations enable row level security;
revoke all on public.ai_reservations from public, anon, authenticated, service_role;

create function public.reserve_shared_ai(p_user_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  d date := (now() at time zone 'UTC')::date;
  used integer;
  token uuid;
begin
  if p_user_id is null then raise exception 'User required'; end if;
  insert into public.ai_usage(user_id,day,calls) values(p_user_id,d,0) on conflict do nothing;
  -- All reservations and settlements for this account/day serialize on the same row.
  select calls into used from public.ai_usage where user_id=p_user_id and day=d for update;
  delete from public.ai_reservations where user_id=p_user_id
    and ((day=d and status='pending' and expires_at <= now()) or day < d-2);
  if used + (select count(*) from public.ai_reservations where user_id=p_user_id and day=d and status='pending') >= 60 then
    return null;
  end if;
  insert into public.ai_reservations(user_id,day) values(p_user_id,d) returning id into token;
  return token;
end $$;

create function public.finish_shared_ai(p_reservation uuid, p_success boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare r public.ai_reservations;
begin
  if p_success is null then return false; end if;
  select * into r from public.ai_reservations where id=p_reservation;
  if not found then return false; end if;
  perform 1 from public.ai_usage where user_id=r.user_id and day=r.day for update;
  select * into r from public.ai_reservations where id=p_reservation for update;
  if not found then return false; end if;
  -- Idempotent success; a later failure must never refund an already charged response.
  if r.status='charged' then return p_success; end if;
  if not p_success or r.expires_at <= now() then
    delete from public.ai_reservations where id=p_reservation;
    return not p_success;
  end if;
  update public.ai_usage set calls=calls+1 where user_id=r.user_id and day=r.day;
  update public.ai_reservations set status='charged' where id=p_reservation;
  return true;
end $$;

-- Pending slots appear temporarily in the allowance; expired/crashed calls are never charged.
create or replace function public.shared_ai_used() returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select calls from public.ai_usage where user_id=auth.uid() and day=(now() at time zone 'UTC')::date),0)
    + (select count(*)::integer from public.ai_reservations where user_id=auth.uid()
      and day=(now() at time zone 'UTC')::date and status='pending' and expires_at > now());
$$;
revoke all on function public.take_shared_ai(integer) from public, anon, authenticated, service_role;
revoke all on function public.reserve_shared_ai(uuid), public.finish_shared_ai(uuid,boolean) from public, anon, authenticated;
grant execute on function public.reserve_shared_ai(uuid), public.finish_shared_ai(uuid,boolean) to service_role;
revoke all on function public.shared_ai_used() from public, anon;
grant execute on function public.shared_ai_used() to authenticated, service_role;
