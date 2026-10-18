-- Phase 4 (D-147): rename / merge tags. Merging records an alias so the same duplicate can't come back.
create table public.tag_aliases (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  alias text not null,
  tag_id uuid not null references public.tags on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, alias)
);
create index tag_aliases_tag_id_idx on public.tag_aliases (tag_id);
alter table public.tag_aliases enable row level security;
create policy "own tag_aliases" on public.tag_aliases for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.tag_aliases to authenticated;

-- Moves every link of p_from (and its child tags, onto the same relative paths under p_into), records p_from as an
-- alias of p_into, then deletes p_from's branch. Runs as the caller, so RLS keeps it to their own tags.
create or replace function public.merge_tag(p_from text, p_into text) returns void
language plpgsql security invoker set search_path = public as $$
declare
  f record;
  target uuid;
  into_id uuid;
begin
  if p_from = p_into or p_into like p_from || '/%' then
    raise exception 'Can''t merge a tag into itself or its own child';
  end if;
  for f in select id, path from tags where user_id = auth.uid() and (path = p_from or path like p_from || '/%') order by length(path) loop
    insert into tags (path) values (p_into || substr(f.path, length(p_from) + 1)) on conflict (user_id, path) do nothing;
    select id into target from tags where user_id = auth.uid() and path = p_into || substr(f.path, length(p_from) + 1);
    update item_tags set tag_id = target
      where tag_id = f.id and not exists (select 1 from item_tags x where x.item_id = item_tags.item_id and x.tag_id = target);
    update tag_aliases set tag_id = target where tag_id = f.id;
  end loop;
  select id into into_id from tags where user_id = auth.uid() and path = p_into;
  insert into tag_aliases (alias, tag_id) values (p_from, into_id)
    on conflict (user_id, alias) do update set tag_id = excluded.tag_id;
  delete from tags where user_id = auth.uid() and (path = p_from or path like p_from || '/%'); -- leftover item_tags go with them
end $$;

-- Renames a tag and its children; if the new name already exists, it's a merge.
create or replace function public.rename_tag(p_from text, p_to text) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if p_from = p_to then return; end if;
  if p_to like p_from || '/%' then
    raise exception 'Can''t move a tag inside itself';
  end if;
  if exists (select 1 from tags where user_id = auth.uid() and (path = p_to or path like p_to || '/%')) then
    perform merge_tag(p_from, p_to);
    return;
  end if;
  update tags set path = p_to || substr(path, length(p_from) + 1)
    where user_id = auth.uid() and (path = p_from or path like p_from || '/%');
  insert into tag_aliases (alias, tag_id) select p_from, id from tags where user_id = auth.uid() and path = p_to
    on conflict (user_id, alias) do update set tag_id = excluded.tag_id;
end $$;

grant execute on function public.merge_tag(text, text) to authenticated;
grant execute on function public.rename_tag(text, text) to authenticated;
