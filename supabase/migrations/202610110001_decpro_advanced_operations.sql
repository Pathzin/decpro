-- 4A: extend the existing inventory and reservation ledger. Apply after Phase 3.
begin;
alter table public.inventory_items add column internal_code text,add column scan_id uuid not null default gen_random_uuid(),
 add column warehouse text check(length(warehouse)<=200),add column sector text check(length(sector)<=200),add column aisle text check(length(aisle)<=200),add column shelf text check(length(shelf)<=200),add column acquisition_cost numeric(14,2) check(acquisition_cost>=0 and acquisition_cost::text not in ('NaN','Infinity','-Infinity')),add column operational_notes text check(length(operational_notes)<=2000);
update public.inventory_items set internal_code='ACV-'||upper(substr(replace(id::text,'-',''),1,12));
alter table public.inventory_items alter column internal_code set not null;
create unique index operations_item_code on public.inventory_items(organization_id,internal_code);
create unique index operations_item_scan on public.inventory_items(scan_id);
alter table public.inventory_reservations add column progress jsonb not null default '{}',add column checked_at timestamptz;
create table public.inventory_incidents (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,inventory_item_id uuid not null,event_id uuid,
 quantity integer not null check(quantity>0),state text not null default 'damaged' check(state in ('damaged','maintenance','written_off','restored')),
 description text not null check(length(trim(description)) between 1 and 2000),severity text not null check(severity in ('low','medium','high')),image_path text,
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 foreign key(organization_id,inventory_item_id) references public.inventory_items(organization_id,id),foreign key(organization_id,event_id) references public.events(organization_id,id)
);
create index operations_incident_item on public.inventory_incidents(inventory_item_id,state);
create table public.inventory_movements (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,inventory_item_id uuid not null,event_id uuid,reservation_id uuid,incident_id uuid,
 actor_id uuid not null references auth.users(id),action text not null,quantity integer not null check(quantity>0),operation_key uuid not null,
 details jsonb not null default '{}',created_at timestamptz not null default clock_timestamp(),unique(organization_id,operation_key),
 foreign key(organization_id,inventory_item_id) references public.inventory_items(organization_id,id),foreign key(organization_id,event_id) references public.events(organization_id,id)
);
create index operations_movement_page on public.inventory_movements(organization_id,event_id,created_at desc,id);
create index operations_loaded_date on public.inventory_movements(reservation_id,created_at) where action='loaded';
create table public.event_crew (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,event_id uuid not null,member_id uuid references auth.users(id),
 name text not null check(length(trim(name)) between 1 and 200),role text not null check(length(role) between 1 and 100),phone text check(length(phone)<=30),
 starts_at timestamptz,responsibility text check(length(responsibility)<=2000),unique(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id)
);
create table public.operation_vehicles (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),identification text not null check(length(trim(identification)) between 1 and 100),
 plate text check(length(plate)<=15),vehicle_type text check(length(vehicle_type)<=100),notes text check(length(notes)<=1000),unique(organization_id,id)
);
create table public.event_loads (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,event_id uuid not null,vehicle_id uuid,crew_id uuid,
 name text not null check(length(trim(name)) between 1 and 100),departure_at timestamptz,arrival_at timestamptz,origin text check(length(origin)<=500),destination text check(length(destination)<=500),
 status text not null default 'picking' check(status in ('picking','loaded','in_transit','delivered','returning','returned','checked')),unique(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id),foreign key(organization_id,vehicle_id) references public.operation_vehicles(organization_id,id),
 foreign key(organization_id,crew_id) references public.event_crew(organization_id,id)
);
create table public.event_load_items (
 load_id uuid not null references public.event_loads(id),reservation_id uuid not null references public.inventory_reservations(id),quantity integer not null check(quantity>0),primary key(load_id,reservation_id)
);
create function public.decpro_inventory_unavailable(p_item uuid) returns integer language sql volatile security definer set search_path='' as $$
 select coalesce(sum(quantity),0)::integer from public.inventory_incidents where inventory_item_id=p_item and state<>'restored';
$$;
-- Preserve the existing sweep line, but release checked reservations and retain
-- overdue physical stock until it has returned. All writers use the same lock.
create or replace function public.decpro_reservation_peak(p_item uuid,p_except uuid default null,p_start date default null,p_end date default null)
returns integer language sql volatile security definer set search_path='' as $$
 with reservations as(select r.*,case when coalesce((progress->>'loaded')::integer,0)>coalesce((progress->>'returned')::integer,0) then 'infinity'::date else end_date end as until_date,
 case when coalesce((progress->>'loaded')::integer,0)>coalesce((progress->>'returned')::integer,0) then least(start_date,coalesce((select (min(created_at) at time zone 'America/Sao_Paulo')::date from public.inventory_movements m where m.reservation_id=r.id and m.action='loaded'),(now() at time zone 'America/Sao_Paulo')::date)) else start_date end as from_date
 from public.inventory_reservations r where inventory_item_id=p_item and id is distinct from p_except and checked_at is null),
 points as(select greatest(from_date,coalesce(p_start,from_date)) d,quantity delta from reservations where (p_start is null or until_date>=p_start) and (p_end is null or from_date<=p_end)
 union all select least(until_date,coalesce(p_end,until_date))+1,-quantity from reservations where (p_start is null or until_date>=p_start) and (p_end is null or from_date<=p_end)),
 grouped as(select d,sum(delta) delta from points group by d),running as(select sum(delta) over(order by d) used from grouped) select coalesce(max(used),0)::integer from running;
$$;
create or replace function public.decpro_check_reservation() returns trigger language plpgsql security definer set search_path='' as $$
declare capacity integer;item_status text;candidate public.inventory_reservations;begin
 candidate=case when tg_op='DELETE' then old else new end;
 if auth.uid() is not null and not public.decpro_can_operate(candidate.organization_id) then raise exception 'Tenant access denied' using errcode='42501';end if;
 if tg_op='UPDATE' and (new.organization_id<>old.organization_id or new.inventory_item_id<>old.inventory_item_id or new.event_id<>old.event_id) then raise exception 'Reservation identity cannot change' using errcode='23514';end if;
 perform pg_advisory_xact_lock(hashtextextended(candidate.inventory_item_id::text,0));
 if tg_op='DELETE' then if old.progress<>'{}'::jsonb then raise exception 'Physical history cannot be deleted' using errcode='42501';end if;return old;end if;
 select total_quantity-public.decpro_inventory_unavailable(id),status into capacity,item_status from public.inventory_items where id=new.inventory_item_id and organization_id=new.organization_id;
 if capacity is null or item_status<>'ativo' then raise exception 'Item unavailable' using errcode='23514';end if;
 if tg_op='UPDATE' and new.quantity<old.quantity and old.progress<>'{}'::jsonb then raise exception 'Physical reservation cannot shrink' using errcode='23514';end if;
 if new.checked_at is null and public.decpro_reservation_peak(new.inventory_item_id,new.id,case when coalesce((new.progress->>'loaded')::integer,0)>coalesce((new.progress->>'returned')::integer,0) then least(new.start_date,(now() at time zone 'America/Sao_Paulo')::date) else new.start_date end,case when coalesce((new.progress->>'loaded')::integer,0)>coalesce((new.progress->>'returned')::integer,0) then 'infinity'::date else new.end_date end)+new.quantity>capacity then
 -- A recorded damage must not prevent the remaining stock from returning.
 if tg_op='INSERT' or new.quantity<>old.quantity or new.start_date<>old.start_date or new.end_date<>old.end_date or coalesce((new.progress->>'loaded')::integer,0)>coalesce((old.progress->>'loaded')::integer,0) then raise exception 'Insufficient inventory capacity' using errcode='P0001';end if;
 end if;return new;
end $$;
create or replace function public.decpro_check_inventory_capacity() returns trigger language plpgsql security definer set search_path='' as $$ begin
 perform pg_advisory_xact_lock(hashtextextended(new.id::text,0));
 if new.total_quantity<public.decpro_inventory_unavailable(new.id)+public.decpro_reservation_peak(new.id) then raise exception 'Quantity below existing reservations' using errcode='P0001';end if;return new;
end $$;
create function public.decpro_operation_identity_guard() returns trigger language plpgsql set search_path='' as $$ begin
 if tg_table_name='inventory_items' then
 if tg_op='INSERT' then new.internal_code=coalesce(nullif(trim(new.internal_code),''),'ACV-'||upper(substr(replace(new.id::text,'-',''),1,12)));
 elsif new.internal_code<>old.internal_code or new.scan_id<>old.scan_id then raise exception 'Stable inventory identifier required' using errcode='23514';end if;
 if new.internal_code !~ '^[A-Z0-9-]{3,40}$' or length(coalesce(new.operational_notes,''))>2000 then raise exception 'Invalid inventory code' using errcode='23514';end if;
 elsif current_user<>pg_get_userbyid((select relowner from pg_class where oid='public.inventory_reservations'::regclass)) then
 if (tg_op='INSERT' and (new.progress<>'{}'::jsonb or new.checked_at is not null)) or (tg_op='UPDATE' and (new.progress is distinct from old.progress or new.checked_at is distinct from old.checked_at)) then raise exception 'Use operation actions' using errcode='42501';end if;
 end if;return new;
end $$;
create trigger operations_item_identity before insert or update on public.inventory_items for each row execute function public.decpro_operation_identity_guard();
create trigger operations_reservation_identity before insert or update on public.inventory_reservations for each row execute function public.decpro_operation_identity_guard();
create function public.decpro_move_inventory(p_reservation uuid,p_action text,p_quantity integer,p_key uuid) returns void language plpgsql security definer set search_path='' as $$
declare r public.inventory_reservations;parent text;limit_quantity integer;done integer;begin
 select * into r from public.inventory_reservations where id=p_reservation;
 if r.id is null or not public.decpro_can_operate(r.organization_id) then raise exception 'Tenant access denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(r.inventory_item_id::text,0));select * into r from public.inventory_reservations where id=p_reservation for update;
 if p_key is null or p_quantity is null or p_quantity<=0 then raise exception 'Invalid movement' using errcode='23514';end if;
 if exists(select 1 from public.inventory_movements where organization_id=r.organization_id and operation_key=p_key) then return;end if;
 parent=case p_action when 'picking' then 'reserved' when 'picked' then 'picking' when 'loaded' then 'picked' when 'in_transit' then 'loaded' when 'delivered' then 'in_transit' when 'assembled' then 'delivered' when 'in_use' then 'assembled' when 'disassembling' then 'in_use' when 'returning' then 'disassembling' when 'returned' then 'returning' when 'checked' then 'returned' end;
 if parent is null or r.checked_at is not null then raise exception 'Invalid operation stage' using errcode='23514';end if;
 limit_quantity=case when parent='reserved' then r.quantity else coalesce((r.progress->>parent)::integer,0) end;done=coalesce((r.progress->>p_action)::integer,0);
 if done+p_quantity>limit_quantity then raise exception 'Movement exceeds previous stage' using errcode='23514';end if;
 update public.inventory_reservations set progress=jsonb_set(progress,array[p_action],to_jsonb(done+p_quantity)),checked_at=case when p_action='checked' and done+p_quantity=quantity then now() else checked_at end where id=r.id;
 insert into public.inventory_movements(organization_id,inventory_item_id,event_id,reservation_id,actor_id,action,quantity,operation_key) values(r.organization_id,r.inventory_item_id,r.event_id,r.id,auth.uid(),p_action,p_quantity,p_key);
end $$;
create function public.decpro_inventory_incident(p_item uuid,p_quantity integer,p_description text,p_severity text,p_event uuid,p_key uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare i public.inventory_items;result uuid;begin
 select * into i from public.inventory_items where id=p_item;if i.id is null or not public.decpro_can_operate(i.organization_id) then raise exception 'Tenant access denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(i.id::text,0));select * into i from public.inventory_items where id=p_item;
 select incident_id into result from public.inventory_movements where organization_id=i.organization_id and operation_key=p_key;if result is not null then return result;end if;
 if p_key is null or p_quantity is null or p_quantity<=0 or p_quantity>i.total_quantity-public.decpro_inventory_unavailable(i.id) or (p_event is not null and not exists(select 1 from public.events where id=p_event and organization_id=i.organization_id)) then raise exception 'Invalid incident quantity or event' using errcode='23514';end if;
 insert into public.inventory_incidents(organization_id,inventory_item_id,event_id,quantity,description,severity,created_by) values(i.organization_id,i.id,p_event,p_quantity,p_description,p_severity,auth.uid()) returning id into result;
 insert into public.inventory_movements(organization_id,inventory_item_id,event_id,incident_id,actor_id,action,quantity,operation_key) values(i.organization_id,i.id,p_event,result,auth.uid(),'damaged',p_quantity,p_key);return result;
end $$;
create function public.decpro_resolve_inventory_incident(p_incident uuid,p_state text,p_key uuid) returns void language plpgsql security definer set search_path='' as $$
declare i public.inventory_incidents;begin
 select * into i from public.inventory_incidents where id=p_incident;if i.id is null or not public.decpro_can_operate(i.organization_id) then raise exception 'Tenant access denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(i.inventory_item_id::text,0));select * into i from public.inventory_incidents where id=p_incident for update;
 if p_key is null then raise exception 'Operation key required';end if;if exists(select 1 from public.inventory_movements where organization_id=i.organization_id and operation_key=p_key) then return;end if;
 if i.state in ('restored','written_off') or p_state not in ('maintenance','restored','written_off') or p_state=i.state then raise exception 'Invalid incident transition' using errcode='23514';end if;
 update public.inventory_incidents set state=p_state,updated_at=now() where id=i.id;
 insert into public.inventory_movements(organization_id,inventory_item_id,event_id,incident_id,actor_id,action,quantity,operation_key) values(i.organization_id,i.inventory_item_id,i.event_id,i.id,auth.uid(),p_state,i.quantity,p_key);
end $$;
create function public.decpro_operation_save(p_org uuid,p_event uuid,p_kind text,p_data jsonb,p_id uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;d date;s record;offset_days integer;at_local timestamp;begin
 if not public.decpro_can_operate(p_org) or (p_kind<>'vehicle' and not exists(select 1 from public.events where id=p_event and organization_id=p_org and not is_draft)) then raise exception 'Tenant access denied' using errcode='42501';end if;
 if p_data is null or octet_length(p_data::text)>8192 then raise exception 'Invalid operation data';end if;
 if p_kind='crew' then
 if nullif(p_data->>'member_id','') is not null and not exists(select 1 from public.organization_members where organization_id=p_org and user_id=(p_data->>'member_id')::uuid) then raise exception 'Foreign crew member' using errcode='42501';end if;
 insert into public.event_crew(id,organization_id,event_id,member_id,name,role,phone,starts_at,responsibility) values(coalesce(p_id,gen_random_uuid()),p_org,p_event,nullif(p_data->>'member_id','')::uuid,p_data->>'name',p_data->>'role',p_data->>'phone',(nullif(p_data->>'starts_at','')::timestamp at time zone 'America/Sao_Paulo'),p_data->>'responsibility')
 on conflict(id) do update set name=excluded.name,role=excluded.role,phone=excluded.phone,starts_at=excluded.starts_at,responsibility=excluded.responsibility,member_id=excluded.member_id where event_crew.organization_id=p_org and event_crew.event_id=p_event returning id into result;
 elsif p_kind='vehicle' then
 insert into public.operation_vehicles(id,organization_id,identification,plate,vehicle_type,notes) values(coalesce(p_id,gen_random_uuid()),p_org,p_data->>'identification',p_data->>'plate',p_data->>'vehicle_type',p_data->>'notes') on conflict(id) do update set identification=excluded.identification,plate=excluded.plate,vehicle_type=excluded.vehicle_type,notes=excluded.notes where operation_vehicles.organization_id=p_org returning id into result;
 elsif p_kind='load' then
 if nullif(p_data->>'crew_id','') is not null and not exists(select 1 from public.event_crew where id=(p_data->>'crew_id')::uuid and event_id=p_event and organization_id=p_org) then raise exception 'Foreign event crew' using errcode='42501';end if;
 insert into public.event_loads(id,organization_id,event_id,vehicle_id,crew_id,name,departure_at,arrival_at,origin,destination,status) values(coalesce(p_id,gen_random_uuid()),p_org,p_event,nullif(p_data->>'vehicle_id','')::uuid,nullif(p_data->>'crew_id','')::uuid,p_data->>'name',(nullif(p_data->>'departure_at','')::timestamp at time zone 'America/Sao_Paulo'),(nullif(p_data->>'arrival_at','')::timestamp at time zone 'America/Sao_Paulo'),p_data->>'origin',p_data->>'destination',coalesce(nullif(p_data->>'status',''),'picking'))
 on conflict(id) do update set vehicle_id=excluded.vehicle_id,crew_id=excluded.crew_id,name=excluded.name,departure_at=excluded.departure_at,arrival_at=excluded.arrival_at,origin=excluded.origin,destination=excluded.destination,status=excluded.status where event_loads.organization_id=p_org and event_loads.event_id=p_event returning id into result;
 else raise exception 'Invalid operation kind';end if;
 if result is null then raise exception 'Operation access denied' using errcode='42501';end if;
 if p_kind='load' and coalesce((p_data->>'schedule')::boolean,false) then
 select event_date into d from public.events where id=p_event;
 for s in select * from(values('departure_at','Saída da carga'),('arrival_at','Chegada prevista da carga')) v(field,title) loop
 at_local=nullif(p_data->>s.field,'')::timestamp;
 if at_local is null then continue;end if;
 offset_days=at_local::date-d;
 if offset_days not between -1 and 7 then raise exception 'Load schedule must be within the event day range' using errcode='23514';end if;
 insert into public.event_day_schedule(organization_id,event_id,activity,start_time,day_offset,responsible,venue,visibility,template_key)
 values(p_org,p_event,s.title||' — '||left(p_data->>'name',100),at_local::time,offset_days,(select name from public.event_crew where id=nullif(p_data->>'crew_id','')::uuid),case when s.field='departure_at' then p_data->>'origin' else p_data->>'destination' end,'internal','load:'||result||':'||s.field)
 on conflict(event_id,template_key) where template_key is not null do update set activity=excluded.activity,start_time=excluded.start_time,day_offset=excluded.day_offset,responsible=excluded.responsible,venue=excluded.venue,visibility='internal',updated_at=now();
 end loop;
 end if;
 if p_kind='load' and coalesce((p_data->>'task')::boolean,false) then
 insert into public.event_tasks(organization_id,event_id,title,description,visibility,automation_key)
 values(p_org,p_event,'Conferir acervo — '||left(p_data->>'name',100),'Conferir acervo — '||left(p_data->>'name',100),'internal','load:'||result||':check')
 on conflict(event_id,automation_key) where automation_key is not null do nothing;
 end if;
 if p_event is not null then perform public.decpro_planning_audit(p_event,'operation_saved',null,jsonb_build_object('kind',p_kind,'id',result));end if;return result;
end $$;
create function public.decpro_assign_load_item(p_load uuid,p_reservation uuid,p_quantity integer) returns void language plpgsql security definer set search_path='' as $$
declare l public.event_loads;r public.inventory_reservations;begin
 select * into l from public.event_loads where id=p_load;if l.id is null or not public.decpro_can_operate(l.organization_id) then raise exception 'Tenant access denied' using errcode='42501';end if;
 select * into r from public.inventory_reservations where id=p_reservation and organization_id=l.organization_id and event_id=l.event_id for update;
 if r.id is null or p_quantity is null or p_quantity<0 or p_quantity+coalesce((select sum(quantity) from public.event_load_items where reservation_id=r.id and load_id<>l.id),0)>r.quantity then raise exception 'Load quantity exceeds reservation' using errcode='23514';end if;
 if p_quantity=0 then delete from public.event_load_items where load_id=l.id and reservation_id=r.id;else insert into public.event_load_items values(l.id,r.id,p_quantity) on conflict(load_id,reservation_id) do update set quantity=excluded.quantity;end if;
 perform public.decpro_planning_audit(l.event_id,'load_item_assigned',null,jsonb_build_object('load',l.id,'reservation',r.id,'quantity',p_quantity));
end $$;
create function public.decpro_inventory_scan(p_scan uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 select jsonb_build_object('id',id,'code',internal_code,'name',name) into result from public.inventory_items where scan_id=p_scan and public.decpro_can_operate(organization_id);
 if result is null then raise exception 'Item access denied' using errcode='42501';end if;return result;
end $$;
create function public.decpro_operations_page(p_org uuid,p_event uuid default null,p_kind text default 'reservations',p_page integer default 1,p_item uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;offset_rows integer=(greatest(1,least(coalesce(p_page,1),100000))-1)*24;begin
 if not public.decpro_can_operate(p_org) or (p_event is not null and not exists(select 1 from public.events where id=p_event and organization_id=p_org)) then raise exception 'Tenant access denied' using errcode='42501';end if;
 if p_kind='reservations' then
 with filtered as(select r.*,i.name,i.internal_code,i.scan_id,i.total_quantity,public.decpro_inventory_unavailable(i.id) as unavailable from public.inventory_reservations r join public.inventory_items i on i.id=r.inventory_item_id where r.organization_id=p_org and (p_event is null or r.event_id=p_event) and (p_item is null or i.id=p_item)),page as(select * from filtered order by internal_code,id limit 24 offset offset_rows)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]')) into result;
 elsif p_kind='inventory' then
 with filtered as(select i.*,public.decpro_inventory_unavailable(i.id) as unavailable,public.decpro_reservation_peak(i.id,null,current_date,current_date) as reserved,
 (select coalesce(sum(coalesce((progress->>'loaded')::integer,0)-coalesce((progress->>'returned')::integer,0)),0) from public.inventory_reservations where inventory_item_id=i.id and checked_at is null) as in_use,
 (select coalesce(jsonb_object_agg(state,q),'{}') from(select state,sum(quantity) q from public.inventory_incidents where inventory_item_id=i.id group by state) x) as incident_counts
 from public.inventory_items i where organization_id=p_org),page as(select * from filtered order by internal_code,id limit 24 offset offset_rows)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]')) into result;
 elsif p_kind='incidents' then
 with filtered as(select x.*,i.name,i.internal_code from public.inventory_incidents x join public.inventory_items i on i.id=x.inventory_item_id where x.organization_id=p_org and (p_event is null or x.event_id=p_event)),page as(select * from filtered order by created_at desc,id limit 24 offset offset_rows)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]')) into result;
 elsif p_kind='crew' then
 with filtered as(select * from public.event_crew where organization_id=p_org and event_id=p_event),page as(select * from filtered order by name,id limit 24 offset offset_rows) select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]')) into result;
 elsif p_kind='vehicles' then
 with filtered as(select * from public.operation_vehicles where organization_id=p_org),page as(select * from filtered order by identification,id limit 24 offset offset_rows) select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]')) into result;
 elsif p_kind='loads' then
 with filtered as(select l.*,v.identification,v.plate,c.name as responsible,(select count(*) from public.event_load_items where load_id=l.id) as items_total,
 (select coalesce(jsonb_agg(x),'[]') from(select x.reservation_id,x.quantity,i.name from public.event_load_items x join public.inventory_reservations r on r.id=x.reservation_id join public.inventory_items i on i.id=r.inventory_item_id where x.load_id=l.id order by i.name,x.reservation_id limit 24) x) as items
 from public.event_loads l left join public.operation_vehicles v on v.id=l.vehicle_id left join public.event_crew c on c.id=l.crew_id where l.organization_id=p_org and l.event_id=p_event),page as(select * from filtered order by name,id limit 24 offset offset_rows) select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]')) into result;
 elsif p_kind='load_items' then
 with filtered as(select x.reservation_id as id,x.quantity,i.name from public.event_load_items x join public.event_loads l on l.id=x.load_id join public.inventory_reservations r on r.id=x.reservation_id join public.inventory_items i on i.id=r.inventory_item_id where l.organization_id=p_org and l.event_id=p_event and l.id=p_item),page as(select * from filtered order by name,id limit 24 offset offset_rows)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page order by name,id) from page),'[]')) into result;
 elsif p_kind='history' then
 with filtered as(select * from public.inventory_movements where organization_id=p_org and (p_event is null or event_id=p_event)),page as(select * from filtered order by created_at desc,id limit 24 offset offset_rows) select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page) from page),'[]')) into result;
 else raise exception 'Invalid operation view';end if;return result;
end $$;
do $$ declare t text;f record;begin
 foreach t in array array['inventory_incidents','inventory_movements','event_crew','operation_vehicles','event_loads'] loop
 execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select on public.%I to authenticated',t);
 execute format('create policy operations_tenant_read on public.%I for select to authenticated using(public.decpro_can_operate(organization_id))',t);execute format('create trigger operations_quota before insert or update or delete on public.%I for each statement execute function public.decpro_limit_write()',t);
 end loop;
 alter table public.event_load_items enable row level security;revoke all on public.event_load_items from public,anon,authenticated;grant select on public.event_load_items to authenticated;
 create policy operations_load_item_read on public.event_load_items for select to authenticated using(exists(select 1 from public.event_loads where id=load_id and public.decpro_can_operate(organization_id)));
 create trigger operations_quota before insert or update or delete on public.event_load_items for each statement execute function public.decpro_limit_write();
 for f in select p.oid::regprocedure signature,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('decpro_inventory_unavailable','decpro_operation_identity_guard','decpro_move_inventory','decpro_inventory_incident','decpro_resolve_inventory_incident','decpro_operation_save','decpro_assign_load_item','decpro_inventory_scan','decpro_operations_page') loop
 execute format('revoke all on function %s from public,anon,authenticated',f.signature);if f.proname not in ('decpro_inventory_unavailable','decpro_operation_identity_guard') then execute format('grant execute on function %s to authenticated',f.signature);end if;
 end loop;
end $$;
create function public.decpro_attach_incident_image(p_incident uuid,p_path text) returns void language plpgsql security definer set search_path='' as $$ declare i public.inventory_incidents;begin
 select * into i from public.inventory_incidents where id=p_incident for update;
 if i.id is null or not public.decpro_can_operate(i.organization_id) or p_path not like i.organization_id::text||'/incidents/'||i.id::text||'/%' or p_path !~ '^[a-zA-Z0-9_/-]+\.optimized\.webp$' or position('..' in p_path)>0 or not exists(select 1 from storage.objects where bucket_id='decpro-assets' and name=p_path) then raise exception 'Incident image access denied' using errcode='42501';end if;
 update public.inventory_incidents set image_path=p_path where id=i.id;
end $$;
revoke all on function public.decpro_attach_incident_image(uuid,text) from public,anon;grant execute on function public.decpro_attach_incident_image(uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;
