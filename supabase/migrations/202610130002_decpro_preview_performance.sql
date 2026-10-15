-- Global performance: two-provider previews in the existing ranking engine.
-- Apply manually after 202610130001. No new tables, indexes or remote jobs.
begin;
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_rank_catalog_providers(text,text,text,text,date,numeric,boolean,uuid,numeric,numeric,text,text,integer,boolean,numeric,boolean)'::regprocedure;
 body=replace(original,'limit 12 offset','limit (case when current_setting(''decpro.catalog_preview'',true)=''two'' then 2 else 12 end) offset');
 if body=original then raise exception 'Catalog preview page extension mismatch';end if;
 execute format('create or replace function public.decpro_rank_catalog_providers(p_category text,p_city text,p_state text,p_search text,p_date date,p_budget numeric,p_only_available boolean,p_organization uuid,p_min numeric,p_max numeric,p_type text,p_sort text,p_page integer,p_favorites boolean,p_rating numeric,p_verified boolean) returns jsonb language plpgsql volatile security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
create function public.decpro_discover_catalog_preview(p_category text default '',p_city text default '',p_state text default '',p_search text default '',p_budget boolean default true,p_min numeric default null,p_max numeric default null,p_event_type text default '',p_date date default null,p_only_available boolean default true,p_sort text default 'recommended',p_page integer default 1,p_favorites boolean default false,p_rating numeric default null,p_verified boolean default false) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare previous text;result jsonb;begin
 if not public.decpro_is_client() then raise exception 'Client identity required' using errcode='42501';end if;
 previous=current_setting('decpro.catalog_preview',true);
 perform set_config('decpro.catalog_preview','two',true);
 -- Same guarded filters, budget, ranking, proof, total and search telemetry.
 -- The page itself and full trust enrichment are limited to two in PostgreSQL.
 result=public.decpro_discover_catalog_providers(p_category,p_city,p_state,p_search,p_budget,p_min,p_max,p_event_type,p_date,p_only_available,'recommended',1,p_favorites,p_rating,p_verified);
 perform set_config('decpro.catalog_preview',coalesce(previous,''),true);
 return result;
end $$;
revoke all on function public.decpro_discover_catalog_preview(text,text,text,text,boolean,numeric,numeric,text,date,boolean,text,integer,boolean,numeric,boolean) from public,anon,authenticated,service_role;
grant execute on function public.decpro_discover_catalog_preview(text,text,text,text,boolean,numeric,numeric,text,date,boolean,text,integer,boolean,numeric,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
