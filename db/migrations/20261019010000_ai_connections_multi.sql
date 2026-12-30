-- Several AI connections per user, one per provider, tried in `position` order (D-178).
-- When one runs out of quota or fails, the next one answers.
alter table public.ai_connections drop constraint ai_connections_pkey;
alter table public.ai_connections add primary key (user_id, provider);
alter table public.ai_connections add column position int not null default 0;
-- RLS is unchanged: "own ai connection" already limits every row to its owner, and keys stay sealed (D-70).
