-- Favourites (D-211): a heart on each saved link's card, and a Favourites filter. RLS on items already scopes it.
alter table public.items add column favorite boolean not null default false;
