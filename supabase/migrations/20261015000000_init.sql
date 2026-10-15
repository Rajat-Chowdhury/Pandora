-- DesignKit initial schema. See docs/TECH_STACK.md → Data model.
-- Every table is per-user and locked down with RLS.

create table public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  url text not null,
  url_normalized text not null,
  title text,
  description text,
  note text,
  site_name text,
  favicon_url text,
  thumb_path text, -- Storage path in `thumbs`; null => generated ASCII placeholder
  created_at timestamptz not null default now(),
  unique (user_id, url_normalized)
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  path text not null check (path ~ '^[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)*$'), -- 'components/buttons/animated'
  color text, -- set on root tags only; children derive their shade
  created_at timestamptz not null default now(),
  unique (user_id, path)
);

create table public.item_tags (
  item_id uuid not null references public.items on delete cascade,
  tag_id uuid not null references public.tags on delete cascade,
  position int not null default 0, -- 0 = primary tag, drives node colour
  primary key (item_id, tag_id)
);
create index item_tags_tag_id_idx on public.item_tags (tag_id);

-- Undirected: stored once with source_id < target_id
create table public.item_links (
  source_id uuid not null references public.items on delete cascade,
  target_id uuid not null references public.items on delete cascade,
  created_at timestamptz not null default now(),
  primary key (source_id, target_id),
  check (source_id < target_id)
);
create index item_links_target_id_idx on public.item_links (target_id);

create table public.waitlist (
  email text primary key check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  created_at timestamptz not null default now()
);

-- RLS --------------------------------------------------------------------------

alter table public.items enable row level security;
alter table public.tags enable row level security;
alter table public.item_tags enable row level security;
alter table public.item_links enable row level security;
alter table public.waitlist enable row level security;

create policy "own items" on public.items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own tags" on public.tags for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Join rows are only valid when both sides belong to the caller
create policy "own item_tags" on public.item_tags for all to authenticated
  using (exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid())))
  with check (
    exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid()))
    and exists (select 1 from public.tags t where t.id = tag_id and t.user_id = (select auth.uid()))
  );

create policy "own item_links" on public.item_links for all to authenticated
  using (exists (select 1 from public.items i where i.id = source_id and i.user_id = (select auth.uid())))
  with check (
    exists (select 1 from public.items i where i.id = source_id and i.user_id = (select auth.uid()))
    and exists (select 1 from public.items i where i.id = target_id and i.user_id = (select auth.uid()))
  );

-- Anyone can join the waitlist; nobody can read it through the API
create policy "join waitlist" on public.waitlist for insert to anon, authenticated with check (true);

grant select, insert, update, delete on public.items, public.tags, public.item_tags, public.item_links to authenticated;
grant insert on public.waitlist to anon, authenticated;

-- Storage: thumbnails at thumbs/{user_id}/{item_id}.webp, public read --------------

insert into storage.buckets (id, name, public) values ('thumbs', 'thumbs', true)
on conflict (id) do nothing;

create policy "own thumbs write" on storage.objects for insert to authenticated
  with check (bucket_id = 'thumbs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own thumbs update" on storage.objects for update to authenticated
  using (bucket_id = 'thumbs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own thumbs delete" on storage.objects for delete to authenticated
  using (bucket_id = 'thumbs' and (storage.foldername(name))[1] = (select auth.uid())::text);
