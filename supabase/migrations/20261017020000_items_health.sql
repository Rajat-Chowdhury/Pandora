-- D-67 / D-106: monthly dead-link check. "suspect" = failed once, re-checked a day later before it counts as "dead".
alter table public.items
  add column health text not null default 'ok' check (health in ('ok', 'suspect', 'dead', 'unknown')),
  add column checked_at timestamptz;
create index items_health_check_idx on public.items (user_id, checked_at nulls first);
