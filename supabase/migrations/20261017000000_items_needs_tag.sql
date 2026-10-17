-- D-103: a link saved while the user's AI was down waits here to be auto-tagged once the AI answers again.
alter table public.items add column needs_tag boolean not null default false;
create index items_needs_tag_idx on public.items (user_id) where needs_tag;
