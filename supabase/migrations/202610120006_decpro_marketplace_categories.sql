-- Dynamic marketplace catalog. Apply manually after 202610120005.
-- Preserve existing category IDs/names/SEO slugs and every historical FK.
begin;
alter table public.provider_categories
 add column if not exists display_name text check(length(trim(display_name)) between 1 and 100),
 add column if not exists slug text,
 add column if not exists aliases text[] not null default '{}',
 add column if not exists icon text not null default 'events' check(length(icon) between 1 and 50),
 add column if not exists sort_order integer not null default 1000 check(sort_order between 0 and 100000),
 add column if not exists active boolean not null default true,
 add column if not exists is_featured boolean not null default false,
 add column if not exists description text check(length(description)<=2000);
update public.provider_categories set slug=seo_slug where slug is null;
alter table public.provider_categories alter column slug set not null;
create unique index if not exists catalog_category_slug on public.provider_categories(slug);
do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.provider_categories'::regclass and conname='catalog_slug_format') then
  alter table public.provider_categories add constraint catalog_slug_format check(slug~'^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=100);
 end if;
end $$;
create or replace function public.decpro_catalog_category_defaults() returns trigger language plpgsql set search_path='' as $$ begin
 new.slug=coalesce(new.slug,new.seo_slug,replace(new.id,'_','-'));
 perform pg_advisory_xact_lock(hashtextextended('decpro-category-catalog',0));
 if exists(select 1 from public.provider_categories c where c.id<>new.id and
  (c.slug=new.slug or c.seo_slug=new.slug or new.slug=any(c.aliases))) then raise exception 'Category slug already in use' using errcode='23505';end if;
 return new;
end $$;
drop trigger if exists catalog_category_defaults on public.provider_categories;
create trigger catalog_category_defaults before insert or update of slug on public.provider_categories for each row execute function public.decpro_catalog_category_defaults();

-- Known equivalents are catalog presentation updates, never replacement rows.
-- A matching preexisting slug takes precedence over the suggested legacy ID.
do $$ declare seed record;category_id text;begin
 for seed in select * from (values
 ('decorator','Decoradoras','decoradoras','flower',10,true,array[]::text[]),
 ('photographer','Fotógrafos','fotografos','camera',20,true,array[]::text[]),
 ('filmmaker','Filmmakers','filmmakers','video',30,false,array[]::text[]),
 ('florist','Floriculturas','floriculturas','flower',40,false,array[]::text[]),
 ('venue','Chácaras e Salões','chacaras-saloes','suppliers',50,true,array['lugares','espacos','salão','salao','chácara']),
 ('furniture_rental','Locação de Mesas e Cadeiras','locacao-mesas-cadeiras','chair',60,false,array['locação de móveis']),
 ('car_rental','Locação de Carros','locacao-carros','car',70,false,array[]::text[]),
 ('cooks','Cozinheiros','cozinheiros','chef',80,false,array[]::text[]),
 ('sweets','Doces e Confeitaria','doces-confeitaria','cake',90,false,array[]::text[]),
 ('formalwear','Vestidos e Ternos','vestidos-ternos','clothing',100,false,array[]::text[]),
 ('makeup','Maquiagem','maquiagem','makeup',110,false,array[]::text[]),
 ('hairdressers','Cabeleireiros','cabeleireiros','scissors',120,false,array[]::text[]),
 ('buffet','Buffet','buffet','cutlery',130,true,array[]::text[]),
 ('dj','DJ','dj','headphones',140,true,array[]::text[]),
 ('lighting','Iluminação','iluminacao','light',150,false,array[]::text[]),
 ('ceremonial','Cerimonialista','cerimonialista','quotes',160,true,array[]::text[]),
 ('band','Banda','banda','microphone',170,false,array[]::text[]),
 ('invitations','Convites','convites','envelope',180,false,array[]::text[]),
 ('security','Segurança','seguranca','shield',190,false,array[]::text[]),
 ('bartender','Bartender','bartender','glass',200,false,array[]::text[])
 ) as seeds(id,name,slug,icon,sort_order,is_featured,aliases) loop
  select c.id into category_id from public.provider_categories c
   where c.slug=seed.slug or c.seo_slug=seed.slug or c.id=seed.id or lower(c.name)=lower(seed.name)
   order by (c.slug=seed.slug) desc,(c.seo_slug=seed.slug) desc,(c.id=seed.id) desc limit 1;
  if category_id is null then
   insert into public.provider_categories(id,name,display_name,seo_slug,slug,icon,sort_order,is_featured,aliases)
   values(seed.id,seed.name,seed.name,seed.slug,seed.slug,seed.icon,seed.sort_order,seed.is_featured,seed.aliases) on conflict do nothing;
  else
   -- Only initialize legacy presentation once; reruns preserve admin settings.
   update public.provider_categories c set display_name=seed.name,slug=seed.slug,icon=seed.icon,
    sort_order=seed.sort_order,is_featured=seed.is_featured,
    aliases=array(select distinct a from unnest(c.aliases||seed.aliases||array[c.slug,c.seo_slug]) a where a<>seed.slug)
   where c.id=category_id and c.display_name is null;
  end if;
 end loop;
end $$;

create or replace function public.decpro_catalog_search(p_value text) returns text language sql immutable set search_path='' as $$
 select translate(lower(coalesce(p_value,'')),'áàãâäéèêëíìîïóòõôöúùûüç','aaaaaeeeeiiiiooooouuuuc');
$$;

-- Extend the established ranking once, including all prior security/reason
-- changes. Every old/new entry point delegates to this same implementation.
do $$ declare body text;begin
 if to_regprocedure('public.decpro_rank_catalog_providers(text,text,text,text,date,numeric,boolean,uuid,numeric,numeric,text,text,integer,boolean,numeric,boolean)') is null then
  select prosrc into body from pg_proc where oid='public.decpro_rank_providers(text,text,text,text,date,numeric,boolean,uuid,numeric,numeric,text,text,integer,boolean)'::regprocedure;
  body=replace(body,'cat.name as category_name','coalesce(cat.display_name,cat.name) as category_name');
  body=replace(body,'where public.decpro_visible_provider(p.id)','where cat.active and public.decpro_visible_provider(p.id)');
  body=replace(body,'concat_ws('' '',p.professional_name,p.company_name) ilike ''%''||left(p_search,100)||''%''',
   'public.decpro_catalog_search(concat_ws('' '',p.professional_name,p.company_name,cat.name,cat.display_name,cat.slug,cat.description,array_to_string(cat.aliases,'' ''))) like ''%''||public.decpro_catalog_search(left(p_search,100))||''%''');
  body=replace(body,'filtered as(select * from eligible where','filtered as(select * from eligible where (p_rating is null or (trust->>''rating'')::numeric>=p_rating) and (not p_verified or coalesce((trust->>''verified'')::boolean,false)) and');
  if position('cat.active' in body)=0 or position('decpro_catalog_search' in body)=0 or position('p_rating is null' in body)=0 then raise exception 'Catalog ranking extension failed';end if;
  execute format('create function public.decpro_rank_catalog_providers(p_category text,p_city text,p_state text,p_search text,p_date date,p_budget numeric,p_only_available boolean,p_organization uuid,p_min numeric,p_max numeric,p_type text,p_sort text,p_page integer,p_favorites boolean,p_rating numeric,p_verified boolean) returns jsonb language plpgsql volatile security definer set search_path='''' as $fn$%s$fn$',body);
 end if;
end $$;
create or replace function public.decpro_rank_providers(p_category text,p_city text,p_state text,p_search text,p_date date,p_budget numeric,p_only_available boolean,p_organization uuid,p_min numeric,p_max numeric,p_type text,p_sort text,p_page integer,p_favorites boolean) returns jsonb language sql volatile security definer set search_path='' as $$
 select public.decpro_rank_catalog_providers(p_category,p_city,p_state,p_search,p_date,p_budget,p_only_available,p_organization,p_min,p_max,p_type,p_sort,p_page,p_favorites,null,false);
$$;
create or replace function public.decpro_discover_catalog_providers(p_category text default '',p_city text default '',p_state text default '',p_search text default '',p_budget boolean default true,p_min numeric default null,p_max numeric default null,p_event_type text default '',p_date date default null,p_only_available boolean default true,p_sort text default 'recommended',p_page integer default 1,p_favorites boolean default false,p_rating numeric default null,p_verified boolean default false) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare d date;budget numeric;result jsonb;begin
 if not public.decpro_is_client() then raise exception 'Client identity required' using errcode='42501';end if;
 if length(p_search)>100 or length(p_city)>100 or length(p_state)>2 or (p_rating is not null and (p_rating::text in ('NaN','Infinity','-Infinity') or p_rating not between 1 and 5)) then raise exception 'Invalid discovery filters' using errcode='23514';end if;
 select coalesce(p_date,event_date) into d from public.client_profiles where user_id=auth.uid();
 if p_budget then budget=greatest(0,(public.decpro_client_summary()->>'remaining')::numeric);end if;
 result=public.decpro_rank_catalog_providers(p_category,p_city,p_state,p_search,d,budget,p_only_available,null,p_min,p_max,p_event_type,p_sort,p_page,p_favorites,p_rating,p_verified);
 if coalesce(p_page,1)=1 and not p_favorites then perform public.decpro_record_marketplace_search(p_category,p_city,p_state,d,(result->>'total')::integer);end if;
 return result;
end $$;

-- One category per profile remains the architecture. Category selection is
-- explicit and open to every active category, including organization profiles.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_save_provider(jsonb,uuid,uuid)'::regprocedure;
 body=replace(original,'if (select organization_id is not null from public.provider_profiles where id=pid) and coalesce(p_data->>''category_id'',''decorator'')<>''decorator'' then raise exception ''Decorator category required'';end if;','');
 body=replace(body,'coalesce(p_data->>''category_id'',''decorator'')','p_data->>''category_id''');
 if position('Active category required' in body)=0 then
  body=replace(body,'if pid is null then insert into public.provider_profiles',
   'if not exists(select 1 from public.provider_categories c where c.id=p_data->>''category_id'' and (c.active or exists(select 1 from public.provider_profiles p where p.id=pid and p.category_id=c.id))) then raise exception ''Active category required'' using errcode=''23514'';end if; if pid is null then insert into public.provider_profiles');
 end if;
 execute format('create or replace function public.decpro_save_provider(p_data jsonb,p_organization uuid default null,p_id uuid default null) returns uuid language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
 select prosrc into body from pg_proc where oid='public.decpro_save_event_intake(uuid,uuid,jsonb,boolean)'::regprocedure;
 body=replace(body,'for cat in select id,name from public.provider_categories order by name loop','for cat in select id,coalesce(display_name,name) as name from public.provider_categories where active order by sort_order,id loop');
 execute format('create or replace function public.decpro_save_event_intake(p_organization uuid,p_event uuid,p_data jsonb,p_finalize boolean default false) returns uuid language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;

-- SEO canonical slugs are catalog-driven; original paths remain aliases.
do $$ declare body text;begin
 select prosrc into body from pg_proc where oid='public.decpro_public_local_page(text,text,integer)'::regprocedure;
 body=replace(body,'where seo_slug=p_category','where active and (slug=p_category or seo_slug=p_category or p_category=any(aliases))');
 body=replace(body,'where active and (slug=p_category or seo_slug=p_category or p_category=any(aliases));','where active and (slug=p_category or seo_slug=p_category or p_category=any(aliases)) order by (slug=p_category) desc,(seo_slug=p_category) desc,id limit 1;');
 body=replace(body,'''category'',cat.name,''category_slug'',cat.seo_slug','''category'',coalesce(cat.display_name,cat.name),''category_slug'',cat.slug');
 execute format('create or replace function public.decpro_public_local_page(p_category text,p_region text,p_page integer default 1) returns jsonb language plpgsql volatile security definer set search_path='''' as $fn$%s$fn$',body);
 select prosrc into body from pg_proc where oid='public.decpro_public_index_page(integer)'::regprocedure;
 body=replace(body,'cat.seo_slug','cat.slug');
 body=replace(body,'cat.id=r.category_id group by','cat.id=r.category_id and cat.active group by');
 execute format('create or replace function public.decpro_public_index_page(p_page integer default 1) returns jsonb language sql stable security definer set search_path='''' as $fn$%s$fn$',body);
 select prosrc into body from pg_proc where oid='public.decpro_public_provider_dto(uuid)'::regprocedure;
 body=replace(body,'''category'',cat.name,''category_slug'',cat.seo_slug','''category'',coalesce(cat.display_name,cat.name),''category_slug'',cat.slug');
 execute format('create or replace function public.decpro_public_provider_dto(p_provider uuid) returns jsonb language sql stable security definer set search_path='''' as $fn$%s$fn$',body);
 select prosrc into body from pg_proc where oid='public.decpro_compare_providers(uuid[],date,boolean,text)'::regprocedure;
 body=replace(body,'cat.name as category_name','coalesce(cat.display_name,cat.name) as category_name');
 body=replace(body,'where p.id=any(p_ids) and public.decpro_visible_provider','where cat.active and p.id=any(p_ids) and public.decpro_visible_provider');
 execute format('create or replace function public.decpro_compare_providers(p_ids uuid[],p_date date default null,p_budget boolean default true,p_city text default '''') returns jsonb language plpgsql volatile security definer set search_path='''' as $fn$%s$fn$',body);
end $$;

create or replace function public.decpro_admin_category_settings(p_id text,p_data jsonb) returns void language plpgsql security definer set search_path='' as $$ begin
 perform public.decpro_assert_platform_admin();
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>8192 then raise exception 'Invalid category settings' using errcode='23514';end if;
 insert into public.provider_categories(id,name,display_name,slug,seo_slug,icon,sort_order,active,is_featured,description,aliases)
 values(p_id,trim(p_data->>'name'),trim(p_data->>'name'),p_data->>'slug',p_data->>'slug',coalesce(nullif(p_data->>'icon',''),'events'),coalesce((p_data->>'sort_order')::integer,1000),coalesce((p_data->>'active')::boolean,true),coalesce((p_data->>'is_featured')::boolean,false),nullif(trim(p_data->>'description'),''),array(select jsonb_array_elements_text(coalesce(p_data->'aliases','[]'))))
 on conflict(id) do update set display_name=excluded.display_name,slug=excluded.slug,icon=excluded.icon,sort_order=excluded.sort_order,active=excluded.active,is_featured=excluded.is_featured,description=excluded.description,
 aliases=array(select distinct a from unnest(provider_categories.aliases||excluded.aliases||array[provider_categories.slug]) a where a<>excluded.slug);
end $$;
revoke all on function public.decpro_catalog_category_defaults(),public.decpro_catalog_search(text),public.decpro_rank_catalog_providers(text,text,text,text,date,numeric,boolean,uuid,numeric,numeric,text,text,integer,boolean,numeric,boolean) from public,anon,authenticated,service_role;
revoke all on function public.decpro_discover_catalog_providers(text,text,text,text,boolean,numeric,numeric,text,date,boolean,text,integer,boolean,numeric,boolean),public.decpro_admin_category_settings(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.decpro_discover_catalog_providers(text,text,text,text,boolean,numeric,numeric,text,date,boolean,text,integer,boolean,numeric,boolean),public.decpro_admin_category_settings(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
