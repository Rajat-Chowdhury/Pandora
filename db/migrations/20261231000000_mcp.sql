-- D-441M: people connect their own AI app to their library (docs/MCP.md). Better Auth owns these tables through
-- DATABASE_URL; no API role is granted access. Lists are jsonb because that is how its Postgres adapter writes them.
create table auth.jwks(
  id uuid primary key default gen_random_uuid(),
  "publicKey" text not null,
  "privateKey" text not null, -- encrypted with BETTER_AUTH_SECRET
  "createdAt" timestamptz not null,
  "expiresAt" timestamptz,
  alg text,
  crv text
);
create table auth."rateLimit"(
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  count integer not null,
  "lastRequest" bigint not null
);
create table auth."oauthClient"(
  id uuid primary key default gen_random_uuid(),
  "clientId" text not null unique,
  "clientSecret" text,
  "clientDiscoveryId" text,
  disabled boolean default false,
  "skipConsent" boolean,
  "enableEndSession" boolean,
  "subjectType" text,
  scopes jsonb,
  "clientCredentialsScopes" jsonb,
  "userId" uuid references auth.users on delete cascade,
  "createdAt" timestamptz,
  "updatedAt" timestamptz,
  name text,
  uri text,
  icon text,
  contacts jsonb,
  tos text,
  policy text,
  "softwareId" text,
  "softwareVersion" text,
  "softwareStatement" text,
  "redirectUris" jsonb not null,
  "postLogoutRedirectUris" jsonb,
  "backchannelLogoutUri" text,
  "backchannelLogoutSessionRequired" boolean,
  "tokenEndpointAuthMethod" text,
  "applicationType" text,
  jwks text,
  "jwksUri" text,
  "grantTypes" jsonb,
  "responseTypes" jsonb,
  "requirePKCE" boolean,
  "dpopBoundAccessTokens" boolean,
  "referenceId" text,
  metadata jsonb
);
create table auth."oauthResource"(
  id uuid primary key default gen_random_uuid(),
  identifier text not null unique,
  name text not null,
  "accessTokenTtl" integer,
  "refreshTokenTtl" integer,
  "signingAlgorithm" text,
  "signingKeyId" text,
  "allowedScopes" jsonb,
  "customClaims" jsonb,
  "dpopBoundAccessTokensRequired" boolean,
  disabled boolean default false,
  "createdAt" timestamptz,
  "updatedAt" timestamptz,
  "policyVersion" integer default 1,
  metadata jsonb
);
create table auth."oauthClientResource"(
  id uuid primary key default gen_random_uuid(),
  "clientId" text not null references auth."oauthClient"("clientId") on delete cascade,
  "resourceId" text not null references auth."oauthResource"(identifier) on delete cascade,
  metadata jsonb,
  "createdAt" timestamptz,
  unique("clientId","resourceId")
);
create table auth."oauthRefreshToken"(
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  "clientId" text not null references auth."oauthClient"("clientId") on delete cascade,
  "sessionId" uuid references auth.sessions on delete set null,
  "userId" uuid not null references auth.users on delete cascade,
  "referenceId" text,
  "authorizationCodeId" text,
  resources jsonb,
  "requestedUserInfoClaims" jsonb,
  "expiresAt" timestamptz,
  "createdAt" timestamptz,
  revoked timestamptz,
  "rotatedAt" timestamptz,
  "rotationReplayResponse" text,
  "rotationReplayExpiresAt" timestamptz,
  "authTime" timestamptz,
  confirmation jsonb,
  scopes jsonb not null
);
create index oauth_refresh_token_user_idx on auth."oauthRefreshToken"("userId","clientId");
create index oauth_refresh_token_client_idx on auth."oauthRefreshToken"("clientId");
create index oauth_refresh_token_session_idx on auth."oauthRefreshToken"("sessionId");
create index oauth_refresh_token_code_idx on auth."oauthRefreshToken"("authorizationCodeId");
create table auth."oauthAccessToken"(
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  "clientId" text not null references auth."oauthClient"("clientId") on delete cascade,
  "sessionId" uuid references auth.sessions on delete set null,
  "userId" uuid references auth.users on delete cascade,
  "referenceId" text,
  "authorizationCodeId" text,
  resources jsonb,
  "requestedUserInfoClaims" jsonb,
  "refreshId" uuid references auth."oauthRefreshToken" on delete cascade,
  "expiresAt" timestamptz,
  "createdAt" timestamptz,
  revoked timestamptz,
  confirmation jsonb,
  scopes jsonb not null
);
create index oauth_access_token_user_idx on auth."oauthAccessToken"("userId","clientId");
create index oauth_access_token_client_idx on auth."oauthAccessToken"("clientId");
create index oauth_access_token_session_idx on auth."oauthAccessToken"("sessionId");
create index oauth_access_token_refresh_idx on auth."oauthAccessToken"("refreshId");
create index oauth_access_token_code_idx on auth."oauthAccessToken"("authorizationCodeId");
create table auth."oauthConsent"(
  id uuid primary key default gen_random_uuid(),
  "clientId" text not null references auth."oauthClient"("clientId") on delete cascade,
  "userId" uuid references auth.users on delete cascade,
  "referenceId" text,
  resources jsonb,
  "requestedUserInfoClaims" jsonb,
  scopes jsonb not null,
  "createdAt" timestamptz,
  "updatedAt" timestamptz
);
create index oauth_consent_user_idx on auth."oauthConsent"("userId","clientId");
create index oauth_consent_client_idx on auth."oauthConsent"("clientId");
create table auth."oauthClientAssertion"(
  id text primary key, -- a digest the library computes
  "expiresAt" timestamptz not null
);
alter table auth.jwks enable row level security;
alter table auth."rateLimit" enable row level security;
alter table auth."oauthClient" enable row level security;
alter table auth."oauthResource" enable row level security;
alter table auth."oauthClientResource" enable row level security;
alter table auth."oauthRefreshToken" enable row level security;
alter table auth."oauthAccessToken" enable row level security;
alter table auth."oauthConsent" enable row level security;
alter table auth."oauthClientAssertion" enable row level security;

-- Every connector call spends one of 120 a minute, on top of the app's own save and preview limits.
create or replace function public.consume_limit(p_user uuid, p_operation text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n integer; seconds integer := 60; h integer; start_at timestamptz;
begin
  if p_user is null then return false; end if;
  n := case p_operation
    when 'preview' then 30 when 'save' then 120 when 'health' then 20
    when 'feedback' then 5 when 'export' then 3 when 'ascii' then 240
    when 'ai-usage' then 20 when 'ai-connect' then 10 when 'ai-select' then 20
    when 'ai-test' then 5 when 'ai-add' then 30 when 'ai-retag' then 10
    when 'mcp' then 120 when 'ai-pending' then 6 when 'ai-orphans' then 20
    when 'db-items' then 240 when 'db-tags' then 1200 when 'db-edges' then 3000
    when 'db-profile' then 30 when 'db-feedback' then 5 when 'db-ai' then 120
    when 'db-storage' then 120 when 'db-suggestions' then 240
    when 'item-create-day' then 200 else null end;
  if n is null then return false; end if;
  if p_operation='item-create-day' then seconds:=86400; end if;
  start_at := to_timestamp(floor(extract(epoch from now()) / seconds) * seconds);
  insert into public.rate_limits as r(key,window_start,hits)
    values(p_user::text||':'||p_operation,start_at,1)
  on conflict(key) do update set
    hits=case when r.window_start=start_at then least(r.hits+1,n+1) else 1 end,
    window_start=start_at returning hits into h;
  -- Only fixed operation keys can exist; retire obsolete keys without pruning on every request.
  if random()<0.01 then delete from public.rate_limits where window_start < now()-interval '2 days'; end if;
  return h<=n;
end $$;
