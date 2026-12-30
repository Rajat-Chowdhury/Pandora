-- The share prompt (D-213) shows once, after 5 saved links; this records that it was shown and answered.
alter table public.profiles add column share_prompted_at timestamptz;
