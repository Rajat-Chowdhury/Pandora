-- Feedback is submitted by signed-in users and read only through the admin dashboard.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant insert on public.feedback to authenticated;
create policy "submit own feedback" on public.feedback for insert to authenticated
  with check (user_id = (select auth.uid()));
