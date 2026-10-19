-- Apply manually AFTER 202610160001. No remote execution. Transactional:
-- conflicting existing company names abort with IDs; no names/data are erased.
begin;

create function public.decpro_company_key(p_name text) returns text
language sql immutable set search_path='' as $$
 select public.decpro_marketplace_city(replace(normalize(coalesce(p_name,''),NFKC),chr(160),' '));
$$;
revoke all on function public.decpro_company_key(text) from public,anon,authenticated,service_role;
create table decpro_private.company_names (
 name_key text primary key, entity text not null
);
alter table decpro_private.company_names enable row level security;
revoke all on decpro_private.company_names from public,anon,authenticated,service_role;
-- An organization and its own provider represent the SAME business.
do $$ declare conflicts jsonb;begin
 with names as (
  select public.decpro_company_key(name) k,'organization:'||id as entity from public.organizations
  union select public.decpro_company_key(company_name),case when organization_id is null then 'provider:'||id else 'organization:'||organization_id end from public.provider_profiles
 ), duplicates as(select k,array_agg(distinct entity) as entities from names where k<>'' group by k having count(distinct entity)>1)
 select jsonb_agg(duplicates) into conflicts from duplicates;
 if conflicts is not null then raise exception 'Existing company names conflict; resolve explicitly before applying' using errcode='23505',detail=conflicts::text;end if;
 insert into decpro_private.company_names
 select public.decpro_company_key(name),'organization:'||id from public.organizations
 union select public.decpro_company_key(company_name),case when organization_id is null then 'provider:'||id else 'organization:'||organization_id end from public.provider_profiles;
end $$;
create function public.decpro_company_name_guard() returns trigger
language plpgsql security definer set search_path='' as $$ declare entity_key text;normalized_name text;claimed text;begin
 if tg_table_name='organizations' then entity_key='organization:'||new.id;normalized_name=public.decpro_company_key(new.name);
 else entity_key=case when new.organization_id is null then 'provider:'||new.id else 'organization:'||new.organization_id end;normalized_name=public.decpro_company_key(new.company_name);end if;
 if tg_op='UPDATE' and tg_table_name='provider_profiles' then
  if new.organization_id is distinct from old.organization_id then raise exception 'Company identity cannot change' using errcode='23514';end if;
 end if;
 insert into decpro_private.company_names as n values(normalized_name,entity_key)
 on conflict(name_key) do update set entity=excluded.entity where n.entity=excluded.entity returning entity into claimed;
 if claimed is null then raise exception 'Já existe uma empresa cadastrada com esse nome. Escolha outro nome para continuar.' using errcode='23505',constraint='decpro_company_name_unique';end if;
 -- Release only names no longer used by either representation of this entity.
 delete from decpro_private.company_names n where n.entity=entity_key and n.name_key<>normalized_name
 and not exists(select 1 from public.organizations o where 'organization:'||o.id=entity_key and public.decpro_company_key(o.name)=n.name_key)
 and not exists(select 1 from public.provider_profiles p where (case when p.organization_id is null then 'provider:'||p.id else 'organization:'||p.organization_id end)=entity_key and public.decpro_company_key(p.company_name)=n.name_key);
 return new;
end $$;
create trigger support_company_name after insert or update of name on public.organizations for each row execute function public.decpro_company_name_guard();
create trigger support_provider_name after insert or update of company_name,organization_id on public.provider_profiles for each row execute function public.decpro_company_name_guard();
create function public.decpro_company_name_available(p_name text,p_organization uuid default null,p_provider uuid default null) returns boolean
language plpgsql volatile security definer set search_path='' as $$ declare entity_key text;begin
 if p_name is null or length(trim(p_name)) not between 2 and 150 or not public.decpro_public_attempt('read_region','company:'||left(public.decpro_company_key(p_name),150)) then return false;end if;
 if p_organization is not null and (exists(select 1 from public.organization_members where organization_id=p_organization and user_id=auth.uid()) or public.decpro_has_sensitive_challenge()) then entity_key='organization:'||p_organization;
 elsif p_provider is not null and (public.decpro_manage_provider(p_provider) or public.decpro_has_sensitive_challenge()) then select case when organization_id is null then 'provider:'||id else 'organization:'||organization_id end into entity_key from public.provider_profiles where id=p_provider;end if;
 return not exists(select 1 from decpro_private.company_names where name_key=public.decpro_company_key(p_name) and entity is distinct from entity_key);
end $$;

create table decpro_private.closed_accounts (
 kind text not null check(kind in ('user','organization')),account_id uuid not null,
 actor_id uuid not null references auth.users(id),closed_at timestamptz not null default now(),reason text not null check(length(reason) between 1 and 1000),primary key(kind,account_id)
);
alter table decpro_private.closed_accounts enable row level security;
revoke all on decpro_private.closed_accounts from public,anon,authenticated,service_role;
create function decpro_private.account_enabled() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is null or not exists(select 1 from decpro_private.closed_accounts where kind='user' and account_id=auth.uid());
$$;
create function public.decpro_account_access() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and decpro_private.account_enabled();
$$;

create table decpro_private.sensitive_challenges (
 session_id uuid primary key references auth.sessions(id) on delete cascade,user_id uuid not null references auth.users(id),
 expires_at timestamptz not null,credential_version text not null
);
alter table decpro_private.sensitive_challenges enable row level security;
revoke all on decpro_private.sensitive_challenges from public,anon,authenticated,service_role;
create function public.decpro_has_sensitive_challenge() returns boolean language sql stable security definer set search_path='' as $$
 select public.decpro_has_admin_challenge() and decpro_private.account_enabled() and exists(
 select 1 from decpro_private.sensitive_challenges g join decpro_private.admin_challenges base on base.session_id=g.session_id and base.user_id=g.user_id
 where g.session_id::text=auth.jwt()->>'session_id' and g.user_id=auth.uid() and g.expires_at>statement_timestamp() and g.credential_version=base.credential_version);
$$;
create function public.decpro_issue_sensitive_challenge(p_user_id uuid,p_session_id uuid) returns void
language plpgsql security definer set search_path='' as $$ declare version text;begin
 select g.credential_version into version from decpro_private.admin_challenges g join auth.sessions s on s.id=g.session_id and s.user_id=g.user_id
 join auth.users u on u.id=g.user_id join public.platform_admins a on a.user_id=u.id and a.is_admin
 where g.user_id=p_user_id and g.session_id=p_session_id and g.expires_at>statement_timestamp()
 and g.credential_version=md5(coalesce(u.encrypted_password,'')||coalesce(u.email,''))
 and not exists(select 1 from decpro_private.closed_accounts where kind='user' and account_id=p_user_id);
 if version is null then raise exception 'Administrative challenge required' using errcode='42501';end if;
 delete from decpro_private.sensitive_challenges where expires_at<=statement_timestamp();
 insert into decpro_private.sensitive_challenges values(p_session_id,p_user_id,statement_timestamp()+interval '5 minutes',version)
 on conflict(session_id) do update set user_id=excluded.user_id,expires_at=excluded.expires_at,credential_version=excluded.credential_version;
 insert into public.decpro_admin_activity(actor_id,action,details) values(p_user_id,'sensitive_access_granted',jsonb_build_object('expires_in_seconds',300));
end $$;
create function decpro_private.assert_sensitive() returns void language plpgsql stable security definer set search_path='' as $$ begin
 perform public.decpro_assert_platform_admin();
 if not public.decpro_has_sensitive_challenge() then raise exception 'Sensitive administrative challenge required' using errcode='42501';end if;
end $$;
create function decpro_private.mask_document(p_value text) returns text language sql immutable set search_path='' as $$
 select case when nullif(p_value,'') is null then null when length(regexp_replace(p_value,'\D','','g'))>11 then '**.***.***/****-' else '***.***.***-' end||right(regexp_replace(p_value,'\D','','g'),2);
$$;
-- No legacy administrative read bypasses the second barrier. Preserve signatures
-- and originals in the private schema; mask document fields in their JSON DTOs.
create function decpro_private.mask_admin_json(p_value jsonb) returns jsonb language plpgsql immutable set search_path='' as $$ declare result jsonb;begin
 if jsonb_typeof(p_value)='object' then
 select jsonb_object_agg(key,case when key in ('document_number','cpf','cnpj') then to_jsonb(decpro_private.mask_document(value#>>'{}')) else decpro_private.mask_admin_json(value) end) into result from jsonb_each(p_value);return coalesce(result,'{}');
 elsif jsonb_typeof(p_value)='array' then select jsonb_agg(decpro_private.mask_admin_json(value)) into result from jsonb_array_elements(p_value);return coalesce(result,'[]');end if;return p_value;
end $$;
do $$ declare f record;calls text;definition text;begin
 for f in select oid,proname,pronargs,pg_get_function_arguments(oid) args,pg_get_function_identity_arguments(oid) ids from pg_proc where pronamespace='public'::regnamespace
 and proname in ('decpro_admin_companies','decpro_admin_company_detail','decpro_admin_people','decpro_admin_marketplace','decpro_admin_manual_registrations','decpro_admin_privacy_requests','decpro_admin_trust_page','decpro_admin_organizations_page','decpro_provider_owner_options') loop
 definition=pg_get_functiondef(f.oid);
 definition=replace(definition,'FUNCTION public.'||f.proname||'(', 'FUNCTION decpro_private.sensitive_original_'||f.proname||'(');execute definition;
 select string_agg('$'||i,',' order by i) into calls from generate_series(1,f.pronargs) i;
 execute format('create or replace function public.%I(%s) returns jsonb language plpgsql security definer set search_path='''' as $guard$ begin perform decpro_private.assert_sensitive(); insert into public.decpro_admin_activity(actor_id,action,details) values(auth.uid(),''sensitive_records_read'',jsonb_build_object(''source'',%L)); return decpro_private.mask_admin_json(decpro_private.%I(%s));end $guard$',f.proname,f.args,f.proname,'sensitive_original_'||f.proname,coalesce(calls,''));
 end loop;
end $$;

-- A browser cannot bypass the protected admin DTO by reading private raw rows.
-- Ordinary owners/participants retain their existing access.
create policy support_privacy_sensitive on public.privacy_requests as restrictive for select to authenticated using(user_id=auth.uid() or public.decpro_has_sensitive_challenge());
create policy support_verification_sensitive on public.provider_verification_requests as restrictive for select to authenticated using(public.decpro_manage_provider(provider_id) or public.decpro_has_sensitive_challenge());
create policy support_reports_sensitive on public.provider_review_reports as restrictive for select to authenticated using(reporter_id=auth.uid() or public.decpro_has_sensitive_challenge());
create policy support_trust_audit_sensitive on public.provider_trust_audit as restrictive for select to authenticated using(public.decpro_manage_provider(provider_id) or public.decpro_has_sensitive_challenge());
create policy support_reviews_sensitive on public.provider_reviews as restrictive for select to authenticated using(client_id=auth.uid() or public.decpro_manage_provider(provider_id) or public.decpro_has_sensitive_challenge());

create function public.decpro_admin_sensitive_records(p_kind text default 'collaborators',p_search text default '',p_page integer default 1) returns jsonb
language plpgsql security definer set search_path='' as $$ declare result jsonb;begin
 perform decpro_private.assert_sensitive();
 if p_kind not in ('collaborators','users') or length(coalesce(p_search,''))>150 then raise exception 'Invalid support query' using errcode='23514';end if;
 insert into public.decpro_admin_activity(actor_id,action,details) values(auth.uid(),'sensitive_records_read',jsonb_build_object('kind',p_kind));
 if p_kind='collaborators' then
 with records as(
 select 'organization'::text as kind,o.id,p.id as provider_id,coalesce(p.company_name,o.name) as company,coalesce(p.professional_name,pr.full_name) as name,u.email,coalesce(p.phone,o.phone) as phone,p.city,p.state,cat.name as category,
 decpro_private.mask_document(o.document_number) as document,o.created_at,o.status,coalesce(a.registration_mode,'saas') as access_mode,p.active as published,s.plan::text as plan,
 exists(select 1 from decpro_private.closed_accounts where kind='organization' and account_id=o.id) as closed
 from public.organizations o left join public.provider_profiles p on p.organization_id=o.id left join public.provider_categories cat on cat.id=p.category_id
 left join lateral(select m.user_id from public.organization_members m where m.organization_id=o.id order by m.user_id limit 1) m on true
 left join auth.users u on u.id=m.user_id left join public.profiles pr on pr.id=u.id left join public.organization_access a on a.organization_id=o.id left join public.subscriptions s on s.organization_id=o.id
 union all select 'user',p.owner_user_id,p.id,p.company_name,p.professional_name,u.email,p.phone,p.city,p.state,cat.name,null,p.created_at,case when p.active then 'active' else 'pending' end,'independent',p.active,null,
 exists(select 1 from decpro_private.closed_accounts where kind='user' and account_id=p.owner_user_id)
 from public.provider_profiles p join auth.users u on u.id=p.owner_user_id left join public.provider_categories cat on cat.id=p.category_id where p.organization_id is null
 ),filtered as(select * from records where public.decpro_company_key(concat_ws(' ',company,name,email)) like '%'||public.decpro_company_key(coalesce(p_search,''))||'%'),page as(select * from filtered order by created_at desc,id limit 24 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*24)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]')) into result;
 else
 with filtered as(select 'user'::text as kind,u.id,coalesce(p.full_name,c.full_name) as name,u.email,c.phone,u.created_at,
 case when exists(select 1 from decpro_private.closed_accounts where kind='user' and account_id=u.id) then 'closed' else 'active' end as status,
 (select count(*) from public.organization_members where user_id=u.id) as workspaces,
 (select count(*) from public.clients cl join public.events e on e.client_id=cl.id where cl.linked_user_id=u.id) as events,
 (select count(*) from public.client_contracts where client_id=u.id) as contracts
 from auth.users u left join public.profiles p on p.id=u.id left join public.client_profiles c on c.user_id=u.id
 where public.decpro_company_key(concat_ws(' ',p.full_name,c.full_name,u.email)) like '%'||public.decpro_company_key(coalesce(p_search,''))||'%'),page as(select * from filtered order by created_at desc,id limit 24 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*24)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]')) into result;
 end if;return result;
end $$;
create function public.decpro_admin_reveal_document(p_organization uuid) returns text language plpgsql security definer set search_path='' as $$ declare document text;begin
 perform decpro_private.assert_sensitive();select document_number into document from public.organizations where id=p_organization;
 insert into public.decpro_admin_activity(organization_id,actor_id,action,details) values(p_organization,auth.uid(),'sensitive_document_revealed','{}');return document;
end $$;
create function public.decpro_admin_close_account(p_kind text,p_id uuid,p_confirmation text,p_reason text) returns void
language plpgsql security definer set search_path='' as $$ declare oid uuid;begin
 perform decpro_private.assert_sensitive();
 if p_confirmation is distinct from 'EXCLUIR' or p_kind not in ('user','organization') or nullif(trim(p_reason),'') is null or length(p_reason)>1000 then raise exception 'Explicit account closure confirmation required' using errcode='23514';end if;
 if p_kind='user' then
  if p_id=auth.uid() or exists(select 1 from public.platform_admins where user_id=p_id and is_admin) or not exists(select 1 from auth.users where id=p_id) then raise exception 'Account closure denied' using errcode='42501';end if;
 else
  if not exists(select 1 from public.organizations where id=p_id) or exists(select 1 from public.organization_members m join public.platform_admins a on a.user_id=m.user_id and a.is_admin where m.organization_id=p_id) then raise exception 'Administrative workspace cannot be closed' using errcode='42501';end if;
 end if;
 insert into decpro_private.closed_accounts values(p_kind,p_id,auth.uid(),now(),trim(p_reason)) on conflict do nothing;
 if not found then return;end if;
 if p_kind='organization' then
 update public.organizations set status='blocked' where id=p_id;update public.provider_profiles set active=false,public_discovery=false where organization_id=p_id;
 else
 update public.provider_profiles set active=false,public_discovery=false where owner_user_id=p_id;
 for oid in select organization_id from public.organization_members m where user_id=p_id and not exists(select 1 from public.organization_members other where other.organization_id=m.organization_id and other.user_id<>p_id) loop
 insert into decpro_private.closed_accounts values('organization',oid,auth.uid(),now(),trim(p_reason)) on conflict do nothing;
 update public.organizations set status='blocked' where id=oid;update public.provider_profiles set active=false,public_discovery=false where organization_id=oid;
 end loop;
 end if;
 insert into public.decpro_admin_activity(organization_id,actor_id,action,details) values(case when p_kind='organization' then p_id end,auth.uid(),'account_permanently_closed',jsonb_build_object('kind',p_kind,'account_id',p_id,'reason',trim(p_reason)));
end $$;

-- Public search reuses the canonical publication predicate and narrow public DTO.
create function public.decpro_location_attempt() returns boolean language sql volatile security definer set search_path='' as $$ select public.decpro_public_attempt('read_region','location-resolution'); $$;
revoke all on function public.decpro_location_attempt() from public,anon,authenticated,service_role;
grant execute on function public.decpro_location_attempt() to anon,authenticated;
create function public.decpro_public_search(p_search text default '',p_category text default '',p_city text default '',p_state text default '',p_page integer default 1) returns jsonb
language plpgsql volatile security definer set search_path='' as $$ declare result jsonb;begin
 if p_search is null or length(p_search)>150 or length(coalesce(p_category,''))>100 or length(coalesce(p_city,''))>100 or length(coalesce(p_state,''))>2 or not public.decpro_public_attempt('read_region',left('search:'||p_search||p_category||p_city||p_state,210)) then return null;end if;
 with filtered as materialized(select p.id,p.company_name,p.professional_name from public.provider_profiles p join public.provider_categories c on c.id=p.category_id
 where p.public_discovery and public.decpro_visible_provider(p.id)
 and (p_category='' or p.category_id=p_category or c.slug=p_category or c.seo_slug=p_category)
 and (p_search='' or position(public.decpro_company_key(p_search) in public.decpro_company_key(concat_ws(' ',p.company_name,p.professional_name)))>0)
 and ((p_city='' and p_state='') or ((p_city='' or public.decpro_marketplace_city(p.city)=public.decpro_marketplace_city(p_city)) and (p_state='' or p.state=upper(p_state)))
 or exists(select 1 from public.provider_service_areas a where a.provider_id=p.id and (p_city='' or public.decpro_marketplace_city(a.city)=public.decpro_marketplace_city(p_city)) and (p_state='' or a.state=upper(p_state))))),
 page as(select * from filtered order by company_name,professional_name,id limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(public.decpro_public_provider_dto(id) order by company_name,professional_name,id) from page),'[]')) into result;return result;
end $$;

-- Existing conversations, read receipts, notifications and participant guards.
alter table public.notification_preferences add column message_sound boolean not null default false;
create index support_notice_events on public.planning_reminders(recipient_user_id,created_at desc,id desc) where source_kind in ('message','proposal_received','proposal_accepted');
create function public.decpro_message_inbox_state() returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;
 with mine as materialized(select id,updated_at from public.conversations where public.decpro_conversation_member(id))
 select jsonb_build_object('unread',(select count(*) from mine c join public.messages m on m.conversation_id=c.id where m.sender_user_id<>auth.uid() and m.read_at is null),
 'sound',coalesce((select message_sound from public.notification_preferences where user_id=auth.uid()),false),
 'revision',(select max(updated_at) from mine),
 'latest',coalesce((select jsonb_agg(x order by created_at,id) from(select r.id,r.created_at from public.planning_reminders r where r.recipient_user_id=auth.uid() and r.source_kind in ('message','proposal_received','proposal_accepted') and public.decpro_notice_access(r.id) order by r.created_at desc,r.id desc limit 50) x),'[]')) into result;return result;
end $$;

-- Reuse the existing Realtime publication where installed. Polling remains a
-- fallback for installations without Realtime; no external service is configured.
do $$ declare t text;begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime' and not puballtables) then
  foreach t in array array['messages','conversations','planning_reminders'] loop
   if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then execute format('alter publication supabase_realtime add table public.%I',t);end if;
  end loop;
 end if;
end $$;
create function public.decpro_set_message_sound(p_enabled boolean) returns void language plpgsql security definer set search_path='' as $$ begin
 if auth.uid() is null or p_enabled is null then raise exception 'Identity required' using errcode='42501';end if;
 insert into public.notification_preferences(user_id,message_sound) values(auth.uid(),p_enabled) on conflict(user_id) do update set message_sound=excluded.message_sound,updated_at=now();
end $$;

-- Disable stale authenticated JWT access at every existing guarded REST RPC,
-- including future calls made with an already-open tab. Preserve function OIDs,
-- defaults, grants, volatility, set-return behavior and original tenant guards.
do $$ declare f record;definition text;calls text;body text;extra text;begin
 for f in select p.oid,p.proname,p.pronargs,p.proretset,p.prorettype,p.provolatile,pg_get_function_arguments(p.oid) args,pg_get_function_identity_arguments(p.oid) ids,pg_get_function_result(p.oid) result
 from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f' and p.prosecdef
 and ((has_function_privilege('authenticated',p.oid,'execute') and not has_function_privilege('anon',p.oid,'execute')) or p.proname in ('decpro_message_inbox_state','decpro_set_message_sound'))
 and p.proname<>'decpro_account_access' loop
 definition=pg_get_functiondef(f.oid);definition=replace(definition,'FUNCTION public.'||f.proname||'(', 'FUNCTION decpro_private.enabled_original_'||f.proname||'(');execute definition;
 select string_agg('$'||i,',' order by i) into calls from generate_series(1,f.pronargs) i;calls=coalesce(calls,'');
 if f.prorettype='void'::regtype then body=format('perform decpro_private.%I(%s);return;','enabled_original_'||f.proname,calls);
 elsif f.proretset then body=format('return query select * from decpro_private.%I(%s);','enabled_original_'||f.proname,calls);
 else body=format('return decpro_private.%I(%s);','enabled_original_'||f.proname,calls);end if;
 extra=case when f.proname='decpro_can_operate' then 'if exists(select 1 from decpro_private.closed_accounts where kind=''organization'' and account_id=$1) then return false;end if;'
 when f.proname in ('decpro_provider_contact','decpro_provider_presentation') then 'if public.decpro_has_admin_challenge() and not public.decpro_manage_provider($1) and not public.decpro_has_sensitive_challenge() then raise exception ''Sensitive administrative challenge required'' using errcode=''42501'';end if;' else '' end;
 execute format('create or replace function public.%I(%s) returns %s language plpgsql %s security definer set search_path='''' as $enabled$ begin if not decpro_private.account_enabled() then raise exception ''Account permanently disabled'' using errcode=''42501'';end if;%s %s end $enabled$',f.proname,f.args,f.result,case f.provolatile when 's' then 'stable' when 'i' then 'immutable' else 'volatile' end,extra,body);
 end loop;
 -- Guard direct RLS access, preserving every existing permissive/tenant policy.
 for f in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relrowsecurity loop
 execute format('create policy support_enabled_account on public.%I as restrictive for all to authenticated using(public.decpro_account_access()) with check(public.decpro_account_access())',f.relname);
 end loop;
end $$;
-- Tombstoned workspaces/owners cannot be republished through admin tools.
create function public.decpro_closed_workspace_guard() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if new.status<>'blocked' and exists(select 1 from decpro_private.closed_accounts where kind='organization' and account_id=new.id) then raise exception 'Permanently closed workspace cannot be reactivated' using errcode='23514';end if;return new;
end $$;
create trigger support_permanent_closure before update of status on public.organizations for each row execute function public.decpro_closed_workspace_guard();
revoke all on function public.decpro_closed_workspace_guard() from public,anon,authenticated,service_role;
do $$ declare definition text;begin
 definition=pg_get_functiondef('public.decpro_visible_provider(uuid)'::regprocedure);
 execute replace(definition,'FUNCTION public.decpro_visible_provider(', 'FUNCTION decpro_private.publication_original_visible_provider(');
end $$;
create or replace function public.decpro_visible_provider(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select decpro_private.publication_original_visible_provider(p_id) and not exists(
 select 1 from public.provider_profiles p join decpro_private.closed_accounts x
 on (x.kind='organization' and x.account_id=p.organization_id) or (x.kind='user' and x.account_id=p.owner_user_id) where p.id=p_id);
$$;

revoke all on all functions in schema decpro_private from public,anon,authenticated,service_role;
revoke all on function public.decpro_company_name_guard(),public.decpro_company_name_available(text,uuid,uuid),public.decpro_account_access(),public.decpro_has_sensitive_challenge(),public.decpro_issue_sensitive_challenge(uuid,uuid),public.decpro_admin_sensitive_records(text,text,integer),public.decpro_admin_reveal_document(uuid),public.decpro_admin_close_account(text,uuid,text,text),public.decpro_public_search(text,text,text,text,integer),public.decpro_message_inbox_state(),public.decpro_set_message_sound(boolean) from public,anon,authenticated,service_role;
grant execute on function public.decpro_issue_sensitive_challenge(uuid,uuid) to service_role;
grant execute on function public.decpro_company_name_available(text,uuid,uuid),public.decpro_public_search(text,text,text,text,integer) to anon,authenticated;
grant execute on function public.decpro_account_access(),public.decpro_has_sensitive_challenge(),public.decpro_admin_sensitive_records(text,text,integer),public.decpro_admin_reveal_document(uuid),public.decpro_admin_close_account(text,uuid,text,text),public.decpro_message_inbox_state(),public.decpro_set_message_sound(boolean) to authenticated;
notify pgrst,'reload schema';
commit;
