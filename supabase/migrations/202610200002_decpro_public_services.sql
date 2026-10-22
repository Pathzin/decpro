-- LOCAL ONLY. Review/apply manually AFTER 202610200001. No remote execution.
-- Explicit public information is separate from private event/proposal details.
-- Existing profiles start empty; no existing publication, data or RLS changes.
begin;
alter table public.provider_profiles
 add column public_offerings jsonb not null default '[]' check(jsonb_typeof(public_offerings)='array' and jsonb_array_length(public_offerings)<=12 and octet_length(public_offerings::text)<=16384),
 add column public_service_details jsonb not null default '{}' check(jsonb_typeof(public_service_details)='object' and octet_length(public_service_details::text)<=32768);

create function public.decpro_provider_public_services(p_provider uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$ declare p public.provider_profiles;fields jsonb;begin
 if not public.decpro_manage_provider(p_provider) then raise exception 'Provider access denied' using errcode='42501';end if;
 select * into p from public.provider_profiles where id=p_provider;
 select c.fields into fields from public.provider_category_capabilities c where category_id=p.category_id;
 fields=coalesce(fields,'[{"key":"detail_1","label":"Serviço","type":"text"},{"key":"detail_2","label":"Escopo","type":"textarea"},{"key":"detail_3","label":"Entrega","type":"date"}]');
 return jsonb_build_object('offerings',p.public_offerings,'details',case when p.public_service_details->>'category'=p.category_id then p.public_service_details->'values' else '{}'::jsonb end,
  'config',jsonb_build_object('category',p.category_id,'capabilities','[]'::jsonb,'fields',fields));
end $$;

create function public.decpro_save_public_services(p_provider uuid,p_offerings jsonb,p_details jsonb,p_category text) returns void
language plpgsql security definer set search_path='' as $$ declare p public.provider_profiles;item jsonb;items jsonb='[]';fields jsonb;begin
 if not public.decpro_manage_provider(p_provider) then raise exception 'Provider access denied' using errcode='42501';end if;
 select * into p from public.provider_profiles where id=p_provider for update;
 if p.category_id is distinct from p_category then raise exception 'Provider category changed; reload public services' using errcode='23514';end if;
 if p_offerings is null or jsonb_typeof(p_offerings)<>'array' or octet_length(p_offerings::text)>16384 or jsonb_array_length(p_offerings)>12 then raise exception 'Invalid public offerings' using errcode='23514';end if;
 for item in select value from jsonb_array_elements(p_offerings) loop
  if jsonb_typeof(item)<>'object' or jsonb_typeof(item->'name') is distinct from 'string'
   or length(trim(item->>'name')) not between 1 and 100
   or coalesce(item->>'kind','') not in ('service','package')
   or (item ? 'description' and jsonb_typeof(item->'description') is distinct from 'string') or length(coalesce(item->>'description',''))>1000 then
   raise exception 'Invalid public offering' using errcode='23514';end if;
  if item ? 'price' and item->'price'<>'null'::jsonb then
   if jsonb_typeof(item->'price')<>'number' or (item->>'price')::numeric<0 or (item->>'price')::numeric>100000000 or (item->>'price')::numeric<>round((item->>'price')::numeric,2) then
    raise exception 'Invalid optional price' using errcode='23514';end if;
  end if;
  items=items||jsonb_build_array(jsonb_build_object('name',trim(item->>'name'),'kind',item->>'kind','description',trim(coalesce(item->>'description','')),'price',coalesce(item->'price','null')));
 end loop;
 perform public.decpro_validate_category_details(p.category_id,p_details);
 select c.fields into fields from public.provider_category_capabilities c where category_id=p.category_id;
 fields=coalesce(fields,'[{"key":"detail_1","label":"Serviço","type":"text"},{"key":"detail_2","label":"Escopo","type":"textarea"},{"key":"detail_3","label":"Entrega","type":"date"}]');
 update public.provider_profiles set public_offerings=items,public_service_details=jsonb_build_object('category',p.category_id,'fields',fields,'values',p_details) where id=p.id;
end $$;

-- Preserve the exact existing public composition and single quota check.
-- Copy only this known entry point; never rewrite unrelated functions.
do $$ declare definition text;begin
 definition=pg_get_functiondef('public.decpro_public_profile(text,integer)'::regprocedure);
 execute replace(definition,'FUNCTION public.decpro_public_profile(', 'FUNCTION decpro_private.profile_without_public_services(');
end $$;
create or replace function public.decpro_public_profile(p_slug text,p_page integer default 1) returns jsonb
language plpgsql volatile security definer set search_path='' as $$ declare dto jsonb;extra jsonb;begin
 dto=decpro_private.profile_without_public_services(p_slug,p_page);
 if dto is null or coalesce((dto->>'is_demo')::boolean,false) then return dto;end if;
 select jsonb_build_object('offerings',p.public_offerings,'quote_enabled',p.organization_id is not null,
  'service_details',case when p.public_service_details->>'category'=p.category_id then p.public_service_details->'values' else '{}'::jsonb end,
  'service_fields',case when p.public_service_details->>'category'=p.category_id then p.public_service_details->'fields' else '[]'::jsonb end)
 into extra from public.provider_profiles p where p.id=(dto->>'id')::uuid and p.public_discovery and public.decpro_visible_provider(p.id);
 return case when extra is not null then dto||extra end;
end $$;
revoke all on function decpro_private.profile_without_public_services(text,integer),public.decpro_provider_public_services(uuid),public.decpro_save_public_services(uuid,jsonb,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.decpro_provider_public_services(uuid),public.decpro_save_public_services(uuid,jsonb,jsonb,text) to authenticated;
notify pgrst,'reload schema';
commit;
