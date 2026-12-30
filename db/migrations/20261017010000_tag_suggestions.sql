-- docs/LLM_TAGGING.md §7: what the AI suggested for a link vs the tags you ended up with, to measure accuracy (§8).
create table public.tag_suggestions (
  item_id uuid primary key references public.items on delete cascade,
  suggested text[] not null,
  final text[],
  model text,
  created_at timestamptz not null default now()
);
alter table public.tag_suggestions enable row level security;
create policy "own tag_suggestions" on public.tag_suggestions for all to authenticated
  using (exists (select 1 from public.items i where i.id = tag_suggestions.item_id and i.user_id = (select auth.uid())))
  with check (exists (select 1 from public.items i where i.id = tag_suggestions.item_id and i.user_id = (select auth.uid())));
grant select, insert, update, delete on public.tag_suggestions to authenticated;
