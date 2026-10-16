-- Apply manually AFTER 202610140003. No provider data is changed or published.
-- Reuse the single category FK, profiles, service areas, consent and public DTOs.
begin;

-- Search vocabulary belongs to the catalog, never frontend category arrays.
-- Append missing equivalents only; retain IDs, names, slugs and custom aliases.
update public.provider_categories c set aliases=c.aliases||array(
 select alias from unnest(v.aliases) alias where not exists(
  select 1 from unnest(c.aliases) existing where public.decpro_catalog_search(existing)=public.decpro_catalog_search(alias)))
from (values ('photographer',array['fotografia']::text[]),('filmmaker',array['filmagem','vídeo']::text[]),
 ('decorator',array['decoração']::text[]),('venue',array['espaço para eventos']::text[])) v(id,aliases)
where c.id=v.id;

-- Public navigation metadata only. Anonymous table SELECT remains revoked.
create function public.decpro_public_category_page(p_page integer default 1,p_category text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;page_number integer=greatest(1,least(coalesce(p_page,1),100000));begin
 if length(p_category)>40 or not public.decpro_public_attempt('read_region','catalog:'||page_number::text) then
  raise exception 'Catálogo temporariamente indisponível' using errcode='22023';end if;
 with filtered as(select id,name,display_name,slug,seo_slug,aliases,icon,sort_order,active,is_featured,description
  from public.provider_categories where active and (p_category is null or id=p_category)),
 page as(select * from filtered order by sort_order,id limit 200 offset(page_number-1)*200)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page order by sort_order,id) from page),'[]')) into result;
 return result;
end $$;

-- Registration may create ONLY an inactive draft for the caller's own existing
-- workspace. Pending organizations keep their established access/payment gate.
create function public.decpro_initialize_workspace_provider(p_category text) returns uuid
language plpgsql security definer set search_path='' as $$
declare org uuid;pid uuid;existing_category text;begin
 if auth.uid() is null or not exists(select 1 from public.provider_categories where id=p_category and active)
  or exists(select 1 from auth.users u where u.id=auth.uid() and (to_jsonb(u)->>'banned_until')::timestamptz>now()) then
  raise exception 'Categoria ativa e conta autorizada obrigatórias' using errcode='42501';end if;
 if (select count(*) from public.organization_members where user_id=auth.uid())<>1 then
  raise exception 'Workspace único da conta obrigatório' using errcode='42501';end if;
 select o.id into org from public.organizations o join public.organization_members m on m.organization_id=o.id
 where m.user_id=auth.uid() and o.status in ('pending','active') for update of o;
 if org is null then raise exception 'Workspace autorizado obrigatório' using errcode='42501';end if;
 select id,category_id into pid,existing_category from public.provider_profiles where organization_id=org for update;
 if pid is not null then
  if existing_category is distinct from p_category then
   if existing_category is not null or (select active from public.provider_profiles where id=pid) then
    raise exception 'Edite a categoria no perfil existente' using errcode='23514';end if;
   update public.provider_profiles set category_id=p_category where id=pid;
  end if;
  return pid;
 end if;
 insert into public.provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active)
 select o.id,p_category,case when length(trim(p.full_name)) between 2 and 150 then trim(p.full_name) end,o.name,null,null,false
 from public.organizations o left join public.profiles p on p.id=auth.uid() where o.id=org returning id into pid;
 return pid;
end $$;

-- One readiness rule, reused by visibility and all publication entry points.
-- Nothing private is returned to anonymous callers (this helper has no grant).
create function public.decpro_provider_presentation_missing(p_data jsonb) returns text[]
language sql stable security definer set search_path='' as $$
 select array_remove(array[
  case when length(trim(coalesce(p_data->>'professional_name',''))) not between 2 and 150 then 'nome profissional' end,
  case when length(trim(coalesce(p_data->>'company_name',''))) not between 2 and 150 then 'nome da empresa' end,
  case when not exists(select 1 from public.provider_categories where id=p_data->>'category_id' and active) then 'categoria ativa' end,
  case when length(trim(coalesce(p_data->>'city',''))) not between 2 and 100 then 'cidade base' end,
  case when p_data->>'state' is null or (p_data->>'state')<>all(array['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']) then 'UF válida' end
 ]::text[],null);
$$;
create function public.decpro_provider_publication_missing(p_provider uuid) returns text[]
language sql stable security definer set search_path='' as $$
 select coalesce((select public.decpro_provider_presentation_missing(to_jsonb(p))||array_remove(array[
  case when p.organization_id is not null and o.status is distinct from 'active' then 'organização com acesso ativo' end,
  case when p.organization_id is null and (u.id is null or (to_jsonb(u)->>'banned_until')::timestamptz>now()) then 'conta profissional autorizada' end
 ]::text[],null) from public.provider_profiles p
 left join public.organizations o on o.id=p.organization_id left join auth.users u on u.id=p.owner_user_id
 where p.id=p_provider),array['perfil profissional']::text[]);
$$;
create or replace function public.decpro_visible_provider(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.provider_profiles where id=p_id and active
  and cardinality(public.decpro_provider_publication_missing(id))=0);
$$;

-- Retain the explicit anonymous-discovery consent and independent contact
-- privacy flags. A successful publish can no longer authorize an invalid draft.
create or replace function public.decpro_set_public_provider(p_provider uuid,p_slug text,p_discovery boolean,p_phone boolean,p_whatsapp boolean)
returns void language plpgsql security definer set search_path='' as $$
declare missing text[];begin
 if not public.decpro_manage_provider(p_provider) or exists(select 1 from auth.users u where u.id=auth.uid() and (to_jsonb(u)->>'banned_until')::timestamptz>now()) then raise exception 'Provider access denied' using errcode='42501';end if;
 perform 1 from public.provider_profiles where id=p_provider for update;
 if p_discovery then
  missing=public.decpro_provider_publication_missing(p_provider);
  if not (select active from public.provider_profiles where id=p_provider) then missing=array_append(missing,'ativar perfil no marketplace');end if;
  if cardinality(missing)>0 then raise exception 'Para publicar seu perfil, complete: %',array_to_string(missing,', ') using errcode='23514';end if;
 end if;
 update public.provider_profiles set public_slug=coalesce(nullif(trim(p_slug),''),public_slug),
  public_discovery=coalesce(p_discovery,false),public_phone=coalesce(p_phone,false),public_whatsapp=coalesce(p_whatsapp,false) where id=p_provider;
end $$;

-- Save + explicit publish is one transaction. Ordinary saves preserve existing
-- discovery consent; no old marketplace-only profile is published implicitly.
create function public.decpro_save_publish_provider(p_data jsonb,p_organization uuid default null,p_id uuid default null,p_publish boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare pid uuid;p public.provider_profiles;missing text[];begin
 if auth.uid() is null or exists(select 1 from auth.users u where u.id=auth.uid() and (to_jsonb(u)->>'banned_until')::timestamptz>now())
  or (p_id is not null and not public.decpro_manage_provider(p_id))
  or (p_id is null and (p_organization is null or not public.decpro_can_operate(p_organization))) then
  raise exception 'Provider access denied' using errcode='42501';end if;
 if p_publish then
  missing=public.decpro_provider_presentation_missing(p_data);
  if cardinality(missing)>0 then raise exception 'Para publicar seu perfil, complete: %',array_to_string(missing,', ') using errcode='23514';end if;
 end if;
 if p_publish then p_data=jsonb_set(p_data,'{active}','true');end if;
 pid=public.decpro_save_provider(p_data,p_organization,p_id);
 select * into p from public.provider_profiles where id=pid for update;
 if p_publish then
  perform public.decpro_set_public_provider(pid,p.public_slug,true,p.public_phone,p.public_whatsapp);
 elsif p.active and p.public_discovery then
  missing=public.decpro_provider_publication_missing(pid);
  if cardinality(missing)>0 then raise exception 'Para publicar seu perfil, complete: %',array_to_string(missing,', ') using errcode='23514';end if;
 end if;
 return pid;
end $$;

-- The public regional RPC uses this function for BOTH base city and service
-- areas. Keep original spelling; normalize accents/Unicode/UF for comparison.
create or replace function public.decpro_region_slug(p_city text,p_state text) returns text
language sql immutable set search_path='' as $$
 select trim(both '-' from regexp_replace(public.decpro_marketplace_city(p_city),'[^a-z0-9]+','-','g'))||'-'||lower(trim(p_state));
$$;

revoke all on function public.decpro_public_category_page(integer,text) from public,anon,authenticated,service_role;
grant execute on function public.decpro_public_category_page(integer,text) to anon,authenticated;
revoke all on function public.decpro_initialize_workspace_provider(text) from public,anon,authenticated,service_role;
grant execute on function public.decpro_initialize_workspace_provider(text) to authenticated;
revoke all on function public.decpro_provider_publication_missing(uuid) from public,anon,authenticated,service_role;
revoke all on function public.decpro_provider_presentation_missing(jsonb) from public,anon,authenticated,service_role;
revoke all on function public.decpro_save_publish_provider(jsonb,uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.decpro_save_publish_provider(jsonb,uuid,uuid,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
