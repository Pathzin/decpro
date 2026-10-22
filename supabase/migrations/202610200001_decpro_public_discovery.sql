-- LOCAL, pending manual review/application AFTER 202610170005. Never applied
-- remotely by this task. No tables, RLS policies, data or publication rules change.
-- New search/sort capabilities need database pagination over the complete result,
-- not client-side sorting of one page. Keep the existing public entry point.
begin;
create function public.decpro_public_discovery(
 p_search text default '',p_category text default '',p_city text default '',
 p_state text default '',p_page integer default 1,p_sort text default 'name'
) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare result jsonb;term text;begin
 if p_search is null or length(p_search)>150 or length(coalesce(p_category,''))>100
  or length(coalesce(p_city,''))>100 or length(coalesce(p_state,''))>2 then return null;end if;
 p_category=trim(coalesce(p_category,''));p_city=trim(coalesce(p_city,''));p_state=upper(trim(coalesce(p_state,'')));
 p_sort=coalesce(p_sort,'name');
 if p_sort not in ('name','name_desc','price_asc','price_desc','newest')
  or (p_state<>'' and p_state<>all(array['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']))
  or not public.decpro_public_attempt('read_region',left('search:'||p_search||p_category||p_city||p_state,210)) then return null;end if;
 term=public.decpro_company_key(p_search);
 with filtered as materialized(
  select p.id,p.company_name,p.professional_name,p.starting_price,p.created_at,
   public.decpro_company_key(p.company_name) as company_key,
   public.decpro_company_key(p.professional_name) as name_key
  from public.provider_profiles p join public.provider_categories c on c.id=p.category_id
  where p.public_discovery and public.decpro_visible_provider(p.id)
   and (p_category='' or c.id=p_category or c.slug=p_category or c.seo_slug=p_category or p_category=any(c.aliases))
   and (term='' or not exists(
    select 1 from unnest(string_to_array(term,' ')) word
    where word<>'' and strpos(public.decpro_company_key(concat_ws(' ',p.company_name,p.professional_name,p.description,c.name,c.display_name,c.slug,c.seo_slug,array_to_string(c.aliases,' '))),word)=0
   ))
   and ((p_city='' and p_state='')
    or ((p_city='' or public.decpro_marketplace_city(p.city)=public.decpro_marketplace_city(p_city)) and (p_state='' or p.state=p_state))
    or exists(select 1 from public.provider_service_areas a where a.provider_id=p.id
     and (p_city='' or public.decpro_marketplace_city(a.city)=public.decpro_marketplace_city(p_city)) and (p_state='' or a.state=p_state)))
 ), ranked as(
  select *,row_number() over(order by
   case when p_sort='price_asc' then starting_price end asc nulls last,
   case when p_sort='price_desc' then starting_price end desc nulls last,
   case when p_sort='newest' then created_at end desc nulls last,
   case when p_sort='name_desc' then company_key end desc,
   company_key,name_key,id) as position
  from filtered
 ), page as(
  select * from ranked order by position limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12
 ) select jsonb_build_object('total',(select count(*) from filtered),'page_size',12,
  'rows',coalesce((select jsonb_agg(public.decpro_public_provider_dto(id) order by position) from page),'[]')) into result;
 return result;
end $$;
-- Preserve the five-argument signature, OID and grants used by the landing,
-- existing links and older deployments. One shared publication/search source.
create or replace function public.decpro_public_search(p_search text default '',p_category text default '',p_city text default '',p_state text default '',p_page integer default 1) returns jsonb
language sql volatile security definer set search_path='' as $$
 select public.decpro_public_discovery(p_search,p_category,p_city,p_state,p_page,'name');
$$;
revoke all on function public.decpro_public_discovery(text,text,text,text,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.decpro_public_discovery(text,text,text,text,integer,text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
