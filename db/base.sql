-- What the migrations expect from the platform (D-438): API roles, auth.uid(), account tables and the thumbnail ledger.
-- Run once on an empty Neon database, before db/migrations. The Data API sets the role and claims from our signed token.
do $$ begin
  if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
  if exists(select 1 from pg_roles where rolname='authenticator') then grant anon, service_role to authenticator; end if; -- Neon grants authenticated itself
end $$;

revoke create on schema public from public;
grant usage on schema public to anon, authenticated, service_role;
-- The migrations were written against these defaults and revoke from them; the last migration closes them again.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create function auth.uid() returns uuid language sql stable set search_path='' as $$
  select nullif(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub','')::uuid
$$;

-- Better Auth's tables (camelCase columns are its defaults). No API role is granted access.
create table auth.users(
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null default false,
  image text,
  provider text,
  username text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create table auth.sessions(
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references auth.users on delete cascade,
  token text not null unique,
  "expiresAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index sessions_user_idx on auth.sessions("userId");
create table auth.accounts(
  id uuid primary key default gen_random_uuid(),
  "userId" uuid not null references auth.users on delete cascade,
  "accountId" text not null,
  "providerId" text not null,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  unique("providerId","accountId")
);
create index accounts_user_idx on auth.accounts("userId");
create table auth.verifications(
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index verifications_identifier_idx on auth.verifications(identifier);
alter table auth.users enable row level security;
alter table auth.sessions enable row level security;
alter table auth.accounts enable row level security;
alter table auth.verifications enable row level security;

-- Files live in Neon Object Storage; this ledger keeps the per-account thumbnail limits in the database.
create schema storage;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text not null references storage.buckets, name text not null, created_at timestamptz not null default now(), unique(bucket_id,name));
alter table storage.buckets enable row level security;
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable set search_path='' as $$
  select (string_to_array(name,'/'))[1:cardinality(string_to_array(name,'/'))-1]
$$;

-- 20261021000000 revokes this Supabase helper; the last migration drops it.
create function public.rls_auto_enable() returns void language sql as $$ select $$;
