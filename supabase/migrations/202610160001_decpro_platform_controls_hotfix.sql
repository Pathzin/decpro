-- Manual hotfix AFTER 202610150002, including installations with the emergency
-- manual-access trigger fix. Preserve data, captured modes and both flag values.
begin;

create or replace function public.decpro_record_manual_access() returns trigger
language plpgsql security definer set search_path='' as $$ begin
 if new.status is distinct from 'active' or old.status is not distinct from new.status then return new;end if;
 -- SaaS/legacy activation belongs to its existing flow, including maintenance.
 if not exists(select 1 from public.organization_access where organization_id=new.id and registration_mode='manual') then return new;end if;
 perform public.decpro_assert_platform_admin();
 update public.organization_access set granted_at=now(),granted_by=auth.uid() where organization_id=new.id and registration_mode='manual';
 insert into public.decpro_admin_activity(organization_id,actor_id,action,details)
 values(new.id,auth.uid(),'manual_access_granted',jsonb_build_object('source','manual'));
 return new;
end $$;

create or replace function public.decpro_registration_access(p_organization_id uuid) returns text
language plpgsql stable security definer set search_path='' as $$ begin
 if auth.uid() is null or p_organization_id is null or not exists(
  select 1 from public.organization_members where user_id=auth.uid() and organization_id=p_organization_id
 ) then raise exception 'Workspace membership required' using errcode='42501';end if;
 return coalesce((select registration_mode from public.organization_access where organization_id=p_organization_id),'saas');
end $$;
-- Compatibility for older deployed callers: never choose among workspaces.
create or replace function public.decpro_registration_access() returns text
language plpgsql stable security definer set search_path='' as $$ declare org uuid;n integer;begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;
 select count(distinct organization_id),min(organization_id::text)::uuid into n,org from public.organization_members where user_id=auth.uid();
 if n<>1 then raise exception 'Explicit workspace required' using errcode='42501';end if;
 return public.decpro_registration_access(org);
end $$;

create or replace function public.decpro_guard_manual_subscription() returns trigger
language plpgsql security definer set search_path='' as $$ begin
 if tg_op='UPDATE' then
  if old.organization_id is distinct from new.organization_id and exists(select 1 from public.organization_access where organization_id in (old.organization_id,new.organization_id) and registration_mode='manual') then
   raise exception 'Manual subscription identity cannot change' using errcode='23514';
  end if;
 end if;
 if not exists(select 1 from public.organization_access where organization_id=new.organization_id and registration_mode='manual') then return new;end if;
 -- No role, JWT absence or administrative challenge bypasses this invariant.
 -- Historical paid rows are preserved, but their billing facts cannot be changed
 -- while the organization remains a manual registration.
 if tg_op='UPDATE' then
  if new.organization_id=old.organization_id and new.plan is not distinct from old.plan
   and new.payment_status is not distinct from old.payment_status
   and new.approved_at is not distinct from old.approved_at and new.approved_by is not distinct from old.approved_by
   and to_jsonb(new)->'whatsapp_started_at' is not distinct from to_jsonb(old)->'whatsapp_started_at' then return new;end if;
 end if;
 if new.plan is not null or new.payment_status::text not in ('awaiting_plan','cancelled') or new.payment_status is null
  or new.approved_at is not null or new.approved_by is not null or nullif(to_jsonb(new)->>'whatsapp_started_at','') is not null then
  raise exception 'Manual access cannot create paid subscription or billing' using errcode='23514';
 end if;
 return new;
end $$;

-- Explicit implementation: a valid empty real result is still a demonstration
-- page. Invalid input and rate-limit failures remain NULL, never a demo bypass.
create or replace function public.decpro_public_local_page(p_category text,p_region text,p_page integer default 1) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare cat public.provider_categories;result jsonb;skip integer=(greatest(1,least(coalesce(p_page,1),100000))-1)*12;begin
 if p_category is null or length(p_category)>100 or p_region is null or length(p_region)>110
  or p_region!~'^[a-z0-9]+(-[a-z0-9]+)*-[a-z]{2}$'
  or not public.decpro_public_attempt('read_region',p_category||p_region) then return null;end if;
 select * into cat from public.provider_categories where active and (slug=p_category or seo_slug=p_category or p_category=any(aliases))
 order by (slug=p_category) desc,(seo_slug=p_category) desc,id limit 1;
 if cat.id is null then return null;end if;
 with real_rows as materialized(
  select p.id,p.professional_name,p.city,p.state from public.provider_profiles p
  where p.public_discovery and public.decpro_visible_provider(p.id) and p.category_id=cat.id
  and (public.decpro_region_slug(p.city,p.state)=p_region or exists(select 1 from public.provider_service_areas a where a.provider_id=p.id and public.decpro_region_slug(a.city,a.state)=p_region))
 ),demo_rows as materialized(
  select d as item from public.decpro_demo_providers() d where d->>'category_id'=cat.id
  and (d->>'region_slug'=p_region or exists(select 1 from jsonb_array_elements(d->'areas') a where public.decpro_region_slug(a->>'city',a->>'state')=p_region))
 ),candidates as(
  select 0 as kind,professional_name as label,id::text as key,null::jsonb as item from real_rows
  union all select 1,item->>'company',item->>'id',item from demo_rows
 ),page as(select * from candidates order by kind,label,key limit 12 offset skip),region as(
  select city,state from real_rows where public.decpro_region_slug(city,state)=p_region
  union all select a.city,a.state from public.provider_service_areas a join real_rows r on r.id=a.provider_id where public.decpro_region_slug(a.city,a.state)=p_region
  union all select item->>'city',item->>'state' from demo_rows where item->>'region_slug'=p_region
  union all select a->>'city',a->>'state' from demo_rows cross join lateral jsonb_array_elements(item->'areas') a where public.decpro_region_slug(a->>'city',a->>'state')=p_region
 )
 select jsonb_build_object('category',coalesce(cat.display_name,cat.name),'category_slug',cat.slug,'region_slug',p_region,
  'city',coalesce((select city from region limit 1),replace(left(p_region,length(p_region)-3),'-',' ')),'state',upper(right(p_region,2)),
  'real_total',(select count(*) from real_rows),'demo_total',(select count(*) from demo_rows),
  'total',(select count(*) from candidates),'indexable',(select count(*)>=3 from real_rows),
  'rows',coalesce((select jsonb_agg(case when kind=0 then public.decpro_public_provider_dto(key::uuid) else item end order by kind,label,key) from page),'[]')) into result;
 return result;
end $$;

-- Explicit public DTO composition. Exactly one public rate-limit check covers
-- both branches; no source-text replacement and no fallback after a denied read.
create or replace function public.decpro_public_profile(p_slug text,p_page integer default 1) returns jsonb
language plpgsql volatile security definer set search_path='' as $$ declare pid uuid;dto jsonb;begin
 if p_slug is null or length(p_slug)>100 or p_slug!~'^[a-z0-9]+(-[a-z0-9]+)*$'
  or not public.decpro_public_attempt('read_profile',left(p_slug,100)) then return null;end if;
 select id into pid from public.provider_profiles where public_slug=p_slug and public_discovery and public.decpro_visible_provider(id);
 if pid is null then return (select d from public.decpro_demo_providers() d where d->>'slug'=p_slug limit 1);end if;
 dto=public.decpro_public_provider_dto(pid);
 return dto||jsonb_build_object(
  'presentation',(select jsonb_build_object('team_about',p.team_about,'website',p.website,'commercial_email',case when p.public_email then p.commercial_email end,'public_address',case when p.address_visible then p.public_address end) from public.provider_profiles p where p.id=pid),
  'partners',coalesce((select jsonb_agg(x) from(select p.id,p.company_name,p.public_slug from public.provider_profiles p where p.public_discovery and public.decpro_visible_provider(p.id) and public.decpro_partners(pid,p.id) order by p.company_name,p.id limit 12) x),'[]'),
  'areas',coalesce((select jsonb_agg(x) from(select city,state from public.provider_service_areas where provider_id=pid order by city,state limit 100) x),'[]'),
  'portfolio_total',(select count(*) from public.provider_portfolio where provider_id=pid),
  'portfolio',coalesce((select jsonb_agg(x) from(select split_part(image_path,'/',2) as image,caption from public.provider_portfolio where provider_id=pid order by position,id limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12) x),'[]'),
  'reviews',coalesce((select jsonb_agg(x) from(select rating,comment,created_at,'Cliente DecPro'::text as author from public.provider_reviews where provider_id=pid and status='active' and public.decpro_review_valid(id) order by created_at desc,id limit 12) x),'[]'));
end $$;

alter table public.platform_settings enable row level security;
alter table public.organization_access enable row level security;
revoke all on public.platform_settings,public.organization_access from public,anon,authenticated,service_role;
do $$ declare c record;f record;begin
 -- A table REVOKE alone does not remove independently granted column rights.
 for c in select attrelid::regclass as relation,attname from pg_attribute where attrelid in ('public.platform_settings'::regclass,'public.organization_access'::regclass) and attnum>0 and not attisdropped loop
  execute format('revoke select(%I),insert(%I),update(%I),references(%I) on %s from public,anon,authenticated,service_role',c.attname,c.attname,c.attname,c.attname,c.relation);
 end loop;
 for f in select oid::regprocedure as signature,proname from pg_proc where pronamespace='public'::regnamespace and proname in (
  'decpro_admin_platform_settings','decpro_admin_set_platform_setting','decpro_capture_registration_mode','decpro_registration_access','decpro_record_manual_access','decpro_admin_set_workspace_access','decpro_guard_manual_subscription','decpro_admin_manual_registrations',
  'decpro_demo_providers','decpro_rank_real_catalog_providers','decpro_real_public_local_page','decpro_real_public_profile','decpro_rank_catalog_providers',
  'decpro_public_local_page','decpro_public_profile','decpro_public_index_page','decpro_discover_catalog_providers','decpro_discover_trusted_providers','decpro_discover_catalog_preview') loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
  if f.proname in ('decpro_public_local_page','decpro_public_profile','decpro_public_index_page') then
   execute format('grant execute on function %s to anon,authenticated',f.signature);
  elsif f.proname in ('decpro_admin_platform_settings','decpro_admin_set_platform_setting','decpro_registration_access','decpro_admin_set_workspace_access','decpro_admin_manual_registrations','decpro_discover_catalog_providers','decpro_discover_trusted_providers','decpro_discover_catalog_preview') then
   execute format('grant execute on function %s to authenticated',f.signature);
  end if;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
