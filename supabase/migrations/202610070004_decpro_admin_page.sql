-- Bound the response of the existing admin contract without rewriting its joins.
begin;
create function public.decpro_admin_organizations_page(p_page integer default 1)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare records jsonb; items jsonb; begin
 if auth.uid() is null or not exists(select 1 from public.platform_admins where user_id=auth.uid()) then raise exception 'Unauthorized'; end if;
 select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) into records from public.admin_list_organizations() r;
 -- Accommodate an existing set-returning contract or a scalar JSON array.
 if jsonb_array_length(records)=1 and jsonb_typeof(records->0)='array' then records=records->0; end if;
 if jsonb_array_length(records)=1 and jsonb_typeof(records->0->'admin_list_organizations')='array' then records=records->0->'admin_list_organizations'; end if;
 select coalesce(jsonb_agg(value),'[]'::jsonb) into items from (
  select value from jsonb_array_elements(records)
  order by coalesce(value->>'organization_created_at',value->>'created_at') desc,coalesce(value->>'organization_id',value->>'id')
  limit 50 offset (greatest(1,least(coalesce(p_page,1),100000))-1)*50
 ) page;
 return jsonb_build_object('total',jsonb_array_length(records),'rows',items);
end $$;
revoke all on function public.decpro_admin_organizations_page(integer) from public,anon;
grant execute on function public.decpro_admin_organizations_page(integer) to authenticated;
commit;
