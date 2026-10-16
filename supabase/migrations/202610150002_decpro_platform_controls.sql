-- Apply manually after 202610150001. No Auth/demo provider rows or payments.
begin;
create table if not exists public.platform_settings (
 id boolean primary key default true check(id),
 show_demo_profiles boolean not null default false,
 manual_access_mode boolean not null default false,
 updated_at timestamptz not null default now(),updated_by uuid references auth.users(id)
);
insert into public.platform_settings(id) values(true) on conflict(id) do nothing;
alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from public,anon,authenticated,service_role;

create or replace function public.decpro_admin_platform_settings() returns jsonb
language plpgsql stable security definer set search_path='' as $$ begin
 perform public.decpro_assert_platform_admin();
 return (select to_jsonb(s)-'id' from public.platform_settings s where id);
end $$;
create or replace function public.decpro_admin_set_platform_setting(p_key text,p_enabled boolean) returns void
language plpgsql security definer set search_path='' as $$ declare previous boolean;begin
 perform public.decpro_assert_platform_admin();
 if p_key is null or p_key not in ('show_demo_profiles','manual_access_mode') or p_enabled is null then raise exception 'Invalid platform setting' using errcode='23514';end if;
 select case p_key when 'show_demo_profiles' then show_demo_profiles else manual_access_mode end into previous from public.platform_settings where id for update;
 if previous is not distinct from p_enabled then return;end if;
 update public.platform_settings set show_demo_profiles=case when p_key='show_demo_profiles' then p_enabled else show_demo_profiles end,
 manual_access_mode=case when p_key='manual_access_mode' then p_enabled else manual_access_mode end,updated_at=now(),updated_by=auth.uid() where id;
 insert into public.decpro_admin_activity(actor_id,action,details) values(auth.uid(),'platform_setting_changed',jsonb_build_object('key',p_key,'old',previous,'new',p_enabled));
end $$;

-- Only NEW organizations capture the mode; absence means the legacy SaaS flow.
create table if not exists public.organization_access (
 organization_id uuid primary key references public.organizations(id),
 registration_mode text not null check(registration_mode in ('saas','manual')),
 created_at timestamptz not null default now(),granted_at timestamptz,granted_by uuid references auth.users(id),
 check((granted_at is null)=(granted_by is null)),check(registration_mode='manual' or granted_at is null)
);
alter table public.organization_access enable row level security;
revoke all on public.organization_access from public,anon,authenticated,service_role;
create or replace function public.decpro_capture_registration_mode() returns trigger language plpgsql security definer set search_path='' as $$ declare manual boolean;begin
 -- SHARE serializes the snapshot with an administrator changing the setting.
 select manual_access_mode into manual from public.platform_settings where id for share;
 insert into public.organization_access(organization_id,registration_mode) values(new.id,case when manual then 'manual' else 'saas' end);
 return new;
end $$;
drop trigger if exists platform_registration_mode on public.organizations;
create trigger platform_registration_mode after insert on public.organizations for each row execute function public.decpro_capture_registration_mode();
create or replace function public.decpro_registration_access() returns text language plpgsql stable security definer set search_path='' as $$ begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;
 return coalesce((select a.registration_mode from public.organization_access a join public.organization_members m on m.organization_id=a.organization_id where m.user_id=auth.uid() order by a.organization_id limit 1),'saas');
end $$;
-- Keep the established access RPC/guard. A status transition records an explicit
-- manual grant; subscription/payment rows are NEVER modified to grant access.
create or replace function public.decpro_record_manual_access() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if new.status='active' and old.status is distinct from new.status and auth.uid() is not null then
  perform public.decpro_assert_platform_admin();
  update public.organization_access set granted_at=now(),granted_by=auth.uid() where organization_id=new.id and registration_mode='manual';
  if found then insert into public.decpro_admin_activity(organization_id,actor_id,action,details) values(new.id,auth.uid(),'manual_access_granted',jsonb_build_object('source','manual'));end if;
 end if;return new;
end $$;
drop trigger if exists platform_manual_grant on public.organizations;
create trigger platform_manual_grant after update of status on public.organizations for each row execute function public.decpro_record_manual_access();
create or replace function public.decpro_admin_set_workspace_access(p_organization_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$ begin
 perform public.decpro_assert_platform_admin();
 if p_status is null or p_status not in ('active','blocked') then raise exception 'Invalid access status' using errcode='23514';end if;
 perform 1 from public.organizations where id=p_organization_id for update;
 if not found then raise exception 'Organization required' using errcode='23514';end if;
 if exists(select 1 from public.organization_access where organization_id=p_organization_id and registration_mode='manual') then
  update public.organizations set status=p_status where id=p_organization_id;
 else perform public.admin_set_organization_status(p_organization_id,p_status);end if;
end $$;
create or replace function public.decpro_guard_manual_subscription() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if auth.uid() is not null and not public.decpro_has_admin_challenge() and exists(select 1 from public.organization_access where organization_id=new.organization_id and registration_mode='manual')
 and (new.plan is not null or new.payment_status::text<>'awaiting_plan') then raise exception 'Manual registration does not require a subscription' using errcode='42501';end if;
 return new;
end $$;
drop trigger if exists platform_manual_subscription on public.subscriptions;
create trigger platform_manual_subscription before insert or update on public.subscriptions for each row execute function public.decpro_guard_manual_subscription();
create or replace function public.decpro_admin_manual_registrations(p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 perform public.decpro_assert_platform_admin();
 with filtered as(select c.*,a.registration_mode,a.granted_at,p.professional_name,coalesce(cat.display_name,cat.name) as category_name
 from public.organization_access a join public.decpro_admin_companies_source c on c.organization_id=a.organization_id
 left join public.provider_profiles p on p.organization_id=a.organization_id left join public.provider_categories cat on cat.id=p.category_id
 where a.registration_mode='manual' and c.organization_status='pending'),
 page as(select * from filtered order by organization_created_at,organization_id limit 25 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*25)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page order by organization_created_at,organization_id) from page),'[]')) into result;return result;
end $$;

-- Isolated, deterministic presentation data. Five per LIVE active category.
-- Non-UUID identifiers cannot be used as real provider foreign keys.
create or replace function public.decpro_demo_providers() returns setof jsonb language sql stable security definer set search_path='' as $$
 with demos as(select cat.*,n,coalesce(cat.display_name,cat.name) as label,
 (array['Aurora','Horizonte','Essenza','Encanto','Memória'])[n] as brand,
 (array['Assis','Cândido Mota','Palmital','Marília','São Paulo'])[n] as base_city,
 case when public.decpro_catalog_search(cat.name||' '||cat.icon) ~ '(foto|film|video|camera)' then 'photography'
 when public.decpro_catalog_search(cat.name) ~ '(buffet|gastronomia)' then 'buffet'
 when public.decpro_catalog_search(cat.name) ~ '(bolo|doce)' then 'cake'
 when public.decpro_catalog_search(cat.name) ~ '(flor)' then 'flowers'
 when public.decpro_catalog_search(cat.name) ~ '(music|dj)' then 'music'
 when public.decpro_catalog_search(cat.name) ~ '(luz|ilumina)' then 'lighting'
 when public.decpro_catalog_search(cat.name) ~ '(espaco|cerimoni|salao|chacara)' then 'ceremony' else 'decoration' end as asset
 from public.provider_categories cat cross join generate_series(1,5) n where cat.active and (select show_demo_profiles from public.platform_settings where id))
 select jsonb_build_object('is_demo',true,'published',true,'id','demo-'||id||'-'||n,'slug','demo-'||slug||'-'||n,'public_slug','demo-'||slug||'-'||n,
 'name',brand||' · '||label,'professional_name',brand||' · '||label,'company',brand||' '||label,'company_name',brand||' '||label,
 'category_id',id,'category',label,'category_name',label,'category_slug',slug,'city',base_city,'state','SP','region_slug',public.decpro_region_slug(base_city,'SP'),
 'description','Apresentação demonstrativa de '||label||' para eventos. Conheça como serviços, apresentação e portfólio são exibidos no DecPro.',
 'presentation',jsonb_build_object('team_about','Este é um perfil demonstrativo criado para apresentar os recursos do DecPro. Não representa uma empresa contratável.'),
 'services',jsonb_build_array(label||' para eventos','Planejamento do serviço','Apresentação do portfólio'),
 'areas',jsonb_build_array(jsonb_build_object('city','Assis','state','SP'),jsonb_build_object('city','Cândido Mota','state','SP'),jsonb_build_object('city','Palmital','state','SP')),
 'avatar','/images/landing/'||asset||'.webp','cover','/images/landing/'||asset||'.webp',
 'avatar_path',null,'cover_path',null,'demo_image','/images/landing/'||asset||'.webp',
 'portfolio',jsonb_build_array(jsonb_build_object('image','/images/landing/'||asset||'.webp','caption','Imagem ilustrativa · '||label)),
 'portfolio_total',1,'starting_price',null,'experience_years',null,'date_availability','unknown',
 'trust',jsonb_build_object('rating',null,'review_count',0,'verified',false,'response_hours',null,'response_rate',null,'completed_events',0),'reviews','[]'::jsonb)
 from demos order by sort_order,id,n;
$$;

-- Preserve the real ranking exactly in an owner-only helper, then fill the
-- remaining page AFTER all compatible real providers. Counts/pagination agree.
do $$ declare definition text;begin
 select pg_get_functiondef('public.decpro_rank_catalog_providers(text,text,text,text,date,numeric,boolean,uuid,numeric,numeric,text,text,integer,boolean,numeric,boolean)'::regprocedure) into definition;
 if to_regprocedure('public.decpro_rank_real_catalog_providers(text,text,text,text,date,numeric,boolean,uuid,numeric,numeric,text,text,integer,boolean,numeric,boolean)') is null then execute replace(definition,'FUNCTION public.decpro_rank_catalog_providers(','FUNCTION public.decpro_rank_real_catalog_providers(');end if;
 select pg_get_functiondef('public.decpro_public_local_page(text,text,integer)'::regprocedure) into definition;
 if to_regprocedure('public.decpro_real_public_local_page(text,text,integer)') is null then execute replace(definition,'FUNCTION public.decpro_public_local_page(','FUNCTION public.decpro_real_public_local_page(');end if;
 select pg_get_functiondef('public.decpro_public_profile(text,integer)'::regprocedure) into definition;
 if to_regprocedure('public.decpro_real_public_profile(text,integer)') is null then execute replace(definition,'FUNCTION public.decpro_public_profile(','FUNCTION public.decpro_real_public_profile(');end if;
end $$;
create or replace function public.decpro_rank_catalog_providers(p_category text,p_city text,p_state text,p_search text,p_date date,p_budget numeric,p_only_available boolean,p_organization uuid,p_min numeric,p_max numeric,p_type text,p_sort text,p_page integer,p_favorites boolean,p_rating numeric,p_verified boolean) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare real_result jsonb;demo_rows jsonb;demo_total integer;real_total integer;page_size integer=case when current_setting('decpro.catalog_preview',true)='two' then 2 else 12 end;skip integer=(greatest(1,least(coalesce(p_page,1),100000))-1)*12;begin
 real_result=public.decpro_rank_real_catalog_providers(p_category,p_city,p_state,p_search,p_date,p_budget,p_only_available,p_organization,p_min,p_max,p_type,p_sort,p_page,p_favorites,p_rating,p_verified);
 real_total=(real_result->>'total')::integer;
 with filtered as(select d as item from public.decpro_demo_providers() d
 where (coalesce(p_category,'')='' or d->>'category_id'=p_category)
 and (coalesce(p_search,'')='' or exists(select 1 from public.provider_categories cat where cat.id=d->>'category_id'
 and public.decpro_catalog_search(concat_ws(' ',d->>'company',cat.name,cat.display_name,cat.slug,cat.description,array_to_string(cat.aliases,' '))) like '%'||public.decpro_catalog_search(left(p_search,100))||'%'))
 and ((coalesce(p_city,'')='' and coalesce(p_state,'')='') or
 ((coalesce(p_city,'')='' or public.decpro_marketplace_city(d->>'city')=public.decpro_marketplace_city(p_city)) and (coalesce(p_state,'')='' or d->>'state'=upper(trim(p_state)))) or
 exists(select 1 from jsonb_array_elements(d->'areas') area where (coalesce(p_city,'')='' or public.decpro_marketplace_city(area->>'city')=public.decpro_marketplace_city(p_city)) and (coalesce(p_state,'')='' or area->>'state'=upper(trim(p_state)))))
 and not coalesce(p_favorites,false) and not coalesce(p_verified,false) and p_rating is null and p_min is null and p_max is null
 and (not coalesce(p_only_available,false) or p_date is null) and coalesce(p_type,'')=''),
 page as(select item||jsonb_build_object('search_date',p_date) as item from filtered order by item->>'company',item->>'id' limit greatest(0,page_size-jsonb_array_length(real_result->'rows')) offset greatest(0,skip-real_total))
 select (select count(*) from filtered),coalesce((select jsonb_agg(item order by item->>'company',item->>'id') from page),'[]') into demo_total,demo_rows;
 if demo_total=0 then return real_result;end if;
 return real_result||jsonb_build_object('real_total',real_total,'total',real_total+demo_total,'rows',(real_result->'rows')||demo_rows);
end $$;
create or replace function public.decpro_public_local_page(p_category text,p_region text,p_page integer default 1) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare result jsonb;demos jsonb;n integer;real_total integer;skip integer=(greatest(1,least(coalesce(p_page,1),100000))-1)*12;begin
 result=public.decpro_real_public_local_page(p_category,p_region,p_page);if result is null then return null;end if;
 real_total=(result->>'total')::integer;
 with filtered as(select d as item from public.decpro_demo_providers() d where d->>'category_slug'=result->>'category_slug' and
 (d->>'region_slug'=p_region or exists(select 1 from jsonb_array_elements(d->'areas') a where public.decpro_region_slug(a->>'city',a->>'state')=p_region))),
 page as(select item from filtered order by item->>'company',item->>'id' limit greatest(0,12-jsonb_array_length(result->'rows')) offset greatest(0,skip-real_total))
 select (select count(*) from filtered),coalesce((select jsonb_agg(item order by item->>'company',item->>'id') from page),'[]') into n,demos;
 if n=0 then return result;end if;
 -- Demo counts never make an empty/thin public page eligible for SEO indexing.
 return result||jsonb_build_object('real_total',real_total,'total',real_total+n,'rows',(result->'rows')||demos);
end $$;
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_real_public_profile(text,integer)'::regprocedure;
 body=replace(original,'if pid is null then return null;end if;','if pid is null then return (select d from public.decpro_demo_providers() d where d->>''slug''=p_slug limit 1);end if;');
 if body=original and position('decpro_demo_providers()' in body)=0 then raise exception 'Public demo profile extension mismatch';end if;
 execute format('create or replace function public.decpro_public_profile(p_slug text,p_page integer default 1) returns jsonb language plpgsql volatile security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
-- Search demand telemetry counts real matches only, never demonstration rows.
do $$ declare f record;definition text;begin
 for f in select oid from pg_proc where pronamespace='public'::regnamespace and proname in ('decpro_discover_catalog_providers','decpro_discover_trusted_providers') loop
 definition=pg_get_functiondef(f.oid);
 if position('real_total' in definition)=0 then
  if position('(result->>''total'')::integer' in definition)=0 then raise exception 'Discovery telemetry extension mismatch';end if;
  execute replace(definition,'(result->>''total'')::integer','coalesce((result->>''real_total'')::integer,(result->>''total'')::integer)');
 end if;
 end loop;
end $$;
do $$ declare f record;begin
 for f in select oid::regprocedure as signature,proname from pg_proc where pronamespace='public'::regnamespace and proname in (
 'decpro_admin_platform_settings','decpro_admin_set_platform_setting','decpro_capture_registration_mode','decpro_registration_access','decpro_record_manual_access','decpro_admin_set_workspace_access','decpro_guard_manual_subscription','decpro_admin_manual_registrations','decpro_demo_providers','decpro_rank_real_catalog_providers','decpro_real_public_local_page','decpro_real_public_profile') loop
 execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
 if f.proname in ('decpro_admin_platform_settings','decpro_admin_set_platform_setting','decpro_registration_access','decpro_admin_set_workspace_access','decpro_admin_manual_registrations') then execute format('grant execute on function %s to authenticated',f.signature);end if;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
