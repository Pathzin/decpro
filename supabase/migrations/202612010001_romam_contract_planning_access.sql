-- A provider with a confirmed contract can organize the client's own event:
-- checklist and day schedule always; guests and tables only after the client
-- shares them on that contract (off by default); the gift list read-only.
begin;

alter table public.client_contracts add column if not exists share_planning boolean not null default false;
comment on column public.client_contracts.share_planning is 'Client allows this contracted provider to see and organize guests and tables, and to see the gift list, of the client''s own event.';

-- True when the caller manages a provider with a confirmed contract with the
-- owner of this personal (client-created) event.
create or replace function public.decpro_planning_contracted(p_event uuid,p_private boolean default false) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(
  select 1 from public.events e
  join public.clients c on c.id=e.client_id and c.organization_id=e.organization_id
  join public.client_contracts k on k.client_id=c.linked_user_id
  where e.id=p_event and e.organization_id=public.decpro_personal_organization() and not e.is_draft and e.status<>'cancelado'
   and k.status in ('confirmed','completed','breached') and (not p_private or k.share_planning)
   and public.decpro_manage_provider(k.provider_id));
$$;

-- Same rule as before plus the contracted provider.
create or replace function public.decpro_planning_event_access(p_event uuid,p_private boolean default false) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (public.decpro_planning_staff(p_event) or public.decpro_planning_client(p_event) or public.decpro_planning_contracted(p_event,p_private) or (not p_private and
 (exists(select 1 from public.event_tasks t where t.event_id=p_event and public.decpro_planning_task_access(t.id)) or
 exists(select 1 from public.event_day_schedule s where s.event_id=p_event and public.decpro_planning_day_access(s.id)))));
$$;

-- Gifts stay under the client's control: contracted providers only read them.
create or replace function public.decpro_planning_gift_editor(p_event uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.decpro_planning_staff(p_event) or public.decpro_planning_client(p_event);
$$;

create or replace function public.decpro_save_event_gift(p_event uuid,p_id uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$ declare s public.event_sites;old_image text;new_image text;result uuid;begin
 if not public.decpro_planning_event_access(p_event,true) or not public.decpro_planning_gift_editor(p_event) then raise exception 'Site manager required' using errcode='42501';end if;
 select * into s from public.event_sites where event_id=p_event for update;
 if s.id is null then raise exception 'Site required' using errcode='23514';end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>4000 then raise exception 'Invalid gift' using errcode='23514';end if;
 new_image=nullif(p_data->>'image_path','');
 if new_image is not null and new_image not like s.organization_id::text||'/'||s.id::text||'/%' then raise exception 'Foreign image' using errcode='42501';end if;
 if p_id is null then
  if (select count(*) from public.event_gifts where site_id=s.id)>=200 then raise exception 'Gift limit reached' using errcode='23514';end if;
  insert into public.event_gifts(site_id,title,description,store_url,image_path,price,quantity,position)
  values(s.id,trim(p_data->>'title'),nullif(trim(p_data->>'description'),''),nullif(trim(p_data->>'store_url'),''),new_image,nullif(p_data->>'price','')::numeric,coalesce(nullif(p_data->>'quantity','')::integer,1),coalesce(nullif(p_data->>'position','')::integer,0))
  returning id into result;
 else
  select image_path into old_image from public.event_gifts where id=p_id and site_id=s.id for update;
  if not found then raise exception 'Foreign gift' using errcode='42501';end if;
  -- Quantity never drops below the units guests already reserved.
  if coalesce(nullif(p_data->>'quantity','')::integer,1)<(select count(*) from decpro_private.event_gift_reservations where gift_id=p_id) then raise exception 'Quantity below reservations' using errcode='23514';end if;
  update public.event_gifts set title=trim(p_data->>'title'),description=nullif(trim(p_data->>'description'),''),store_url=nullif(trim(p_data->>'store_url'),''),
   image_path=case when new_image is not null then new_image when coalesce((p_data->>'remove_image')::boolean,false) then null else image_path end,
   price=nullif(p_data->>'price','')::numeric,quantity=coalesce(nullif(p_data->>'quantity','')::integer,1),position=coalesce(nullif(p_data->>'position','')::integer,position),updated_at=now()
  where id=p_id returning id into result;
  if not (new_image is not null or coalesce((p_data->>'remove_image')::boolean,false)) then old_image=null;end if;
 end if;
 perform public.decpro_planning_audit(p_event,'gift_saved');
 return jsonb_build_object('id',result,'removed_image',old_image);
end $$;

create or replace function public.decpro_delete_event_gift(p_event uuid,p_id uuid) returns text language plpgsql security definer set search_path='' as $$ declare removed text;begin
 if not public.decpro_planning_event_access(p_event,true) or not public.decpro_planning_gift_editor(p_event) then raise exception 'Site manager required' using errcode='42501';end if;
 delete from public.event_gifts g using public.event_sites s where g.id=p_id and s.id=g.site_id and s.event_id=p_event returning g.image_path into removed;
 if not found then raise exception 'Foreign gift' using errcode='42501';end if;
 perform public.decpro_planning_audit(p_event,'gift_deleted');
 return removed;
end $$;

-- The client turns sharing of guests, tables and gifts on or off per contract.
create or replace function public.decpro_client_share_planning(p_contract uuid,p_share boolean) returns void
language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_is_client() or p_share is null then raise exception 'Client required' using errcode='42501';end if;
 update public.client_contracts set share_planning=p_share where id=p_contract and client_id=auth.uid();
 if not found then raise exception 'Contract required' using errcode='42501';end if;
end $$;

revoke all on function public.decpro_planning_contracted(uuid,boolean),public.decpro_planning_gift_editor(uuid),public.decpro_client_share_planning(uuid,boolean) from public,anon;
grant execute on function public.decpro_planning_contracted(uuid,boolean),public.decpro_planning_gift_editor(uuid),public.decpro_client_share_planning(uuid,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
