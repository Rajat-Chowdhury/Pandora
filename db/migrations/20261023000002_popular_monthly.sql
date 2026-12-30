-- D-368: opt-in discovery, private moderation, monthly publication. No existing saves are backfilled.
alter table public.items add column save_source text not null default 'unknown'
  check (save_source in ('unknown', 'capture', 'import', 'popular'));

create table public.discovery_preferences (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  enabled boolean not null default false,
  enabled_at timestamptz not null default now()
);
alter table public.discovery_preferences enable row level security;
create policy discovery_read_self on public.discovery_preferences for select to authenticated using (user_id = auth.uid());
revoke all on public.discovery_preferences from anon, authenticated;
grant select on public.discovery_preferences to authenticated;

create function public.set_discovery_preference(p_enabled boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null or p_enabled is null then raise exception 'Sign in required'; end if;
  insert into discovery_preferences(user_id, enabled) values (auth.uid(), p_enabled)
  on conflict (user_id) do update set enabled = excluded.enabled,
    enabled_at = case when discovery_preferences.enabled = excluded.enabled then discovery_preferences.enabled_at else now() end;
  if not p_enabled then delete from discovery_signals where user_id = auth.uid(); end if;
end $$;
revoke all on function public.set_discovery_preference(boolean) from public, anon;
grant execute on function public.set_discovery_preference(boolean) to authenticated;

create table public.discovery_signals (
  user_id uuid not null references auth.users on delete cascade,
  url_key text not null,
  url text not null,
  item_id uuid references public.items on delete set null,
  first_saved_at timestamptz not null default now(),
  primary key (user_id, url_key)
);
alter table public.discovery_signals enable row level security;
revoke all on public.discovery_signals from anon, authenticated;
create index discovery_month_idx on public.discovery_signals(first_saved_at);

-- Conservative: exclude query/fragment/share tokens, credentials, IPs and common private document hosts.
create function public.discovery_url_allowed(p_url text) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select length(p_url) <= 2000
    and p_url ~ '^https://([a-z0-9-]+\.)+[a-z]{2,}(/[^?#@[:space:]]*)?$'
    and p_url !~ '^https://([^/]+\.)?(local|internal|localhost)(/|$)'
    and p_url !~ '^https://([^/]+\.)?(notion\.so|notion\.site|figma\.com|docs\.google\.com|drive\.google\.com|dropbox\.com)(/|$)';
$$;

create function public.record_discovery_save() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.save_source = 'capture' and discovery_url_allowed(new.url)
    and exists (select 1 from discovery_preferences where user_id = new.user_id and enabled and enabled_at <= now()) then
    insert into discovery_signals(user_id, url_key, url, item_id)
    values (new.user_id, regexp_replace(regexp_replace(substr(new.url, 9), '^www\.', ''), '/+$', ''), new.url, new.id)
    on conflict (user_id, url_key) do update set item_id = excluded.item_id;
  end if;
  return new;
end $$;
revoke all on function public.record_discovery_save() from public, anon, authenticated;
create trigger record_discovery_save after insert on public.items for each row execute function public.record_discovery_save();

-- Edit these rows only in the Supabase dashboard; never copy personal titles, notes or tags here.
create function public.discovery_tags_allowed(p_tags text[]) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select cardinality(p_tags) <= 10 and coalesce(bool_and(t is not null and length(t) <= 120
    and t ~ '^[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)*$'), true) from unnest(p_tags) t;
$$;
create table public.popular_resources (
  url_key text primary key,
  url text not null check (public.discovery_url_allowed(url)),
  title text not null default '' check (length(title) <= 300),
  description text not null default '' check (length(description) <= 1000),
  image text check (image is null or (image ~ '^https://' and length(image) <= 2000)),
  site_name text not null default '' check (length(site_name) <= 120),
  tags text[] not null default '{}' check (public.discovery_tags_allowed(tags)),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text not null default '',
  reviewed_at timestamptz,
  check (status <> 'approved' or (length(trim(title)) > 0 and cardinality(tags) > 0 and reviewed_at is not null))
);
create table public.popular_runs (
  month date primary key check (extract(day from month) = 1),
  prepared_at timestamptz not null default now(),
  published_at timestamptz
);
create function public.stamp_popular_review() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if new.status is distinct from old.status then
    new.reviewed_at = case when new.status = 'pending' then null else now() end;
  end if;
  return new;
end $$;
revoke all on function public.stamp_popular_review() from public, anon, authenticated;
create trigger stamp_popular_review before update on public.popular_resources for each row execute function public.stamp_popular_review();
create table public.popular_monthly (
  month date not null references public.popular_runs,
  url_key text not null references public.popular_resources,
  unique_savers integer not null check (unique_savers >= 5),
  favourites integer not null check (favourites between 0 and unique_savers),
  score integer generated always as (unique_savers + favourites) stored,
  featured boolean not null default false,
  primary key (month, url_key)
);
alter table public.popular_resources enable row level security;
alter table public.popular_runs enable row level security;
alter table public.popular_monthly enable row level security;
revoke all on public.popular_resources, public.popular_runs, public.popular_monthly from anon, authenticated;
grant all on public.discovery_preferences, public.discovery_signals, public.popular_resources, public.popular_runs, public.popular_monthly to service_role;

create function public.prepare_popular_month(p_month date) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_month is null or extract(day from p_month) <> 1 or p_month >= date_trunc('month', now() at time zone 'UTC')::date then
    raise exception 'Use a completed UTC calendar month';
  end if;
  perform pg_advisory_xact_lock(hashtext('popular-monthly'));
  if exists (select 1 from popular_runs where month = p_month) then return; end if;
  insert into popular_runs(month) values (p_month);
  -- One retained, independently captured resource per opted-in account; imports and Popular never vote.
  insert into popular_resources(url_key, url)
  select s.url_key, min(s.url) from discovery_signals s
  join items i on i.id = s.item_id and i.user_id = s.user_id
  join discovery_preferences p on p.user_id = s.user_id and p.enabled
  left join popular_resources r on r.url_key = s.url_key
  where s.first_saved_at >= (p_month::timestamp at time zone 'UTC')
    and s.first_saved_at < ((p_month + interval '1 month')::timestamp at time zone 'UTC')
    and coalesce(r.status, 'pending') <> 'rejected'
  group by s.url_key having count(*) >= 5
  order by count(*) + count(*) filter (where i.favorite) desc, s.url_key limit 20
  on conflict (url_key) do nothing;
  insert into popular_monthly(month, url_key, unique_savers, favourites)
  select p_month, s.url_key, count(*), count(*) filter (where i.favorite) from discovery_signals s
  join items i on i.id = s.item_id and i.user_id = s.user_id
  join discovery_preferences p on p.user_id = s.user_id and p.enabled
  join popular_resources r on r.url_key = s.url_key and r.status <> 'rejected'
  where s.first_saved_at >= (p_month::timestamp at time zone 'UTC')
    and s.first_saved_at < ((p_month + interval '1 month')::timestamp at time zone 'UTC')
  group by s.url_key having count(*) >= 5
  order by count(*) + count(*) filter (where i.favorite) desc, s.url_key limit 20;
end $$;

create function public.publish_popular_month(p_month date) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtext('popular-monthly'));
  if not exists (select 1 from popular_runs where month = p_month) then raise exception 'Prepare this month first'; end if;
  update popular_monthly set featured = false where month = p_month;
  update popular_monthly m set featured = true from popular_resources r
    where m.month = p_month and m.url_key = r.url_key and r.status = 'approved';
  update popular_runs set published_at = now() where month = p_month;
end $$;
revoke all on function public.prepare_popular_month(date), public.publish_popular_month(date) from public, anon, authenticated;
grant execute on function public.prepare_popular_month(date), public.publish_popular_month(date) to service_role;

-- The only public read path exposes reviewed page metadata, never accounts, votes or personal content.
create function public.get_published_popular()
returns table(url text, title text, description text, image text, site_name text, tags text[])
language sql stable security definer set search_path = public, pg_temp as $$
  select r.url, r.title, r.description, r.image, r.site_name, r.tags
  from popular_monthly m join popular_resources r using(url_key)
  where m.month = (select max(month) from popular_runs where published_at is not null)
    and m.featured and r.status = 'approved'
  order by m.score desc, m.unique_savers desc, m.url_key limit 20;
$$;
revoke all on function public.get_published_popular() from public;
grant execute on function public.get_published_popular() to anon, authenticated, service_role;
revoke all on function public.discovery_url_allowed(text), public.discovery_tags_allowed(text[]) from public, anon, authenticated;
grant execute on function public.discovery_url_allowed(text), public.discovery_tags_allowed(text[]) to service_role;
