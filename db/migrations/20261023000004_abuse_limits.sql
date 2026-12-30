-- D-369: fixed shared policies and database-bound resource budgets.
revoke all on function public.hit_rate_limit(text,integer,integer) from public, anon, authenticated, service_role;
revoke all on public.rate_limits from public, anon, authenticated;

-- Seed today's retained saves; creation/deletion history before this migration cannot be reconstructed.
insert into public.rate_limits(key,window_start,hits)
select user_id::text||':item-create-day', date_trunc('day',now() at time zone 'UTC') at time zone 'UTC', least(count(*)::integer,201)
from public.items where created_at >= (date_trunc('day',now() at time zone 'UTC') at time zone 'UTC')
  and created_at <= now() group by user_id on conflict(key) do nothing;

create function public.consume_limit(p_user uuid, p_operation text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n integer; seconds integer := 60; h integer; start_at timestamptz;
begin
  if p_user is null then return false; end if;
  n := case p_operation
    when 'preview' then 30 when 'save' then 120 when 'health' then 20
    when 'feedback' then 5 when 'export' then 3 when 'ascii' then 240
    when 'ai-usage' then 20 when 'ai-connect' then 10 when 'ai-select' then 20
    when 'ai-test' then 5 when 'ai-add' then 30 when 'ai-retag' then 10
    when 'ai-pending' then 6 when 'ai-orphans' then 20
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
revoke all on function public.consume_limit(uuid,text) from public, anon, authenticated, service_role;

create function public.check_rate_limit(p_operation text) returns boolean
language sql security definer set search_path = '' as $$
  select public.consume_limit(auth.uid(),p_operation);
$$;
revoke all on function public.check_rate_limit(text) from public, anon;
grant execute on function public.check_rate_limit(text) to authenticated;

create table public.account_guards(user_id uuid primary key references auth.users on delete cascade);
alter table public.account_guards enable row level security;
revoke all on public.account_guards from public, anon, authenticated, service_role;
create function public.lock_account(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.account_guards(user_id) values(p_user) on conflict(user_id) do update set user_id=excluded.user_id;
end $$;
revoke all on function public.lock_account(uuid) from public, anon, authenticated, service_role;

-- In-flight work is bounded independently of daily usage, including personal-key calls.
-- Sixty simultaneous calls still permit spending the entire Pandora allowance in a minute.
create table public.ai_work (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  expires_at timestamptz not null default(now()+interval '10 minutes')
);
create index ai_work_user_idx on public.ai_work(user_id);
alter table public.ai_work enable row level security;
revoke all on public.ai_work from public, anon, authenticated, service_role;
create function public.begin_ai_work(p_user_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare token uuid;
begin
  perform public.lock_account(p_user_id);
  delete from public.ai_work where user_id=p_user_id and expires_at<=now();
  if (select count(*) from public.ai_work where user_id=p_user_id)>=60 then return null; end if;
  insert into public.ai_work(user_id) values(p_user_id) returning id into token;
  return token;
end $$;
create function public.end_ai_work(p_id uuid) returns void
language sql security definer set search_path = '' as $$ delete from public.ai_work where id=p_id; $$;
revoke all on function public.begin_ai_work(uuid), public.end_ai_work(uuid) from public, anon, authenticated;
grant execute on function public.begin_ai_work(uuid), public.end_ai_work(uuid) to service_role;

create function public.save_capacity() returns text
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return 'Sign in to save links.'; end if;
  if (select count(*) from public.items where user_id=auth.uid())>=1000 then return 'Your library has reached its 1,000-link limit. Delete a link before adding another.'; end if;
  if exists(select 1 from public.rate_limits where key=auth.uid()::text||':item-create-day'
    and window_start=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC' and hits>=200)
    then return 'You have added 200 links today. Try again after midnight UTC.'; end if;
  return '';
end $$;
revoke all on function public.save_capacity() from public, anon;
grant execute on function public.save_capacity() to authenticated;

-- Serialize counts for one owner, including direct API writes and multi-row inserts.
create function public.guard_account_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare u uuid; row_data jsonb; old_data jsonb; op text;
begin
  -- Deletion must remain possible at every cap, including cascades during account removal.
  if TG_OP='DELETE' then return old; end if;
  row_data:=case when TG_OP='DELETE' then to_jsonb(old) else to_jsonb(new) end;
  if TG_OP='UPDATE' then
    old_data:=to_jsonb(old);
    if (row_data->>'user_id') is distinct from (old_data->>'user_id')
      or (row_data->>'id') is distinct from (old_data->>'id')
      or (row_data->>'item_id') is distinct from (old_data->>'item_id')
      or (row_data->>'source_id') is distinct from (old_data->>'source_id')
      or (row_data->>'target_id') is distinct from (old_data->>'target_id') then
      raise exception 'Resource ownership and identity cannot change' using errcode='23514';
    end if;
  end if;
  if TG_TABLE_NAME in ('item_tags','tag_suggestions') then
    select user_id into u from public.items where id=(row_data->>'item_id')::uuid;
  elsif TG_TABLE_NAME='item_links' then
    select user_id into u from public.items where id=(row_data->>'source_id')::uuid;
  elsif TG_TABLE_NAME='profiles' then u:=(row_data->>'id')::uuid;
  else u:=(row_data->>'user_id')::uuid; end if;
  -- Cascaded deletes need no additional budget after their parent has gone.
  if u is null and TG_OP='DELETE' then return old; end if;
  if u is null then raise exception 'Owned resource required' using errcode='23514'; end if;
  perform public.lock_account(u);
  op:=case TG_TABLE_NAME when 'items' then 'db-items' when 'tags' then 'db-tags'
    when 'tag_aliases' then 'db-tags' when 'profiles' then 'db-profile'
    when 'feedback' then 'db-feedback' when 'ai_connections' then 'db-ai'
    when 'discovery_preferences' then 'db-profile' when 'tag_suggestions' then 'db-suggestions' else 'db-edges' end;
  if not public.consume_limit(u,op) then raise exception 'Too many changes. Try again shortly.' using errcode='P0001'; end if;
  if TG_OP='INSERT' then
    if TG_TABLE_NAME='items' then
      if (select count(*) from public.items where user_id=u)>1000 then raise exception 'Library limit: 1,000 links' using errcode='P0001'; end if;
      if not public.consume_limit(u,'item-create-day') then raise exception 'Daily limit: 200 new links' using errcode='P0001'; end if;
    elsif TG_TABLE_NAME='tags' then
      if (select count(*) from public.tags where user_id=u)>1000 then raise exception 'Tag limit: 1,000' using errcode='P0001'; end if;
    elsif TG_TABLE_NAME='tag_aliases' then
      if (select count(*) from public.tag_aliases where user_id=u)>1000 then raise exception 'Alias limit: 1,000' using errcode='P0001'; end if;
    elsif TG_TABLE_NAME='item_links' then
      if (select count(*) from public.item_links l join public.items i on i.id=l.source_id where i.user_id=u)>5000 then raise exception 'Manual connection limit: 5,000' using errcode='P0001'; end if;
    end if;
  end if;
  if TG_OP<>'DELETE' and TG_TABLE_NAME='item_tags' then
    if (select count(*) from public.item_tags where item_id=(row_data->>'item_id')::uuid)>10 then raise exception 'Tag limit: 10 per resource' using errcode='P0001'; end if;
    if not exists(select 1 from public.tags where id=(row_data->>'tag_id')::uuid and user_id=u) then raise exception 'Owned tag required' using errcode='23514'; end if;
  end if;
  if TG_OP<>'DELETE' and TG_TABLE_NAME='tag_aliases' then
    if not exists(select 1 from public.tags where id=(row_data->>'tag_id')::uuid and user_id=u) then raise exception 'Owned tag required' using errcode='23514'; end if;
  end if;
  if TG_OP<>'DELETE' and TG_TABLE_NAME='item_links' then
    if not exists(select 1 from public.items where id=(row_data->>'target_id')::uuid and user_id=u) then raise exception 'Owned link required' using errcode='23514'; end if;
  end if;
  if TG_OP='DELETE' then return old; end if;
  return new;
end $$;
revoke all on function public.guard_account_write() from public, anon, authenticated, service_role;
do $$ declare t text; begin
  foreach t in array array['items','tags','item_tags','item_links','tag_aliases','profiles','feedback','ai_connections','tag_suggestions','discovery_preferences'] loop
    execute format('create trigger abuse_guard after insert or update or delete on public.%I for each row execute function public.guard_account_write()',t);
  end loop;
end $$;

-- Editing tags must not erase the old selection when a new tag/cap check fails.
create function public.replace_item_tags(p_item_id uuid,p_tag_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid:=auth.uid();
begin
  if u is null or not exists(select 1 from public.items where id=p_item_id and user_id=u) then raise exception 'Owned resource required'; end if;
  if p_tag_ids is null or cardinality(p_tag_ids)>10 or
    (select count(*) from public.tags where id=any(p_tag_ids) and user_id=u)<>cardinality(p_tag_ids) then raise exception 'Choose up to ten owned tags'; end if;
  perform public.lock_account(u);
  if not public.consume_limit(u,'db-edges') then raise exception 'Too many tag changes'; end if;
  delete from public.item_tags where item_id=p_item_id;
  insert into public.item_tags(item_id,tag_id,position)
    select p_item_id,t.id,(t.position-1)::integer from unnest(p_tag_ids) with ordinality as t(id,position);
end $$;
revoke all on function public.replace_item_tags(uuid,uuid[]) from public,anon;
grant execute on function public.replace_item_tags(uuid,uuid[]) to authenticated;

-- NOT VALID preserves legacy rows; all new or changed rows must meet these bounds.
alter table public.items add constraint item_payload_bounds check (
  length(url)<=2000 and length(url_normalized)<=2000 and coalesce(length(title),0)<=300
  and coalesce(length(description),0)<=1000 and coalesce(length(note),0)<=5000
  and coalesce(length(site_name),0)<=120 and coalesce(length(favicon_url),0)<=2000
  and coalesce(length(thumb_path),0)<=200) not valid;
alter table public.tags add constraint tag_payload_bounds check(length(path)<=120 and coalesce(length(color),0)<=40) not valid;
alter table public.profiles add constraint profile_payload_bounds check(octet_length(interests::text)<=2000) not valid;
alter table public.tag_aliases add constraint alias_payload_bounds check(length(alias)<=120) not valid;
alter table public.item_tags add constraint tag_position_bounds check(position between 0 and 9) not valid;
alter table public.ai_connections add constraint ai_payload_bounds check(length(key_ciphertext)<=8192) not valid;
alter table public.tag_suggestions add constraint suggestion_payload_bounds check(
  cardinality(suggested)<=10 and coalesce(cardinality(final),0)<=10
  and octet_length(suggested::text)<=2000 and coalesce(octet_length(final::text),0)<=2000
  and coalesce(length(model),0)<=200) not valid;

-- Uploads now go through trusted server capture, after verifying the resource belongs to the session.
drop policy if exists "own thumbs write" on storage.objects;
drop policy if exists "own thumbs update" on storage.objects;
update storage.buckets set file_size_limit=1000000, allowed_mime_types=array['image/webp'] where id='thumbs';
create function public.guard_thumbnail() returns trigger
language plpgsql security definer set search_path = '' as $$
declare u uuid; item uuid;
begin
  if new.bucket_id<>'thumbs' then return new; end if;
  if new.name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}(-[0-9a-f]{6}-[0-9a-f]{6})?\.webp$' then raise exception 'Invalid thumbnail path'; end if;
  u:=split_part(new.name,'/',1)::uuid;
  item:=substring(split_part(new.name,'/',2),1,36)::uuid;
  perform public.lock_account(u);
  if not exists(select 1 from public.items where id=item and user_id=u) then raise exception 'Owned resource required'; end if;
  if not public.consume_limit(u,'db-storage') then raise exception 'Too many thumbnail writes'; end if;
  if (select count(*) from storage.objects where bucket_id='thumbs' and name like u::text||'/%')>1000 then raise exception 'Thumbnail limit: 1,000 per account'; end if;
  if (select count(*) from storage.objects where bucket_id='thumbs' and left(name,73)=left(new.name,73))>1 then raise exception 'One thumbnail per resource'; end if;
  return new;
end $$;
revoke all on function public.guard_thumbnail() from public, anon, authenticated, service_role;
create trigger thumbnail_guard after insert or update on storage.objects for each row execute function public.guard_thumbnail();
