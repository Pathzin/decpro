-- Clients plan their own event without a provider.
-- 1. The budget becomes optional in the client profile.
-- 2. A single system organization hosts personal events. Each client gets one
--    client row there (linked_user_id), so the existing planning rules already
--    give that client — and only that client — access to their event: guests,
--    site, gift registry, checklist. No member belongs to this organization;
--    direct writes stay blocked by RLS and happen only through the functions
--    below.
begin;

alter table public.client_profiles alter column budget drop not null;

insert into public.organizations(id,name,status) values('ffffffff-ffff-4fff-8fff-0000000e7e17','Romam · Eventos pessoais','active') on conflict(id) do nothing;

create function public.decpro_personal_organization() returns uuid language sql immutable set search_path='' as $$ select 'ffffffff-ffff-4fff-8fff-0000000e7e17'::uuid $$;

-- Personal events have no provider calendar: the tenant check of the
-- availability lock does not apply to them. Everything else is unchanged.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_availability_lock()'::regprocedure;
 body=replace(original,'declare pid uuid;begin','declare pid uuid;begin
 if tg_table_name=''events'' and (case when tg_op=''DELETE'' then old.organization_id else new.organization_id end)=public.decpro_personal_organization() then return case when tg_op=''DELETE'' then old else new end;end if;');
 if body=original then raise exception 'Personal event availability exemption failed';end if;
 execute format('create or replace function public.decpro_availability_lock() returns trigger language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;

create function public.decpro_client_personal_event() returns uuid language sql stable security definer set search_path='' as $$
 select e.id from public.events e join public.clients c on c.organization_id=e.organization_id and c.id=e.client_id
 where e.organization_id=public.decpro_personal_organization() and c.linked_user_id=auth.uid() and not e.is_draft and e.status<>'cancelado' order by e.created_at desc limit 1;
$$;

-- Creates the caller's personal event (or updates it when p_event is given).
create function public.decpro_client_save_event(p_event uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$ declare cp public.client_profiles;cid uuid;eid uuid;sys uuid=public.decpro_personal_organization();
 kind text;day date;guests integer;budget numeric;v_city text;v_state text;title text;begin
 if not public.decpro_is_client() then raise exception 'Client required' using errcode='42501';end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>4000 then raise exception 'Invalid event' using errcode='23514';end if;
 select * into cp from public.client_profiles where user_id=auth.uid();
 if cp.user_id is null then raise exception 'Client profile required' using errcode='42501';end if;
 kind=coalesce(nullif(trim(p_data->>'event_type'),''),cp.event_type,'Evento');
 day=coalesce(nullif(p_data->>'event_date','')::date,cp.event_date);
 guests=coalesce(nullif(p_data->>'guests','')::integer,cp.guests);
 budget=nullif(p_data->>'budget','')::numeric;
 v_city=coalesce(nullif(trim(p_data->>'city'),''),cp.city);v_state=upper(coalesce(nullif(trim(p_data->>'state'),''),cp.state));
 title=coalesce(nullif(trim(p_data->>'name'),''),kind||' de '||split_part(cp.full_name,' ',1));
 if day is null then raise exception 'Event date required' using errcode='23514';end if;
 if length(kind)>80 or length(title)>200 or (guests is not null and (guests<0 or guests>100000)) or (budget is not null and (budget<0 or budget>999999999999)) or v_state!~'^[A-Z]{2}$' or length(v_city) not between 2 and 100 then raise exception 'Invalid event' using errcode='23514';end if;
 if p_event is not null then
  update public.events e set name=title,event_type=kind,event_date=day,guest_count=guests,expected_budget=budget,city=v_city,state=v_state,venue=coalesce(nullif(trim(p_data->>'venue'),''),e.venue),updated_at=now()
  from public.clients c where e.id=p_event and e.organization_id=sys and c.organization_id=sys and c.id=e.client_id and c.linked_user_id=auth.uid() returning e.id into eid;
  if eid is null then raise exception 'Foreign event' using errcode='42501';end if;
  return eid;
 end if;
 perform 1 from public.client_profiles where user_id=auth.uid() for update;
 if (select count(*) from public.events e join public.clients c on c.organization_id=e.organization_id and c.id=e.client_id where e.organization_id=sys and c.linked_user_id=auth.uid()) >= 5 then raise exception 'Personal event limit reached' using errcode='23514';end if;
 select id into cid from public.clients where organization_id=sys and linked_user_id=auth.uid();
 if cid is null then insert into public.clients(organization_id,full_name,phone,email,city,state,linked_user_id) select sys,cp.full_name,cp.phone,u.email,cp.city,cp.state,auth.uid() from auth.users u where u.id=auth.uid() returning id into cid;end if;
 insert into public.events(organization_id,client_id,name,principal_name,event_type,event_date,venue,city,state,guest_count,expected_budget,client_source)
 values(sys,cid,title,cp.full_name,kind,day,coalesce(nullif(trim(p_data->>'venue'),''),'A definir'),v_city,v_state,guests,budget,null) returning id into eid;
 -- The automatic lead lands in the system organization, which has no members,
 -- so no sales pipeline ever shows it.
 return eid;
end $$;

revoke all on function public.decpro_personal_organization(),public.decpro_client_personal_event(),public.decpro_client_save_event(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.decpro_personal_organization(),public.decpro_client_personal_event(),public.decpro_client_save_event(uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
