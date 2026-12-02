-- Lets the client edit where and when their own event happens: place name
-- (venue), full address and start time. The invitation page already reads
-- events.venue/address/event_time, so guests see the place right away.
begin;

create or replace function public.decpro_client_save_event(p_event uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$ declare cp public.client_profiles;cid uuid;eid uuid;sys uuid=public.decpro_personal_organization();
 kind text;day date;guests integer;budget numeric;v_city text;v_state text;title text;v_venue text;v_address text;v_time time;begin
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
 v_venue=nullif(trim(p_data->>'venue'),'');v_address=nullif(trim(p_data->>'address'),'');v_time=nullif(p_data->>'event_time','')::time;
 -- An edit without event_date keeps the event's own date, even if the profile has none.
 if day is null and (p_event is null or p_data ? 'event_date') then raise exception 'Event date required' using errcode='23514';end if;
 if length(kind)>80 or length(title)>200 or length(v_venue)>200 or length(v_address)>300 or (guests is not null and (guests<0 or guests>100000)) or (budget is not null and (budget<0 or budget>999999999999)) or v_state!~'^[A-Z]{2}$' or length(v_city) not between 2 and 100 then raise exception 'Invalid event' using errcode='23514';end if;
 if p_event is not null then
  -- Absent keys keep the current value (before, an edit reset budget and guests).
  -- A present empty address/time clears it.
  update public.events e set name=case when p_data ? 'name' then title else e.name end,
   event_type=case when p_data ? 'event_type' then kind else e.event_type end,event_date=case when p_data ? 'event_date' then day else e.event_date end,
   guest_count=case when p_data ? 'guests' then guests else e.guest_count end,expected_budget=case when p_data ? 'budget' then budget else e.expected_budget end,
   city=case when p_data ? 'city' then v_city else e.city end,state=case when p_data ? 'state' then v_state else e.state end,
   venue=case when p_data ? 'venue' then coalesce(v_venue,'A definir') else e.venue end,
   address=case when p_data ? 'address' then v_address else e.address end,
   event_time=case when p_data ? 'event_time' then v_time else e.event_time end,updated_at=now()
  from public.clients c where e.id=p_event and e.organization_id=sys and c.organization_id=sys and c.id=e.client_id and c.linked_user_id=auth.uid() returning e.id into eid;
  if eid is null then raise exception 'Foreign event' using errcode='42501';end if;
  return eid;
 end if;
 perform 1 from public.client_profiles where user_id=auth.uid() for update;
 if (select count(*) from public.events e join public.clients c on c.organization_id=e.organization_id and c.id=e.client_id where e.organization_id=sys and c.linked_user_id=auth.uid()) >= 5 then raise exception 'Personal event limit reached' using errcode='23514';end if;
 select id into cid from public.clients where organization_id=sys and linked_user_id=auth.uid();
 if cid is null then insert into public.clients(organization_id,full_name,phone,email,city,state,linked_user_id) select sys,cp.full_name,cp.phone,u.email,cp.city,cp.state,auth.uid() from auth.users u where u.id=auth.uid() returning id into cid;end if;
 insert into public.events(organization_id,client_id,name,principal_name,event_type,event_date,event_time,venue,address,city,state,guest_count,expected_budget,client_source)
 values(sys,cid,title,cp.full_name,kind,day,v_time,coalesce(v_venue,'A definir'),v_address,v_city,v_state,guests,budget,null) returning id into eid;
 -- The automatic lead lands in the system organization, which has no members,
 -- so no sales pipeline ever shows it.
 return eid;
end $$;

-- Read side for the "Local e horário" form (clients cannot select events directly).
create or replace function public.decpro_client_event_place(p_event uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',e.name,'event_date',e.event_date,'event_time',to_char(e.event_time,'HH24:MI'),'venue',nullif(e.venue,'A definir'),'address',e.address,'city',e.city,'state',e.state)
 from public.events e join public.clients c on c.id=e.client_id and c.organization_id=e.organization_id
 where e.id=p_event and e.organization_id=public.decpro_personal_organization() and c.linked_user_id=auth.uid() $$;

revoke all on function public.decpro_client_save_event(uuid,jsonb),public.decpro_client_event_place(uuid) from public,anon,authenticated;
grant execute on function public.decpro_client_save_event(uuid,jsonb),public.decpro_client_event_place(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
