-- Apply manually AFTER 202610160002. No remote execution, data/history deletion
-- or Auth session-table mutations. All changes below are one transaction.
begin;

-- One-time recovery of EXACTLY the snapshots made by 160002. CREATE OR REPLACE
-- retains the public OID/ACL; the saved definition restores defaults, language,
-- volatility, return type and original tenant/ownership checks. No future-RPC
-- trigger or broad authenticated-function rewrite is installed.
do $$ declare f record;definition text;target_name text;begin
 for f in select p.oid,p.proname,oidvectortypes(p.proargtypes) ids
  from pg_proc p where p.pronamespace='decpro_private'::regnamespace
  and starts_with(p.proname,'enabled_original_') loop
  target_name=substr(f.proname,length('enabled_original_')+1);
  if to_regprocedure(format('public.%I(%s)',target_name,f.ids)) is null then
   raise exception 'Missing recovery target: %',target_name;
  end if;
  definition=pg_get_functiondef(f.oid);
  execute replace(definition,'FUNCTION decpro_private.'||f.proname||'(', 'FUNCTION public.'||target_name||'(');
 end loop;
 -- These snapshots predate the additional, overly broad sensitive barrier.
 for f in select p.oid,p.proname from pg_proc p where p.pronamespace='decpro_private'::regnamespace
  and p.proname in ('sensitive_original_decpro_admin_companies','sensitive_original_decpro_admin_company_detail',
   'sensitive_original_decpro_admin_people','sensitive_original_decpro_admin_marketplace',
   'sensitive_original_decpro_admin_manual_registrations','sensitive_original_decpro_admin_trust_page',
   'sensitive_original_decpro_admin_organizations_page','sensitive_original_decpro_provider_owner_options') loop
  definition=pg_get_functiondef(f.oid);
  execute replace(definition,'FUNCTION decpro_private.'||f.proname||'(', 'FUNCTION public.'||substr(f.proname,length('sensitive_original_')+1)||'(');
 end loop;
end $$;

-- Only the feature-owned blanket policy is removed. Every tenant, ownership,
-- sensitive-record and other pre-existing policy remains in place.
do $$ declare t record;begin
 for t in select c.relname from pg_policy p join pg_class c on c.oid=p.polrelid
  where c.relnamespace='public'::regnamespace and p.polname='support_enabled_account' loop
  execute format('drop policy support_enabled_account on public.%I',t.relname);
 end loop;
end $$;

-- Explicit authorization-root allowlist. All business RPCs keep their original
-- bodies and call these same roots; a disabled account gets no membership.
create or replace function public.decpro_can_operate(p_organization_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select decpro_private.account_enabled()
 and not exists(select 1 from decpro_private.closed_accounts where kind='organization' and account_id=p_organization_id)
 and decpro_private.enabled_original_decpro_can_operate(p_organization_id);
$$;
create or replace function public.decpro_active_organizations() returns setof uuid
language sql stable security definer set search_path='' as $$
 select org from decpro_private.enabled_original_decpro_active_organizations() org
 where decpro_private.account_enabled() and not exists(
  select 1 from decpro_private.closed_accounts where kind='organization' and account_id=org);
$$;
create or replace function public.decpro_member_of(p_organization uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select decpro_private.account_enabled()
 and not exists(select 1 from decpro_private.closed_accounts where kind='organization' and account_id=p_organization)
 and decpro_private.enabled_original_decpro_member_of(p_organization);
$$;
create or replace function public.decpro_is_client() returns boolean
language sql stable security definer set search_path='' as $$
 select decpro_private.account_enabled() and decpro_private.enabled_original_decpro_is_client();
$$;
create or replace function public.decpro_manage_provider(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select decpro_private.account_enabled() and decpro_private.enabled_original_decpro_manage_provider(p_id);
$$;
create or replace function public.decpro_has_admin_challenge() returns boolean
language sql stable security definer set search_path='' as $$
 select decpro_private.account_enabled() and decpro_private.enabled_original_decpro_has_admin_challenge();
$$;

-- Explicit direct-identity RPC allowlist (these do not all pass through a tenant
-- root). Signatures/defaults/volatility/ACL remain those of the saved function.
do $$ declare f record;calls text;body text;begin
 for f in select p.proname,p.pronargs,p.provolatile,pg_get_function_arguments(p.oid) args,
  pg_get_function_result(p.oid) result,p.prorettype
  from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in (
   'decpro_registration_access','decpro_initialize_workspace_provider','decpro_privacy_export','decpro_notification_preferences',
   'decpro_notifications_page','decpro_message_inbox_state','decpro_set_message_sound',
   'decpro_save_notification_preferences','decpro_save_identity','decpro_register_client_account',
   'decpro_take_assist_turn','decpro_take_operation_attempt','decpro_update_settings',
   'create_organization','select_subscription_plan') loop
  select coalesce(string_agg('$'||i,',' order by i),'') into calls from generate_series(1,f.pronargs) i;
  body=case when f.prorettype='void'::regtype then format('perform decpro_private.%I(%s);return;','enabled_original_'||f.proname,calls)
   else format('return decpro_private.%I(%s);','enabled_original_'||f.proname,calls) end;
  execute format('create or replace function public.%I(%s) returns %s language plpgsql %s security definer set search_path='''' as $guard$ begin if not decpro_private.account_enabled() then raise exception ''Account permanently disabled'' using errcode=''42501'';end if;%s end $guard$',
   f.proname,f.args,f.result,case f.provolatile when 's' then 'stable' when 'i' then 'immutable' else 'volatile' end,body);
 end loop;
end $$;

-- Preserve the existing write quota and its existing statement triggers. This
-- blocks writes through SECURITY DEFINER and direct REST without rewriting each
-- business RPC. Anonymous public RSVP/maintenance retain their original guards.
create or replace function public.decpro_limit_write() returns trigger
language plpgsql security definer set search_path='' as $$ declare accepted boolean;begin
 if auth.uid() is null then return null;end if;
 if not decpro_private.account_enabled() then raise exception 'Account permanently disabled' using errcode='42501';end if;
 insert into decpro_private.write_attempts as a values(auth.uid(),1,statement_timestamp())
 on conflict(user_id) do update set
 attempts=case when a.window_started_at<=statement_timestamp()-interval '10 minutes' then 1 else a.attempts+1 end,
 window_started_at=case when a.window_started_at<=statement_timestamp()-interval '10 minutes' then statement_timestamp() else a.window_started_at end
 where a.attempts<300 or a.window_started_at<=statement_timestamp()-interval '10 minutes' returning true into accepted;
 if not coalesce(accepted,false) then raise exception 'Write limit reached' using errcode='54000';end if;
 return null;
end $$;

-- Only tables with direct auth.uid() read policies need an additional boundary.
-- Tenant tables already depend on active_organizations/can_operate/member_of;
-- messages/contracts depend on client/provider membership. Public catalogs stay
-- public, and no permissive ownership policy is replaced.
do $$ declare t text;begin
 foreach t in array array['profiles','organization_members','decpro_accounts','client_profiles',
  'platform_admins','notification_preferences','notification_receipts','privacy_requests',
  'provider_review_reports','provider_reviews'] loop
  execute format('create policy support_identity_enabled on public.%I as restrictive for all to authenticated using(public.decpro_account_access()) with check(public.decpro_account_access())',t);
 end loop;
end $$;

-- Publication is independent of the VIEWER's JWT, while tombstoned owners and
-- workspaces are never public. Do not call the 160002 global-wrapper snapshot.
create or replace function public.decpro_visible_provider(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select decpro_private.enabled_original_decpro_visible_provider(p_id) and not exists(
  select 1 from public.provider_profiles p join decpro_private.closed_accounts x
  on (x.kind='organization' and x.account_id=p.organization_id) or (x.kind='user' and p.organization_id is null and x.account_id=p.owner_user_id)
  where p.id=p_id);
$$;

-- Normal admin pages need ONLY the original base challenge. Their JSON keeps
-- documents masked and private office addresses out of ordinary list/detail DTOs.
create function decpro_private.normal_admin_json(p_value jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$ declare result jsonb;begin
 if jsonb_typeof(p_value)='object' then
  select jsonb_object_agg(key,case when key in ('document','document_number','cpf','cnpj') then to_jsonb(decpro_private.mask_document(value#>>'{}'))
   when key='office_address' then 'null'::jsonb else decpro_private.normal_admin_json(value) end) into result from jsonb_each(p_value);
  return coalesce(result,'{}');
 elsif jsonb_typeof(p_value)='array' then
  select jsonb_agg(decpro_private.normal_admin_json(value)) into result from jsonb_array_elements(p_value);return coalesce(result,'[]');
 end if;return p_value;
end $$;
-- Verification contains identity snapshots/private attachments, unlike ordinary
-- review moderation. Owners retain access to their own verification documents.
create or replace function public.decpro_verification_asset_access(p_path text,p_write boolean default false) returns boolean
language plpgsql stable security definer set search_path='' as $$ declare pid uuid;begin
 if auth.uid() is null or p_path is null or p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.optimized\.webp$' then return false;end if;
 begin pid=split_part(p_path,'/',1)::uuid;exception when invalid_text_representation then return false;end;
 return public.decpro_manage_provider(pid) or (not p_write and public.decpro_has_sensitive_challenge());
end $$;
create or replace function public.decpro_admin_review_verification(p_request uuid,p_status text,p_profile boolean,p_document boolean,p_note text) returns void
language plpgsql security definer set search_path='' as $$ begin
 perform decpro_private.assert_sensitive();
 perform decpro_private.enabled_original_decpro_admin_review_verification(p_request,p_status,p_profile,p_document,p_note);
end $$;
do $$ declare f record;calls text;begin
 for f in select p.proname,p.pronargs,p.provolatile,pg_get_function_arguments(p.oid) args
  from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in (
   'decpro_admin_companies','decpro_admin_company_detail','decpro_admin_people','decpro_admin_marketplace',
   'decpro_admin_manual_registrations','decpro_admin_organizations_page') loop
  select coalesce(string_agg('$'||i,',' order by i),'') into calls from generate_series(1,f.pronargs) i;
  execute format('create or replace function public.%I(%s) returns jsonb language plpgsql %s security definer set search_path='''' as $normal$ begin return decpro_private.normal_admin_json(decpro_private.%I(%s));end $normal$',
   f.proname,f.args,case f.provolatile when 's' then 'stable' else 'volatile' end,'sensitive_original_'||f.proname,calls);
 end loop;
end $$;
-- Owner options is ADMIN-ONLY (Auth name/e-mail search in the admin editor).
-- Its exact original base-admin guard was restored above. Provider partner
-- options remains a separate ownership-guarded RPC and needs no admin challenge.
create or replace function public.decpro_admin_trust_page(p_kind text default 'verification',p_page integer default 1,p_status text default 'pending') returns jsonb
language plpgsql stable security definer set search_path='' as $$ begin
 perform public.decpro_assert_platform_admin();
 if p_kind='verification' then perform decpro_private.assert_sensitive();end if;
 return decpro_private.sensitive_original_decpro_admin_trust_page(p_kind,p_page,p_status);
end $$;
-- Moderation audit excludes identity snapshots, documents and private notes.
create function public.decpro_admin_moderation_audit(p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 perform public.decpro_assert_platform_admin();
 select coalesce(jsonb_agg(x order by created_at desc,id),'[]') into result from(
  select id,action,actor_id,created_at from public.provider_trust_audit
  where action like 'review_%' or action like '%moderation%'
  order by created_at desc,id limit 24 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*24) x;
 return result;
end $$;

-- Storage: active users still face EVERY existing ownership/bucket restriction.
-- Closed JWTs may read only truly public assets, never private drafts/documents.
create function public.decpro_support_public_asset(p_bucket text,p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from storage.buckets where id=p_bucket and public)
 or (p_bucket='decpro-providers' and public.decpro_public_provider_asset(p_path))
 or (p_bucket='decpro-event-sites' and exists(
  select 1 from public.event_sites s where s.privacy='public' and public.decpro_site_access(s.slug,null)
  and (s.cover_path=p_path or p_path=any(s.gallery_paths)
   or replace(s.cover_path,'.optimized.webp','.thumb.webp')=p_path
   or replace(p_path,'.thumb.webp','.optimized.webp')=any(s.gallery_paths))));
$$;
create policy support_storage_read on storage.objects as restrictive for select to authenticated
 using(public.decpro_account_access() or public.decpro_support_public_asset(bucket_id,name));
create policy support_storage_insert on storage.objects as restrictive for insert to authenticated
 with check(public.decpro_account_access());
create policy support_storage_update on storage.objects as restrictive for update to authenticated
 using(public.decpro_account_access()) with check(public.decpro_account_access());
create policy support_storage_delete on storage.objects as restrictive for delete to authenticated
 using(public.decpro_account_access());
-- Same bounded public subset already readable anonymously; authenticated JWTs
-- do not lose public landing images. All restrictive bucket boundaries remain.
create policy support_storage_public_read on storage.objects for select to authenticated
 using(public.decpro_support_public_asset(bucket_id,name));

-- CPF is ONLY a valid, unambiguous document on clients explicitly linked to the
-- Auth UUID. Never infer identity from e-mail or use an organization's CNPJ.
create function decpro_private.valid_cpf(p_document text) returns text
language plpgsql immutable set search_path='' as $$ declare d text=regexp_replace(coalesce(p_document,''),'\D','','g');s integer;i integer;digit integer;begin
 if length(d)<>11 or d=repeat(left(d,1),11) then return null;end if;
 s=0;for i in 1..9 loop s=s+substr(d,i,1)::integer*(11-i);end loop;
 digit=(s*10)%11;if digit=10 then digit=0;end if;
 if digit<>substr(d,10,1)::integer then return null;end if;
 s=0;for i in 1..10 loop s=s+substr(d,i,1)::integer*(12-i);end loop;
 digit=(s*10)%11;if digit=10 then digit=0;end if;
 if digit<>substr(d,11,1)::integer then return null;end if;return d;
end $$;
create function decpro_private.user_cpf(p_user uuid) returns text
language sql stable security definer set search_path='' as $$
 select case when count(distinct cpf)=1 then min(cpf) end from(
  select decpro_private.valid_cpf(document_number) cpf from public.clients where linked_user_id=p_user) linked;
$$;
-- Preserve the existing support DTO/guards/audit; add only a masked user CPF.
do $$ declare definition text;begin
 definition=pg_get_functiondef('public.decpro_admin_sensitive_records(text,text,integer)'::regprocedure);
 execute replace(definition,'FUNCTION public.decpro_admin_sensitive_records(', 'FUNCTION decpro_private.support_records_without_cpf(');
end $$;
create or replace function public.decpro_admin_sensitive_records(p_kind text default 'collaborators',p_search text default '',p_page integer default 1) returns jsonb
language plpgsql security definer set search_path='' as $$ declare result jsonb;begin
 perform decpro_private.assert_sensitive();
 result=decpro_private.support_records_without_cpf(p_kind,p_search,p_page);
 if p_kind='users' then
  result=jsonb_set(result,'{rows}',coalesce((select jsonb_agg(r||jsonb_build_object('document',decpro_private.mask_document(decpro_private.user_cpf((r->>'id')::uuid))) order by n)
   from jsonb_array_elements(result->'rows') with ordinality rows(r,n)),'[]'));
 end if;return result;
end $$;
create function public.decpro_admin_reveal_user_document(p_user uuid) returns text
language plpgsql security definer set search_path='' as $$ declare document text;begin
 perform decpro_private.assert_sensitive();
 document=decpro_private.user_cpf(p_user);
 insert into public.decpro_admin_activity(actor_id,action,details)
 values(auth.uid(),'sensitive_user_document_revealed',jsonb_build_object('user_id',p_user,'found',document is not null));
 return document;
end $$;

-- Lock workspaces in a stable order while deciding whether another ENABLED
-- member exists. Closing one member never blocks a shared valid workspace.
create or replace function public.decpro_admin_close_account(p_kind text,p_id uuid,p_confirmation text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$ declare oid uuid;begin
 perform decpro_private.assert_sensitive();
 if p_confirmation is distinct from 'EXCLUIR' or p_kind is null or p_kind not in ('user','organization') or nullif(trim(p_reason),'') is null or length(p_reason)>1000 then raise exception 'Explicit account closure confirmation required' using errcode='23514';end if;
 if p_kind='user' then
  if p_id=auth.uid() or exists(select 1 from public.platform_admins where user_id=p_id and is_admin) or not exists(select 1 from auth.users where id=p_id) then raise exception 'Account closure denied' using errcode='42501';end if;
  perform 1 from public.organizations o where exists(select 1 from public.organization_members m where m.organization_id=o.id and m.user_id=p_id) order by o.id for update;
 else
  if not exists(select 1 from public.organizations where id=p_id) or exists(select 1 from public.organization_members m join public.platform_admins a on a.user_id=m.user_id and a.is_admin where m.organization_id=p_id) then raise exception 'Administrative workspace cannot be closed' using errcode='42501';end if;
  perform 1 from public.organizations where id=p_id for update;
 end if;
 insert into decpro_private.closed_accounts values(p_kind,p_id,auth.uid(),now(),trim(p_reason)) on conflict do nothing;
 if not found then return;end if;
 if p_kind='organization' then
  update public.organizations set status='blocked' where id=p_id;
  update public.provider_profiles set active=false,public_discovery=false where organization_id=p_id;
 else
  update public.provider_profiles set active=false,public_discovery=false where owner_user_id=p_id and organization_id is null;
  for oid in select distinct m.organization_id from public.organization_members m where m.user_id=p_id
   and not exists(select 1 from public.organization_members other join auth.users u on u.id=other.user_id
    where other.organization_id=m.organization_id and other.user_id<>p_id
    and coalesce((to_jsonb(u)->>'banned_until')::timestamptz,'-infinity'::timestamptz)<=statement_timestamp()
    and not exists(select 1 from decpro_private.closed_accounts where kind='user' and account_id=other.user_id)) order by m.organization_id loop
   insert into decpro_private.closed_accounts values('organization',oid,auth.uid(),now(),trim(p_reason)) on conflict do nothing;
   update public.organizations set status='blocked' where id=oid;
   update public.provider_profiles set active=false,public_discovery=false where organization_id=oid;
  end loop;
 end if;
 insert into public.decpro_admin_activity(organization_id,actor_id,action,details)
 values(case when p_kind='organization' then p_id end,auth.uid(),'account_permanently_closed',jsonb_build_object('kind',p_kind,'account_id',p_id,'reason',trim(p_reason)));
end $$;

revoke all on all functions in schema decpro_private from public,anon,authenticated,service_role;
revoke all on function public.decpro_support_public_asset(text,text),public.decpro_admin_moderation_audit(integer),public.decpro_admin_reveal_user_document(uuid) from public,anon,authenticated,service_role;
grant execute on function public.decpro_support_public_asset(text,text),public.decpro_admin_moderation_audit(integer),public.decpro_admin_reveal_user_document(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
