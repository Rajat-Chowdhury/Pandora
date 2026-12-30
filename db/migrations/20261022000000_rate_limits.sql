-- Shared rate limits (D-325): counted in the database, so every Vercel instance sees the same numbers (the in-memory
-- limiter reset on each new instance). Fixed windows, one row per key, updated atomically.
create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits integer not null
);
alter table public.rate_limits enable row level security; -- no policies: only hit_rate_limit() touches it

-- Counts one hit on `p_key` and returns true while the key is within `p_limit` hits per `p_window_seconds`.
-- Keys are namespaced by the caller (their user id, or "anon"), so nobody can use up someone else's limits by calling this
-- directly. Old rows are pruned now and then.
create function public.hit_rate_limit(p_key text, p_limit integer, p_window_seconds integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  k text := coalesce((select auth.uid())::text, 'anon') || ':' || p_key;
  h integer;
begin
  if p_key is null or length(p_key) > 200 or p_limit < 1 or p_window_seconds < 1 or p_window_seconds > 86400 then return false; end if;
  insert into public.rate_limits as r (key, window_start, hits) values (k, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start <= now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start <= now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into h;
  if random() < 0.01 then delete from public.rate_limits where window_start < now() - interval '1 day'; end if;
  return h <= p_limit;
end $$;

revoke all on function public.hit_rate_limit(text, integer, integer) from public;
grant execute on function public.hit_rate_limit(text, integer, integer) to anon, authenticated;
