-- Minimal account-level eligibility and cooldowns, not analytics or saved content.
create table public.workspace_messages (
  user_id uuid primary key references auth.users(id) on delete cascade,
  visits integer not null default 0 check (visits >= 0),
  visit_started_at timestamptz,
  last_seen_at timestamptz,
  last_prompt_at timestamptz,
  last_prompt_kind text check (last_prompt_kind in ('install', 'share')),
  share_next_at timestamptz,
  share_done_at timestamptz
);
alter table public.workspace_messages enable row level security;
revoke all on public.workspace_messages from anon, authenticated;
create policy "read own message preferences" on public.workspace_messages for select to authenticated using (user_id = (select auth.uid()));
grant select on public.workspace_messages to authenticated;

create function public.workspace_message(p_event text, p_kind text default null)
returns table(visits integer, created_at timestamptz, visit_started_at timestamptz, last_prompt_at timestamptz, last_prompt_kind text, share_next_at timestamptz, share_done_at timestamptz, claimed boolean)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  u uuid := auth.uid();
  s public.workspace_messages%rowtype;
  born timestamptz;
  n integer;
  granted boolean := false;
begin
  if u is null then raise exception 'Sign in required'; end if;
  if p_event is null or p_event not in ('visit', 'show', 'dismiss', 'shared') or (p_event in ('show', 'dismiss') and (p_kind is null or p_kind not in ('install', 'share'))) then raise exception 'Invalid message event'; end if;
  select p.created_at into born from public.profiles p where p.id = u and p.onboarded_at is not null;
  if born is null then return; end if;
  -- Respect answers recorded by the retired five-link share prompt.
  insert into public.workspace_messages(user_id, share_done_at, last_prompt_at, last_prompt_kind)
    select u, p.share_prompted_at, p.share_prompted_at, case when p.share_prompted_at is not null then 'share' end from public.profiles p where p.id = u on conflict (user_id) do nothing;
  select m.* into s from public.workspace_messages m where m.user_id = u for update;
  if p_event = 'visit' then
    if s.last_seen_at is null or s.last_seen_at <= now() - interval '30 minutes' then
      s.visits := s.visits + 1; s.visit_started_at := now();
    end if;
    s.last_seen_at := now();
  elsif p_event = 'show' and s.visit_started_at is not null then
    select count(*) into n from public.items i where i.user_id = u;
    if (s.last_prompt_at is null or s.last_prompt_at < s.visit_started_at)
      and (s.last_prompt_kind is null or s.last_prompt_kind = p_kind or s.last_prompt_at <= now() - interval '14 days')
      and ((p_kind = 'install' and n >= 3 and s.visits >= 2)
        or (p_kind = 'share' and n >= 10 and s.visits >= 3 and born <= now() - interval '7 days' and s.share_done_at is null and (s.share_next_at is null or s.share_next_at <= now()))) then
      s.last_prompt_at := now(); s.last_prompt_kind := p_kind; granted := true;
      -- An abandoned card also gets the cooldown, rather than nagging on reload.
      if p_kind = 'share' then s.share_next_at := now() + interval '60 days'; end if;
    end if;
  elsif p_event = 'dismiss' and p_kind = 'share' and s.last_prompt_kind = 'share' then
    s.share_next_at := now() + interval '60 days';
  elsif p_event = 'shared' then
    s.share_done_at := now();
  end if;
  update public.workspace_messages m set visits=s.visits, visit_started_at=s.visit_started_at, last_seen_at=s.last_seen_at,
    last_prompt_at=s.last_prompt_at, last_prompt_kind=s.last_prompt_kind, share_next_at=s.share_next_at, share_done_at=s.share_done_at where m.user_id=u;
  return query select s.visits, born, s.visit_started_at, s.last_prompt_at, s.last_prompt_kind, s.share_next_at, s.share_done_at, granted;
end;
$$;
revoke all on function public.workspace_message(text, text) from public;
grant execute on function public.workspace_message(text, text) to authenticated;
