-- 5B: extend the shared SQL ranking and compare at most four real providers.
begin;
create function public.decpro_client_provider_partner(p_provider uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.decpro_is_client() and exists(select 1 from public.events e join public.provider_profiles own on own.organization_id=e.organization_id join public.provider_partnerships r on r.provider_id=own.id where r.partner_id=p_provider and not e.is_draft and e.status<>'cancelado' and public.decpro_planning_client(e.id));
$$;
create function public.decpro_recommendation_reasons(p_city text,p_date date,p_budget numeric,p_price numeric,p_availability text,p_trust jsonb,p_partner boolean) returns jsonb language sql immutable set search_path='' as $$
 select to_jsonb(array_remove(array[case when nullif(trim(p_city),'') is not null then 'Atende '||left(trim(p_city),100) end,
 case when p_date is not null and p_availability='available' then 'Disponível na data' end,
 case when p_budget is not null and p_price is not null and p_price<=p_budget then 'Preço inicial dentro do seu orçamento' end,
 case when (p_trust->>'verified')::boolean then 'Perfil verificado' end,
 case when (p_trust->>'review_count')::integer>=5 and (p_trust->>'rating')::numeric>=4.5 then 'Bem avaliado por clientes reais' end,
 case when p_partner then 'Parceiro da decoradora vinculada ao seu evento' end],null));
$$;
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_rank_providers(text,text,text,text,date,numeric,boolean,uuid,numeric,numeric,text,text,integer,boolean)'::regprocedure;
 body=replace(original,'p.cover_path,p.whatsapp,p.created_at','p.cover_path,case when p.public_whatsapp then p.whatsapp end as whatsapp,p.experience_years,p.created_at');
 body=replace(body,'exists(select 1 from public.provider_partnerships rel join public.provider_profiles own on own.id=rel.provider_id where own.organization_id=p_organization and rel.partner_id=p.id) as partner','case when p_organization is null then public.decpro_client_provider_partner(p.id) else exists(select 1 from public.provider_partnerships rel join public.provider_profiles own on own.id=rel.provider_id where own.organization_id=p_organization and rel.partner_id=p.id) end as partner');
 body=replace(body,'ordered as(select *,row_number()','ordered as(select *,public.decpro_recommendation_reasons(p_city,p_date,p_budget,starting_price,date_availability,trust,partner) as recommendation_reasons,row_number()');
 body=replace(body,'case when p_sort=''recommended'' then completeness end desc,','case when p_sort=''recommended'' then (trust->>''review_count'')::integer end desc,case when p_sort=''recommended'' then completeness end desc,');
 -- Every candidate already serves the requested region. Actual availability
 -- outranks home-city preference as well as an existing partnership.
 body=replace(body,'case when p_sort=''recommended'' then region_rank end,','');
 body=replace(body,'case when p_sort=''recommended'' then case date_availability when ''available'' then 0 when ''unknown'' then 1 else 2 end end,','case when p_sort=''recommended'' then case date_availability when ''available'' then 0 when ''unknown'' then 1 else 2 end end,case when p_sort=''recommended'' then region_rank end,');
 if body=original or position('recommendation_reasons' in body)=0 or position('decpro_client_provider_partner' in body)=0 then raise exception 'Ranking extension failed';end if;
 execute format('create or replace function public.decpro_rank_providers(p_category text,p_city text,p_state text,p_search text,p_date date,p_budget numeric,p_only_available boolean,p_organization uuid,p_min numeric,p_max numeric,p_type text,p_sort text,p_page integer,p_favorites boolean) returns jsonb language plpgsql volatile security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
create function public.decpro_compare_providers(p_ids uuid[],p_date date default null,p_budget boolean default true,p_city text default '') returns jsonb language plpgsql volatile security definer set search_path='' as $$ declare d date;budget numeric;result jsonb;begin
 if not public.decpro_is_client() then raise exception 'Client identity required' using errcode='42501';end if;
 if p_ids is null or cardinality(p_ids) not between 1 and 4 or cardinality(p_ids)<>(select count(distinct id) from unnest(p_ids) id) or length(p_city)>100 then raise exception 'Compare one to four unique providers' using errcode='23514';end if;
 select coalesce(p_date,event_date) into d from public.client_profiles where user_id=auth.uid();if p_budget then budget=greatest(0,(public.decpro_client_summary()->>'remaining')::numeric);end if;
 with facts as(select p.id,p.professional_name,p.company_name,p.category_id,cat.name as category_name,p.city,p.state,p.starting_price,p.avatar_path,p.cover_path,p.experience_years,
 public.decpro_provider_trust_internal(p.id) trust,public.decpro_provider_availability_internal(p.id,d) date_availability,public.decpro_client_provider_partner(p.id) partner,d as search_date
 from public.provider_profiles p join public.provider_categories cat on cat.id=p.category_id where p.id=any(p_ids) and public.decpro_visible_provider(p.id)),
 explained as(select *,public.decpro_recommendation_reasons(case when lower(city)=lower(p_city) or exists(select 1 from public.provider_service_areas where provider_id=facts.id and lower(city)=lower(p_city)) then p_city else '' end,d,budget,starting_price,date_availability,trust,partner) as recommendation_reasons from facts)
 select jsonb_build_object('remaining_budget',budget,'date',d,'rows',coalesce((select jsonb_agg(to_jsonb(explained) order by array_position(p_ids,id)) from explained),'[]')) into result;return result;
end $$;
revoke all on function public.decpro_client_provider_partner(uuid),public.decpro_recommendation_reasons(text,date,numeric,numeric,text,jsonb,boolean),public.decpro_compare_providers(uuid[],date,boolean,text) from public,anon,authenticated;
grant execute on function public.decpro_compare_providers(uuid[],date,boolean,text) to authenticated;
notify pgrst,'reload schema';commit;
