-- Pandora AI (D-279): a daily budget per user for the shared free AI pool.
-- Users can read their own count but never write it: the only way to change it is take_shared_ai(), which counts up
-- by one and refuses once the limit is reached. So the budget can't be reset or skipped from the browser.
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  calls integer not null default 0 check (calls >= 0),
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
create policy "own ai usage (read)" on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));
grant select on public.ai_usage to authenticated;

-- Takes one shared AI call for the signed-in user if today's count is under p_limit. True when allowed.
create function public.take_shared_ai(p_limit integer) returns boolean
language plpgsql security definer set search_path = public as $$
declare used integer;
begin
  if auth.uid() is null or p_limit < 1 then return false; end if;
  insert into ai_usage (user_id, day, calls) values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set calls = ai_usage.calls + 1 where ai_usage.calls < p_limit
  returning calls into used;
  return used is not null;
end $$;

-- Today's shared AI calls for the signed-in user (Settings shows "x of 60 today").
create function public.shared_ai_used() returns integer
language sql stable security invoker set search_path = public as $$
  select coalesce((select calls from ai_usage where user_id = auth.uid() and day = current_date), 0);
$$;

revoke execute on function public.take_shared_ai(integer) from public, anon;
revoke execute on function public.shared_ai_used() from public, anon;
grant execute on function public.take_shared_ai(integer) to authenticated;
grant execute on function public.shared_ai_used() to authenticated;
