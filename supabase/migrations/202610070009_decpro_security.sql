-- Security audit: no data removal, no rewrites of applied migrations.
-- Admin RPCs now require a server-issued, session-bound 10 minute grant.
-- Apply together with the frontend; existing admins must verify again.
begin;
create schema if not exists decpro_private;
revoke all on schema decpro_private from public,anon,authenticated;
create table if not exists decpro_private.admin_challenges (
 session_id uuid primary key references auth.sessions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 expires_at timestamptz not null,
 credential_version text not null
);
alter table decpro_private.admin_challenges enable row level security;
revoke all on decpro_private.admin_challenges from public,anon,authenticated;

create or replace function public.decpro_has_admin_challenge() returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(
  select 1 from decpro_private.admin_challenges g
  join auth.sessions s on s.id=g.session_id and s.user_id=g.user_id
  join auth.users u on u.id=g.user_id
  join public.platform_admins p on p.user_id=g.user_id
  where g.user_id=auth.uid() and g.session_id::text=auth.jwt()->>'session_id'
  and (to_jsonb(p)->>'is_admin')='true'
  and g.expires_at>statement_timestamp()
  and g.credential_version=md5(coalesce(u.encrypted_password,'')||coalesce(u.email,''))
 );
$$;
revoke all on function public.decpro_has_admin_challenge() from public,anon;
grant execute on function public.decpro_has_admin_challenge() to authenticated;

create or replace function public.decpro_issue_admin_challenge(p_user_id uuid,p_session_id uuid,p_ttl integer default 600)
returns void language plpgsql security definer set search_path='' as $$
declare version text; begin
 -- EXECUTE is granted only to service_role. Never accept a grant from an Auth JWT.
 if p_ttl is null or p_ttl not between 1 and 600 then raise exception 'Invalid challenge lifetime' using errcode='23514'; end if;
 select md5(coalesce(u.encrypted_password,'')||coalesce(u.email,'')) into version
 from auth.users u join auth.sessions s on s.user_id=u.id
 join public.platform_admins p on p.user_id=u.id
 where u.id=p_user_id and s.id=p_session_id and (to_jsonb(p)->>'is_admin')='true';
 if version is null then raise exception 'Administrative access denied' using errcode='42501'; end if;
 delete from decpro_private.admin_challenges where expires_at<=statement_timestamp();
 insert into decpro_private.admin_challenges values(p_session_id,p_user_id,statement_timestamp()+make_interval(secs=>p_ttl),version)
 on conflict(session_id) do update set user_id=excluded.user_id,expires_at=excluded.expires_at,credential_version=excluded.credential_version;
end $$;
revoke all on function public.decpro_issue_admin_challenge(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.decpro_issue_admin_challenge(uuid,uuid,integer) to service_role;

create or replace function public.decpro_revoke_admin_challenge() returns void
language sql security definer set search_path='' as $$
 delete from decpro_private.admin_challenges where user_id=auth.uid() and session_id::text=auth.jwt()->>'session_id';
$$;
revoke all on function public.decpro_revoke_admin_challenge() from public,anon;
grant execute on function public.decpro_revoke_admin_challenge() to authenticated;

-- Pre-challenge throttling needs the first factor only, but disabled admins
-- must not pass even this authorization check.
create or replace function public.decpro_take_admin_attempt() returns boolean
language plpgsql security definer set search_path='' as $$
declare accepted boolean; begin
 if auth.uid() is null or not exists(select 1 from public.platform_admins p where p.user_id=auth.uid() and (to_jsonb(p)->>'is_admin')='true') then return false; end if;
 insert into public.decpro_admin_challenge_attempts as a values(auth.uid(),1,statement_timestamp())
 on conflict(user_id) do update set
 attempts=case when a.window_started_at<=statement_timestamp()-interval '15 minutes' then 1 else a.attempts+1 end,
 window_started_at=case when a.window_started_at<=statement_timestamp()-interval '15 minutes' then statement_timestamp() else a.window_started_at end
 where a.attempts<5 or a.window_started_at<=statement_timestamp()-interval '15 minutes'
 returning true into accepted;
 return coalesce(accepted,false);
end $$;
revoke all on function public.decpro_take_admin_attempt() from public,anon;
grant execute on function public.decpro_take_admin_attempt() to authenticated;

create or replace function public.decpro_assert_platform_admin() returns void
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.decpro_has_admin_challenge() then raise exception 'Administrative access denied' using errcode='42501'; end if;
end $$;
revoke all on function public.decpro_assert_platform_admin() from public,anon,authenticated;

create or replace function public.decpro_marketplace_admin() returns boolean
language sql stable security definer set search_path='' as $$ select public.decpro_has_admin_challenge(); $$;
revoke all on function public.decpro_marketplace_admin() from public,anon;
grant execute on function public.decpro_marketplace_admin() to authenticated;

-- Preserve existing RPC signatures/implementations, including the commercial
-- functions provisioned outside this repository. Move originals to an unexposed
-- schema and put a common guard at every public administrative entry point.
-- Function OIDs/internal dependencies survive ALTER FUNCTION SET SCHEMA.
do $$
declare f record; signature text; arguments text; calls text; body text;
begin
 for f in select p.oid,p.proname,p.pronargs,p.proretset,p.prorettype,
   pg_get_function_arguments(p.oid) args,pg_get_function_identity_arguments(p.oid) identity_args,
   pg_get_function_result(p.oid) result
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.prokind='f' and p.proname ~ '^(admin_|decpro_admin_)'
  and not exists(select 1 from pg_proc old join pg_namespace ns on ns.oid=old.pronamespace
    where ns.nspname='decpro_private' and old.proname=p.proname and old.proargtypes=p.proargtypes)
 loop
  signature=format('%I(%s)',f.proname,f.identity_args);
  select string_agg('$'||i::text,', ' order by i) into calls from generate_series(1,f.pronargs) i;
  calls=coalesce(calls,'');
  execute format('alter function public.%s set schema decpro_private',signature);
  execute format('revoke all on function decpro_private.%s from public,anon,authenticated',signature);
  if f.prorettype='void'::regtype then body=format('perform decpro_private.%I(%s); return;',f.proname,calls);
  elsif f.proretset then body=format('return query select * from decpro_private.%I(%s);',f.proname,calls);
  else body=format('return decpro_private.%I(%s);',f.proname,calls); end if;
  execute format('create function public.%I(%s) returns %s language plpgsql security definer set search_path='''' as $secure$ begin perform public.decpro_assert_platform_admin(); %s end $secure$',f.proname,f.args,f.result,body);
  execute format('revoke all on function public.%s from public,anon',signature);
  execute format('grant execute on function public.%s to authenticated',signature);
 end loop;
end $$;

-- Sensitive foundation tables are mutated through existing authorized RPCs.
-- Restrictive SELECT policies contain any permissive pre-existing policy.
create or replace function public.decpro_member_of(p_organization uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organization_members where user_id=auth.uid() and organization_id=p_organization);
$$;
revoke all on function public.decpro_member_of(uuid) from public,anon;
grant execute on function public.decpro_member_of(uuid) to authenticated;
do $$
declare t text; predicate text; column_name text;
begin
 foreach t in array array['organizations','organization_members','subscriptions','profiles','platform_admins'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke insert,update,delete,truncate,references,trigger on public.%I from public,anon,authenticated',t);
  -- Revoke column-level DML as well; a table-level REVOKE alone does not do this.
  for column_name in select a.attname from pg_attribute a where a.attrelid=format('public.%I',t)::regclass and a.attnum>0 and not a.attisdropped loop
   execute format('revoke insert(%I),update(%I),references(%I) on public.%I from public,anon,authenticated',column_name,column_name,column_name,t);
  end loop;
  execute format('revoke select on public.%I from public,anon',t);
  execute format('grant select on public.%I to authenticated',t);
  predicate=case t when 'organizations' then 'public.decpro_member_of(id)'
   when 'subscriptions' then 'public.decpro_member_of(organization_id)'
   when 'profiles' then 'id=auth.uid()' else 'user_id=auth.uid()' end;
  execute format('drop policy if exists decpro_security_read on public.%I',t);
  execute format('drop policy if exists decpro_security_boundary on public.%I',t);
  execute format('create policy decpro_security_read on public.%I for select to authenticated using(%s)',t,predicate);
  execute format('create policy decpro_security_boundary on public.%I as restrictive for select to authenticated using(%s)',t,predicate);
 end loop;
end $$;

-- Authenticated users may choose only a known plan for their pending company.
-- These guards also constrain calls to legacy SECURITY DEFINER commercial RPCs.
create or replace function public.decpro_guard_commercial_write() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 -- Trusted SQL/service maintenance with no end-user identity is outside RLS.
 if auth.uid() is null then return new; end if;
 if tg_table_name='organizations' then
  if (tg_op='INSERT' and new.status<>'pending') or (tg_op='UPDATE' and new.status is distinct from old.status) then
   perform public.decpro_assert_platform_admin();
  end if;
 else
  if new.plan is not null and new.plan::text not in ('monthly','quarterly','annual') then raise exception 'Invalid subscription plan' using errcode='23514'; end if;
  if public.decpro_has_admin_challenge() then return new; end if;
  -- create_organization may insert its initial subscription before membership.
  -- Direct table INSERT is revoked; UPDATE requires the authenticated member.
  if (tg_op='UPDATE' and not public.decpro_member_of(new.organization_id)) or not exists(select 1 from public.organizations where id=new.organization_id and status='pending') then raise exception 'Subscription access denied' using errcode='42501'; end if;
  if new.payment_status::text not in ('awaiting_plan','awaiting_payment') or new.approved_at is not null or new.approved_by is not null then raise exception 'Payment approval denied' using errcode='42501'; end if;
  if tg_op='UPDATE' and (new.organization_id<>old.organization_id or old.payment_status::text='paid') then raise exception 'Subscription identity or approved payment cannot change' using errcode='42501'; end if;
 end if;
 return new;
end $$;
revoke all on function public.decpro_guard_commercial_write() from public,anon,authenticated;
drop trigger if exists decpro_security_organization on public.organizations;
create trigger decpro_security_organization before insert or update of status on public.organizations for each row execute function public.decpro_guard_commercial_write();
drop trigger if exists decpro_security_subscription on public.subscriptions;
create trigger decpro_security_subscription before insert or update on public.subscriptions for each row execute function public.decpro_guard_commercial_write();

-- PostgreSQL numeric considers NaN greater than every finite number: >= 0 is
-- insufficient. NOT VALID preserves historical rows while securing new writes.
do $$
declare c record; constraint_name text;
begin
 for c in select a.attname,n.nspname,t.relname from pg_attribute a
  join pg_class t on t.oid=a.attrelid join pg_namespace n on n.oid=t.relnamespace
  where n.nspname='public' and t.relname in ('events','inventory_items','supplier_catalog_items','event_suppliers','supplier_requests','quotes','quote_items','transactions')
  and a.atttypid='numeric'::regtype and a.attnum>0 and not a.attisdropped loop
  constraint_name='decpro_finite_'||c.attname;
  if not exists(select 1 from pg_constraint where conrelid=format('%I.%I',c.nspname,c.relname)::regclass and conname=constraint_name) then
   execute format('alter table %I.%I add constraint %I check (%I is null or %I::text not in (''NaN'',''Infinity'',''-Infinity'')) not valid',c.nspname,c.relname,constraint_name,c.attname,c.attname);
  end if;
 end loop;
end $$;

-- Bucket boundaries remain restrictive even if a project has older broad policies.
create or replace function public.decpro_asset_access(p_name text) returns boolean
language plpgsql stable set search_path='' as $$
declare tenant text; begin
 if p_name is null or length(p_name)>500 or p_name ~ '[^a-zA-Z0-9_./-]' or position('..' in p_name)>0 then return false; end if;
 tenant=split_part(p_name,'/',1);
 if tenant !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then return false; end if;
 return public.decpro_can_operate(tenant::uuid);
end $$;
drop policy if exists decpro_provider_assets_read_boundary on storage.objects;
create policy decpro_provider_assets_read_boundary on storage.objects as restrictive for select to public
 using(bucket_id<>'decpro-providers' or (auth.uid() is not null and public.decpro_provider_storage_access(name,false)));
drop policy if exists decpro_provider_assets_insert_boundary on storage.objects;
create policy decpro_provider_assets_insert_boundary on storage.objects as restrictive for insert to public
 with check(bucket_id<>'decpro-providers' or (auth.uid() is not null and public.decpro_provider_storage_access(name,true)));
drop policy if exists decpro_provider_assets_delete_boundary on storage.objects;
create policy decpro_provider_assets_delete_boundary on storage.objects as restrictive for delete to public
 using(bucket_id<>'decpro-providers' or (auth.uid() is not null and public.decpro_provider_storage_access(name,true)));
drop policy if exists decpro_no_asset_overwrite on storage.objects;
create policy decpro_no_asset_overwrite on storage.objects as restrictive for update to public
 using(bucket_id not in ('decpro-assets','decpro-providers')) with check(bucket_id not in ('decpro-assets','decpro-providers'));

-- Atomic statement-level quota: shared by every application instance and direct
-- REST writes. A bulk statement counts once; transactions are never split.
create table if not exists decpro_private.write_attempts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 attempts integer not null check(attempts between 1 and 300),window_started_at timestamptz not null
);
alter table decpro_private.write_attempts enable row level security;
revoke all on decpro_private.write_attempts from public,anon,authenticated;
create or replace function public.decpro_limit_write() returns trigger
language plpgsql security definer set search_path='' as $$
declare accepted boolean; begin
 if auth.uid() is null then return null; end if;
 insert into decpro_private.write_attempts as a values(auth.uid(),1,statement_timestamp())
 on conflict(user_id) do update set
 attempts=case when a.window_started_at<=statement_timestamp()-interval '10 minutes' then 1 else a.attempts+1 end,
 window_started_at=case when a.window_started_at<=statement_timestamp()-interval '10 minutes' then statement_timestamp() else a.window_started_at end
 where a.attempts<300 or a.window_started_at<=statement_timestamp()-interval '10 minutes'
 returning true into accepted;
 if not coalesce(accepted,false) then raise exception 'Write limit reached' using errcode='54000'; end if;
 return null;
end $$;
revoke all on function public.decpro_limit_write() from public,anon,authenticated;
do $$ declare t text; f record; begin
 foreach t in array array['organizations','organization_members','subscriptions','profiles','clients','events','inventory_items','suppliers','supplier_catalog_items','event_suppliers','supplier_requests','event_tasks','event_colors','event_references','inventory_reservations','quotes','quote_items','transactions','appointments','decpro_accounts','client_profiles','provider_categories','provider_profiles','provider_service_areas','provider_portfolio','provider_partnerships','client_favorites','conversations','messages','client_contracts','contract_installments','contract_payments','contract_history'] loop
  execute format('drop trigger if exists decpro_security_write_limit on public.%I',t);
  execute format('create trigger decpro_security_write_limit before insert or update or delete on public.%I for each statement execute function public.decpro_limit_write()',t);
 end loop;
 -- Trigger-only functions do not need a callable public/anonymous API grant.
 for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.prorettype='trigger'::regtype and p.proname like 'decpro_%' loop
  execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 end loop;
end $$;

-- BEFORE ROW triggers run before RLS WITH CHECK. Check the tenant BEFORE any
-- SECURITY DEFINER query/lock, so forged foreign IDs cannot disclose inventory
-- availability through different capacity errors or lock another tenant's row.
do $$ declare f record; guarded_body text; begin
 for f in select p.oid,p.proname,pg_get_function_arguments(p.oid) args,p.prosrc
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('decpro_check_reservation','decpro_check_inventory_capacity','decpro_quote_totals','decpro_quote_item_lock','decpro_refresh_quote') loop
  if position('Tenant access denied' in f.prosrc)=0 then
   guarded_body=regexp_replace(f.prosrc,'\mbegin\M',
    'begin if auth.uid() is not null and not public.decpro_can_operate(case when tg_op=''DELETE'' then old.organization_id else new.organization_id end) then raise exception ''Tenant access denied'' using errcode=''42501''; end if;', 'i');
   if guarded_body=f.prosrc then raise exception 'Tenant trigger preflight failed'; end if;
   execute format('create or replace function public.%I(%s) returns trigger language plpgsql security definer set search_path='''' as $guard$%s$guard$',f.proname,f.args,guarded_body);
   execute format('revoke all on function public.%I(%s) from public,anon,authenticated',f.proname,f.args);
  end if;
 end loop;
end $$;
revoke create on schema public from public,anon,authenticated;
commit;
