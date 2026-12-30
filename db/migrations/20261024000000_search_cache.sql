-- D-371: private, bounded semantic-search cache; cache hits do not reserve AI usage.
create table public.ai_search_cache (
 user_id uuid not null references auth.users on delete cascade,
 cache_key text not null check(length(cache_key)=64),
 result jsonb not null check(octet_length(result::text)<=65536),
 expires_at timestamptz not null default(now()+interval '1 day'),
 primary key(user_id,cache_key)
);
alter table public.ai_search_cache enable row level security;
revoke all on public.ai_search_cache from public,anon,authenticated,service_role;
create function public.get_search_cache(p_key text) returns jsonb
language sql stable security definer set search_path='' as $$
 select result from public.ai_search_cache where user_id=auth.uid() and cache_key=p_key and expires_at>now();
$$;
revoke all on function public.get_search_cache(text) from public,anon;
grant execute on function public.get_search_cache(text) to authenticated;
create function public.put_search_cache(p_user uuid,p_key text,p_result jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform public.lock_account(p_user);
 delete from public.ai_search_cache where user_id=p_user and expires_at<=now();
 insert into public.ai_search_cache(user_id,cache_key,result) values(p_user,p_key,p_result)
 on conflict(user_id,cache_key) do update set result=excluded.result,expires_at=excluded.expires_at;
 delete from public.ai_search_cache where user_id=p_user and cache_key in
 (select cache_key from public.ai_search_cache where user_id=p_user order by expires_at desc,cache_key offset 100);
end $$;
revoke all on function public.put_search_cache(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.put_search_cache(uuid,text,jsonb) to service_role;
