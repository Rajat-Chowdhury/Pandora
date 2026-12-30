-- The user requested an explicit missing-account message on password recovery.
-- Never expose auth.users or this lookup to anonymous/authenticated clients.
create function public.reset_account_exists(p_email text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from auth.users where lower(email) = lower(trim(p_email)));
$$;
revoke all on function public.reset_account_exists(text) from public, anon, authenticated;
grant execute on function public.reset_account_exists(text) to service_role;
