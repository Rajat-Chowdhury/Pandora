-- Phase 7a: each user's own AI connection (D-64, D-69, D-70). One per user.
-- The key is encrypted by the server (AES-256-GCM, AI_KEY_SECRET) before it reaches the database;
-- the browser can read its own row but never the plaintext key.

create table public.ai_connections (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  provider text not null check (provider in ('openrouter', 'gemini', 'openai', 'anthropic')),
  model text check (length(model) <= 200),
  key_ciphertext text not null,
  key_hint text check (length(key_hint) <= 8), -- last 4 characters, for display
  status text not null default 'ok' check (status in ('ok', 'error')),
  last_error text check (length(last_error) <= 300),
  checked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.ai_connections enable row level security;

create policy "own ai connection" on public.ai_connections for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.ai_connections to authenticated;
