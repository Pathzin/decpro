-- Manual application after 202610140001. No remote application or data deletion.
-- Inactive workspace profiles can receive images before their presentation is
-- complete. Unknown personal names and locations stay NULL, never invented.
begin;
alter table public.provider_profiles alter column professional_name drop not null,
 alter column category_id drop not null,alter column city drop not null,alter column state drop not null;
alter table public.provider_profiles add constraint provider_published_presentation_required
 check(not active or (professional_name is not null and category_id is not null and city is not null and state is not null));

create function public.decpro_ensure_workspace_provider(p_organization uuid) returns uuid
language plpgsql security definer set search_path='' as $$ declare pid uuid;begin
 if auth.uid() is null or not public.decpro_can_operate(p_organization) then
  raise exception 'Workspace provider access denied' using errcode='42501';end if;
 -- The same organization lock is also taken by the existing first-save RPC.
 perform 1 from public.organizations where id=p_organization for update;
 select id into pid from public.provider_profiles where organization_id=p_organization;
 if pid is not null then return pid;end if;
 insert into public.provider_profiles(organization_id,category_id,professional_name,company_name,city,state,active)
 select o.id,null,case when length(trim(p.full_name)) between 2 and 150
 and p.full_name ~ '^[[:alpha:]][[:alpha:][:space:]’''-]*$' then trim(p.full_name) end,o.name,null,null,false
 from public.organizations o left join public.profiles p on p.id=auth.uid() where o.id=p_organization
 returning id into pid;
 return pid;
end $$;
revoke all on function public.decpro_ensure_workspace_provider(uuid) from public,anon,authenticated,service_role;
grant execute on function public.decpro_ensure_workspace_provider(uuid) to authenticated;

-- Serialize creation through both entry points; retain every existing guard,
-- field validation, signature and update behavior of the established save RPC.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_save_provider(jsonb,uuid,uuid)'::regprocedure;
 body=replace(original,'  select id into pid from public.provider_profiles where organization_id=p_organization;',
 '  perform 1 from public.organizations where id=p_organization for update;
  select id into pid from public.provider_profiles where organization_id=p_organization;');
 if body=original then raise exception 'Provider creation lock extension failed';end if;
 execute format('create or replace function public.decpro_save_provider(p_data jsonb,p_organization uuid default null,p_id uuid default null) returns uuid language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
notify pgrst,'reload schema';
commit;
