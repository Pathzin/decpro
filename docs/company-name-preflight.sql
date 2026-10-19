-- READ ONLY. Optional preflight BEFORE 202610160002. No extension required.
-- An organization and its provider are the same legal/business identity.
with names as (
 select public.decpro_marketplace_city(replace(normalize(name,NFKC),chr(160),' ')) as name_key,
 'organization:'||id as entity,name as original_name from public.organizations
 union
 select public.decpro_marketplace_city(replace(normalize(company_name,NFKC),chr(160),' ')),
 case when organization_id is null then 'provider:'||id else 'organization:'||organization_id end,company_name
 from public.provider_profiles
)
select name_key,array_agg(distinct entity) as conflicting_entities,array_agg(distinct original_name) as names
from names where name_key<>'' group by name_key having count(distinct entity)>1 order by name_key;
