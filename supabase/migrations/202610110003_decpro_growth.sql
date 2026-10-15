-- 5A: opt-in public discovery, narrow anonymous DTOs and aggregate demand.
begin;
alter table public.provider_categories add column seo_slug text;
update public.provider_categories set seo_slug=case id when 'decorator' then 'decoradoras' when 'venue' then 'espacos' when 'photographer' then 'fotografos' when 'filmmaker' then 'filmmakers' when 'florist' then 'floriculturas' else replace(id,'_','-') end;
alter table public.provider_categories alter column seo_slug set not null;alter table public.provider_categories add constraint growth_category_slug check(seo_slug~'^[a-z0-9]+(-[a-z0-9]+)*$');create unique index growth_category_slug on public.provider_categories(seo_slug);
alter table public.provider_profiles add column public_discovery boolean not null default false,add column public_phone boolean not null default false,
 add column public_whatsapp boolean not null default false,add column public_slug text;
update public.provider_profiles set public_slug='profissional-'||substr(replace(id::text,'-',''),1,20);
alter table public.provider_profiles alter column public_slug set not null;
alter table public.provider_profiles add constraint growth_provider_slug check(public_slug~'^[a-z0-9]+(-[a-z0-9]+)*$' and length(public_slug) between 3 and 100);
create unique index growth_provider_slug on public.provider_profiles(public_slug);
create function public.decpro_growth_provider_guard() returns trigger language plpgsql set search_path='' as $$ begin
 if tg_table_name='provider_categories' then new.seo_slug=coalesce(new.seo_slug,replace(new.id,'_','-'));
 elsif tg_op='INSERT' then new.public_slug=coalesce(new.public_slug,'profissional-'||substr(replace(new.id::text,'-',''),1,20));end if;return new;
end $$;
create trigger growth_provider_slug before insert on public.provider_profiles for each row execute function public.decpro_growth_provider_guard();
create trigger growth_category_slug before insert on public.provider_categories for each row execute function public.decpro_growth_provider_guard();
create function public.decpro_region_slug(p_city text,p_state text) returns text language sql immutable set search_path='' as $$
 select trim(both '-' from regexp_replace(translate(lower(trim(p_city)),'áàãâäéèêëíìîïóòõôöúùûüç','aaaaaeeeeiiiiooooouuuuc'),'[^a-z0-9]+','-','g'))||'-'||lower(p_state);
$$;
create function public.decpro_set_public_provider(p_provider uuid,p_slug text,p_discovery boolean,p_phone boolean,p_whatsapp boolean) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_manage_provider(p_provider) then raise exception 'Provider access denied' using errcode='42501';end if;
 update public.provider_profiles set public_slug=p_slug,public_discovery=p_discovery,public_phone=p_phone,public_whatsapp=p_whatsapp where id=p_provider;
end $$;
create function public.decpro_public_trust(p_provider uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('rating',t->'rating','review_count',t->'review_count','verified',t->'verified','response_hours',t->'response_hours','response_rate',t->'response_rate','completed_events',t->'completed_events') from(select public.decpro_provider_trust_internal(p_provider) t) x;
$$;
create function public.decpro_public_provider_dto(p_provider uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'slug',p.public_slug,'name',p.professional_name,'company',p.company_name,'category',cat.name,'category_slug',cat.seo_slug,'city',p.city,'state',p.state,'region_slug',public.decpro_region_slug(p.city,p.state),'description',p.description,'experience_years',p.experience_years,'starting_price',p.starting_price,'opening_hours',p.opening_hours,
 'phone',case when p.public_phone then p.phone end,'whatsapp',case when p.public_whatsapp then p.whatsapp end,
 'avatar',case when p.avatar_path is not null then split_part(p.avatar_path,'/',2) end,'cover',case when p.cover_path is not null then split_part(p.cover_path,'/',2) end,'trust',public.decpro_public_trust(p.id))
 from public.provider_profiles p join public.provider_categories cat on cat.id=p.category_id where p.id=p_provider and p.public_discovery and public.decpro_visible_provider(p.id);
$$;
create function public.decpro_public_profile(p_slug text,p_page integer default 1) returns jsonb language plpgsql volatile security definer set search_path='' as $$ declare pid uuid;dto jsonb;begin
 if p_slug is null or length(p_slug)>100 or not public.decpro_public_attempt('read_profile',left(p_slug,100)) then return null;end if;
 select id into pid from public.provider_profiles where public_slug=p_slug and public_discovery and public.decpro_visible_provider(id);if pid is null then return null;end if;
 dto=public.decpro_public_provider_dto(pid);
 return dto||jsonb_build_object('areas',coalesce((select jsonb_agg(x) from(select city,state from public.provider_service_areas where provider_id=pid order by city,state limit 100) x),'[]'),
 'portfolio_total',(select count(*) from public.provider_portfolio where provider_id=pid),'portfolio',coalesce((select jsonb_agg(x) from(select split_part(image_path,'/',2) as image,caption from public.provider_portfolio where provider_id=pid order by created_at desc,id limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12) x),'[]'),
 'reviews',coalesce((select jsonb_agg(x) from(select rating,comment,created_at,'Cliente DecPro'::text as author from public.provider_reviews where provider_id=pid and status='active' and public.decpro_review_valid(id) order by created_at desc,id limit 12) x),'[]'));
end $$;
create function public.decpro_public_local_page(p_category text,p_region text,p_page integer default 1) returns jsonb language plpgsql volatile security definer set search_path='' as $$ declare cat public.provider_categories;result jsonb;begin
 if p_category is null or length(p_category)>100 or p_region is null or length(p_region)>110 or not public.decpro_public_attempt('read_region',p_category||p_region) then return null;end if;
 select * into cat from public.provider_categories where seo_slug=p_category;if cat.id is null or p_region is null or length(p_region)>110 or p_region!~'^[a-z0-9]+(-[a-z0-9]+)*-[a-z]{2}$' then return null;end if;
 with filtered as(select p.id,p.professional_name,p.city,p.state from public.provider_profiles p where p.public_discovery and public.decpro_visible_provider(p.id) and p.category_id=cat.id and (public.decpro_region_slug(p.city,p.state)=p_region or exists(select 1 from public.provider_service_areas where provider_id=p.id and public.decpro_region_slug(city,state)=p_region))),
 page as(select * from filtered order by professional_name,id limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12),region as(select city,state from public.provider_profiles where public.decpro_region_slug(city,state)=p_region union select city,state from public.provider_service_areas where public.decpro_region_slug(city,state)=p_region limit 1)
 select jsonb_build_object('category',cat.name,'category_slug',cat.seo_slug,'region_slug',p_region,'city',coalesce((select city from region),replace(left(p_region,length(p_region)-3),'-',' ')),'state',upper(right(p_region,2)),'total',(select count(*) from filtered),'indexable',(select count(*)>=3 from filtered),'rows',coalesce((select jsonb_agg(public.decpro_public_provider_dto(id) order by professional_name,id) from page),'[]')) into result;return result;
end $$;
create function public.decpro_public_index_page(p_page integer default 1) returns jsonb language sql stable security definer set search_path='' as $$
 with regions as(select p.category_id,public.decpro_region_slug(p.city,p.state) region,p.id from public.provider_profiles p where p.public_discovery and public.decpro_visible_provider(p.id)
 union select p.category_id,public.decpro_region_slug(a.city,a.state),p.id from public.provider_profiles p join public.provider_service_areas a on a.provider_id=p.id where p.public_discovery and public.decpro_visible_provider(p.id)),
 entries as(select '/p/'||public_slug as path from public.provider_profiles where public_discovery and public.decpro_visible_provider(id)
 union select '/'||cat.seo_slug||'/'||r.region from regions r join public.provider_categories cat on cat.id=r.category_id group by cat.seo_slug,r.region having count(distinct r.id)>=3
 union select '/e/'||s.slug from public.event_sites s where s.allow_index and s.privacy='public' and public.decpro_site_access(s.slug,null)),
 page as(select path from entries order by path limit 500 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*500)
 select jsonb_build_object('total',(select count(*) from entries),'rows',coalesce((select jsonb_agg(path order by path) from page),'[]'));
$$;
create table public.marketplace_search_daily (
 day date not null,category_id text not null,city text not null,state text not null,event_date date not null default '-infinity',searches bigint not null default 0,empty_searches bigint not null default 0,result_sum bigint not null default 0,
 primary key(day,category_id,city,state,event_date)
);
alter table public.marketplace_search_daily enable row level security;revoke all on public.marketplace_search_daily from public,anon,authenticated;grant select on public.marketplace_search_daily to authenticated;
create policy growth_demand_admin on public.marketplace_search_daily for select to authenticated using(public.decpro_has_admin_challenge());
create index growth_search_region on public.marketplace_search_daily(day desc,category_id,city,state);
create trigger growth_search_quota before insert or update or delete on public.marketplace_search_daily for each statement execute function public.decpro_limit_write();
create function public.decpro_record_marketplace_search(p_category text,p_city text,p_state text,p_date date,p_count integer) returns void language sql security definer set search_path='' as $$
 insert into public.marketplace_search_daily(day,category_id,city,state,event_date,searches,empty_searches,result_sum)
 values((now() at time zone 'America/Sao_Paulo')::date,left(coalesce(p_category,''),40),left(lower(trim(coalesce(p_city,''))),100),left(upper(coalesce(p_state,'')),2),coalesce(p_date,'-infinity'::date),1,case when p_count=0 then 1 else 0 end,greatest(0,p_count))
 on conflict(day,category_id,city,state,event_date) do update set searches=marketplace_search_daily.searches+1,empty_searches=marketplace_search_daily.empty_searches+excluded.empty_searches,result_sum=marketplace_search_daily.result_sum+excluded.result_sum;
$$;
-- Extend the existing authenticated search; no raw query, identity or IP stored.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_discover_trusted_providers(text,text,text,text,boolean,numeric,numeric,text,date,boolean,text,integer,boolean)'::regprocedure;
 body=replace(original,'declare d date;budget numeric;','declare d date;budget numeric;result jsonb;');
 body=replace(body,'return public.decpro_rank_providers(','result=public.decpro_rank_providers(');
 body=replace(body,'p_sort,p_page,p_favorites);','p_sort,p_page,p_favorites);if coalesce(p_page,1)=1 and not p_favorites then perform public.decpro_record_marketplace_search(p_category,p_city,p_state,d,(result->>''total'')::integer);end if;return result;');
 if body=original then raise exception 'Search analytics extension failed';end if;
 execute format('create or replace function public.decpro_discover_trusted_providers(p_category text default '''',p_city text default '''',p_state text default '''',p_search text default '''',p_budget boolean default true,p_min numeric default null,p_max numeric default null,p_event_type text default '''',p_date date default null,p_only_available boolean default true,p_sort text default ''recommended'',p_page integer default 1,p_favorites boolean default false) returns jsonb language plpgsql volatile security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
create function public.decpro_admin_marketplace_demand(p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 perform public.decpro_assert_platform_admin();
 with grouped as(select d.category_id,coalesce(c.name,'Todas as categorias') as category,d.city,d.state,sum(searches) searches,sum(empty_searches) empty_searches,round(sum(result_sum)::numeric/nullif(sum(searches),0),1) average_results,
 (select count(*) from public.provider_profiles p where p.public_discovery and public.decpro_visible_provider(p.id) and (d.category_id='' or p.category_id=d.category_id) and ((lower(p.city)=d.city and p.state=d.state) or exists(select 1 from public.provider_service_areas where provider_id=p.id and lower(city)=d.city and state=d.state))) as public_supply
 from public.marketplace_search_daily d left join public.provider_categories c on c.id=d.category_id where day>=(now() at time zone 'America/Sao_Paulo')::date-30 group by d.category_id,c.name,d.city,d.state),page as(select * from grouped order by empty_searches desc,searches desc,category_id,city,state limit 24 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*24)
 select jsonb_build_object('total',(select count(*) from grouped),'searches',(select coalesce(sum(searches),0) from grouped),'empty_searches',(select coalesce(sum(empty_searches),0) from grouped),'rows',coalesce((select jsonb_agg(page) from page),'[]')) into result;return result;
end $$;
create function public.decpro_public_provider_asset(p_path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.provider_profiles p where p.public_discovery and public.decpro_visible_provider(p.id) and (p.avatar_path=replace(p_path,'.thumb.webp','.optimized.webp') or p.cover_path=replace(p_path,'.thumb.webp','.optimized.webp') or exists(select 1 from public.provider_portfolio where provider_id=p.id and image_path=replace(p_path,'.thumb.webp','.optimized.webp'))));
$$;
create policy growth_provider_asset_read on storage.objects for select to anon using(bucket_id='decpro-providers' and public.decpro_public_provider_asset(name));
-- Existing restrictive policies also need to admit this explicit public subset.
do $$ declare pol record;expression text;begin
 for pol in select polname,pg_get_expr(polqual,polrelid) as expression from pg_policy where polrelid='storage.objects'::regclass and not polpermissive and polcmd in ('*','r') and pg_get_expr(polqual,polrelid) like '%decpro-providers%' loop
 expression='('||pol.expression||') or (bucket_id=''decpro-providers'' and public.decpro_public_provider_asset(name))';execute format('alter policy %I on storage.objects using(%s)',pol.polname,expression);
 end loop;
end $$;
do $$ declare f record;begin
 for f in select p.oid::regprocedure signature,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('decpro_growth_provider_guard','decpro_region_slug','decpro_set_public_provider','decpro_public_trust','decpro_public_provider_dto','decpro_public_profile','decpro_public_local_page','decpro_public_index_page','decpro_record_marketplace_search','decpro_admin_marketplace_demand','decpro_public_provider_asset') loop
 execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 if f.proname in ('decpro_set_public_provider','decpro_public_profile','decpro_public_local_page','decpro_public_index_page','decpro_admin_marketplace_demand','decpro_public_provider_asset') then execute format('grant execute on function %s to authenticated',f.signature);end if;
 if f.proname in ('decpro_public_profile','decpro_public_local_page','decpro_public_index_page','decpro_public_provider_asset') then execute format('grant execute on function %s to anon',f.signature);end if;
 end loop;
end $$;
-- Private contact columns never pass through a generic PostgREST SELECT.
-- Managers and challenged administrators receive their own editable contacts;
-- other readers receive only the independently authorized public fields.
create function public.decpro_provider_contact(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare p public.provider_profiles;manager boolean;begin
 select * into p from public.provider_profiles where id=p_id;
 manager=public.decpro_manage_provider(p_id) or public.decpro_has_admin_challenge();
 if auth.uid() is null or p.id is null or not (manager or public.decpro_visible_provider(p_id)) then raise exception 'Provider contact access denied' using errcode='42501';end if;
 return jsonb_build_object('phone',case when manager or p.public_phone then p.phone end,'whatsapp',case when manager or p.public_whatsapp then p.whatsapp end,'public_phone',p.public_phone,'public_whatsapp',p.public_whatsapp);
end $$;
revoke all on function public.decpro_provider_contact(uuid) from public,anon;
grant execute on function public.decpro_provider_contact(uuid) to authenticated;
do $$ declare cols text;original text;body text;begin
 revoke select on public.provider_profiles from authenticated;
 revoke select(phone,whatsapp) on public.provider_profiles from authenticated;
 select string_agg(quote_ident(attname),',') into cols from pg_attribute where attrelid='public.provider_profiles'::regclass and attnum>0 and not attisdropped and attname not in ('phone','whatsapp');
 execute 'grant select('||cols||') on public.provider_profiles to authenticated';
 select prosrc into original from pg_proc where oid='public.decpro_event_recommendations(uuid,text,text,text,numeric,integer,text)'::regprocedure;
 body=replace(original,'p.starting_price,p.whatsapp,','p.starting_price,case when p.public_whatsapp then p.whatsapp end as whatsapp,');
 if body=original then raise exception 'Legacy recommendation contact boundary failed';end if;
 execute format('create or replace function public.decpro_event_recommendations(p_organization uuid,p_category text,p_city text default '''',p_state text default '''',p_budget numeric default null,p_page integer default 1,p_search text default '''') returns jsonb language plpgsql stable security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
notify pgrst,'reload schema';commit;
