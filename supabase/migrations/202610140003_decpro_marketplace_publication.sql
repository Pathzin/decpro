-- Apply manually after 202610140002. No remote application or data changes.
-- Keep the existing publication source, authorization, private DTOs and booking
-- rules. Date/budget exclusions require an explicit filter from the caller.
begin;

create or replace function public.decpro_visible_provider(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from public.provider_profiles p
  join public.provider_categories cat on cat.id=p.category_id and cat.active
  left join public.organizations o on o.id=p.organization_id
  where p.id=p_id and p.active
   and nullif(trim(p.professional_name),'') is not null
   and nullif(trim(p.company_name),'') is not null
   and nullif(trim(p.city),'') is not null and nullif(trim(p.state),'') is not null
   and ((p.organization_id is not null and o.status='active')
    or (p.organization_id is null and p.owner_user_id is not null))
 );
$$;

-- Same representation for saved base cities, service areas and search input.
-- Normalize for comparison only; preserve the original public spelling.
create or replace function public.decpro_marketplace_city(p_city text) returns text
language sql immutable set search_path='' as $$
 select public.decpro_catalog_search(regexp_replace(trim(normalize(coalesce(p_city,''),NFC)),'\s+',' ','g'));
$$;
revoke all on function public.decpro_marketplace_city(text) from public,anon,authenticated,service_role;

-- Extend the established ranking in place, retaining all existing tenant,
-- contact, review, recommendation and bounded-preview protections.
do $$ declare body text;signature regprocedure;begin
 signature='public.decpro_rank_catalog_providers(text,text,text,text,date,numeric,boolean,uuid,numeric,numeric,text,text,integer,boolean,numeric,boolean)'::regprocedure;
 select prosrc into body from pg_proc where oid=signature;
 body=replace(body,'lower(p.city)=lower(trim(p_city))','public.decpro_marketplace_city(p.city)=public.decpro_marketplace_city(p_city)');
 body=replace(body,'lower(a.city)=lower(trim(p_city))','public.decpro_marketplace_city(a.city)=public.decpro_marketplace_city(p_city)');
 body=replace(body,'upper(p_state)','upper(trim(p_state))');
 if position('public.decpro_marketplace_city(p.city)' in body)=0
  or position('public.decpro_marketplace_city(a.city)' in body)=0 then
  raise exception 'Marketplace city comparison extension mismatch';
 end if;
 execute format('create or replace function public.decpro_rank_catalog_providers(p_category text,p_city text,p_state text,p_search text,p_date date,p_budget numeric,p_only_available boolean,p_organization uuid,p_min numeric,p_max numeric,p_type text,p_sort text,p_page integer,p_favorites boolean,p_rating numeric,p_verified boolean) returns jsonb language plpgsql volatile security definer set search_path='''' as $fn$%s$fn$',body);
end $$;

-- Change only defaults. Explicit filters, function signatures, security and
-- all authorization checks remain intact, including legacy entry points.
do $$ declare f record;definition text;begin
 for f in select oid from pg_proc where pronamespace='public'::regnamespace
  and proname in ('decpro_discover_catalog_providers','decpro_discover_catalog_preview',
   'decpro_discover_trusted_providers','decpro_discover_providers') loop
  definition=pg_get_functiondef(f.oid);
  definition=replace(definition,'p_budget boolean DEFAULT true','p_budget boolean DEFAULT false');
  definition=replace(definition,'p_only_available boolean DEFAULT true','p_only_available boolean DEFAULT false');
  execute definition;
 end loop;
end $$;

notify pgrst,'reload schema';
commit;
