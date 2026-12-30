-- D-415: what a link looks like, for search. Written by the server after insert; RLS "own items" already covers it.
alter table public.items
  add column visual text check (char_length(visual) <= 300),
  add column colors text[] check (
    colors is null or (
      cardinality(colors) between 1 and 5
      and array_position(colors, null::text) is null
      and array_to_string(colors, ',') ~ '^#[0-9a-f]{6}(,#[0-9a-f]{6})*$'
    )
  );
