-- Phase 3. Apply after 202610080005; existing events/tasks/CRM remain authoritative.
-- No public RSVP, external notifications, payment processing or remote cron setup.
begin;
alter table public.event_tasks drop constraint event_tasks_status_check,
 add constraint event_tasks_status_check check(status in ('pendente','em_andamento','concluido','ignorado'));
alter table public.event_tasks add column title text,add column task_detail text,
 add column assigned_user_id uuid references auth.users(id),add column provider_id uuid references public.provider_profiles(id),
 add column contract_id uuid references public.client_contracts(id),add column due_days_before integer check(due_days_before between 0 and 3650),
 add column priority text not null default 'normal' check(priority in ('baixa','normal','alta')),
 add column visibility text not null default 'internal' check(visibility in ('internal','client','shared')),
 add column origin text not null default 'manual' check(origin in ('manual','intake','template','automation','contract')),
 add column automation_key text,add column completed_at timestamptz,add column completed_by uuid references auth.users(id);
update public.event_tasks set title=description,origin=case when category_id is null then 'manual' else 'intake' end,
 completed_at=case when status='concluido' then updated_at end;
alter table public.commercial_activities add column task_state text check(task_state in ('pendente','concluido','ignorado')),
 add column due_at timestamptz,add column automation_key text;
create unique index planning_task_identity on public.event_tasks(event_id,automation_key) where automation_key is not null;
create unique index planning_activity_identity on public.commercial_activities(organization_id,automation_key) where automation_key is not null;
create index planning_task_deadline on public.event_tasks(organization_id,event_id,status,due_date,id);
create index planning_task_recipient on public.event_tasks(assigned_user_id,due_date) where visibility<>'internal';
create index planning_task_provider on public.event_tasks(provider_id,event_id) where visibility='shared';
create index planning_activity_due on public.commercial_activities(organization_id,task_state,due_at) where task_state is not null;

create table public.planning_templates (
 id uuid primary key default gen_random_uuid(),organization_id uuid references public.organizations(id),
 kind text not null check(kind in ('checklist','schedule')),name text not null check(length(trim(name)) between 1 and 200),
 event_type text not null,items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items)<=100 and octet_length(items::text)<=65536),
 auto_apply boolean not null default false,active boolean not null default true,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index planning_template_type on public.planning_templates(organization_id,event_type,kind) where active;
insert into public.planning_templates(kind,name,event_type,auto_apply,items) values
 ('checklist','Casamento — planejamento','Casamento',true,'[{"title":"Definir local","days_before":180,"visibility":"client"},{"title":"Organizar lista de convidados","days_before":90,"visibility":"client"},{"title":"Definir cerimônia","days_before":90,"visibility":"client"},{"title":"Planejar mesas","days_before":30,"visibility":"client"},{"title":"Confirmar fornecedores","days_before":15},{"title":"Revisar cronograma","days_before":7}]'),
 ('checklist','Aniversário — planejamento','Aniversário',true,'[{"title":"Definir local e tema","days_before":90,"visibility":"client"},{"title":"Organizar convidados","days_before":30,"visibility":"client"},{"title":"Confirmar bolo e doces","days_before":15},{"title":"Revisar montagem","days_before":7}]'),
 ('checklist','Debutante — planejamento','Debutante',true,'[{"title":"Definir cerimônia e recepção","days_before":180,"visibility":"client"},{"title":"Organizar convidados","days_before":90,"visibility":"client"},{"title":"Planejar mesas","days_before":30,"visibility":"client"},{"title":"Revisar cronograma","days_before":7}]'),
 ('checklist','Corporativo — planejamento','Corporativo',true,'[{"title":"Definir objetivos e local","days_before":90},{"title":"Organizar participantes","days_before":30,"visibility":"client"},{"title":"Confirmar estrutura e fornecedores","days_before":15},{"title":"Revisar operação","days_before":7}]'),
 ('schedule','Casamento tradicional','Casamento',false,'[{"title":"Chegada da equipe","time":"08:00"},{"title":"Início da montagem","time":"09:00"},{"title":"Cerimônia","time":"16:00","visibility":"client"},{"title":"Recepção","time":"18:00","visibility":"client"},{"title":"Desmontagem","time":"01:00","day_offset":1}]'),
 ('schedule','Cerimônia e recepção','Casamento',false,'[{"title":"Preparação","time":"12:00"},{"title":"Cerimônia","time":"16:00","visibility":"client"},{"title":"Recepção","time":"18:00","visibility":"client"}]'),
 ('schedule','Aniversário','Aniversário',false,'[{"title":"Montagem","time":"09:00"},{"title":"Recepção dos convidados","time":"18:00","visibility":"client"},{"title":"Parabéns","time":"20:00","visibility":"client"}]');
create table public.event_day_schedule (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,event_id uuid not null,
 activity text not null check(length(trim(activity)) between 1 and 500),start_time time not null,day_offset integer not null default 0 check(day_offset between -1 and 7),
 assigned_user_id uuid references auth.users(id),provider_id uuid references public.provider_profiles(id),responsible text,venue text,notes text,
 visibility text not null default 'internal' check(visibility in ('internal','client','shared')),
 status text not null default 'pendente' check(status in ('pendente','em_andamento','concluido','ignorado')),
 template_key text,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete cascade
);
create unique index planning_schedule_template on public.event_day_schedule(event_id,template_key) where template_key is not null;
create index planning_schedule_event on public.event_day_schedule(organization_id,event_id,day_offset,start_time,id);
create table public.event_guest_groups (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,event_id uuid not null,
 name text not null check(length(trim(name)) between 1 and 200),created_at timestamptz not null default now(),unique(organization_id,event_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete cascade
);
create table public.event_tables (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,event_id uuid not null,
 name text not null check(length(trim(name)) between 1 and 100),capacity integer not null check(capacity between 1 and 1000),
 created_at timestamptz not null default now(),unique(organization_id,event_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete cascade
);
create table public.event_guests (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,event_id uuid not null,
 full_name text not null check(length(trim(full_name)) between 1 and 200),phone text check(length(phone)<=30),email text check(length(email)<=254),
 group_id uuid,table_id uuid,rsvp text not null default 'pending' check(rsvp in ('pending','confirmed','declined','maybe')),
 companions integer not null default 0 check(companions between 0 and 20),age_group text check(age_group in ('child','adult')),
 dietary text check(length(dietary)<=1000),notes text check(length(notes)<=2000),creation_key uuid,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete cascade,
 foreign key(organization_id,event_id,group_id) references public.event_guest_groups(organization_id,event_id,id),
 foreign key(organization_id,event_id,table_id) references public.event_tables(organization_id,event_id,id)
);
create unique index planning_guest_retry on public.event_guests(event_id,creation_key) where creation_key is not null;
create index planning_guest_page on public.event_guests(organization_id,event_id,rsvp,id);
create index planning_guest_group on public.event_guests(group_id) where group_id is not null;
create index planning_guest_table on public.event_guests(table_id) where table_id is not null;
create table public.event_task_comments (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,task_id uuid not null,author_id uuid not null references auth.users(id),
 content text not null check(length(trim(content)) between 1 and 2000),created_at timestamptz not null default now(),
 foreign key(organization_id,task_id) references public.event_tasks(organization_id,id) on delete cascade
);
create index planning_comment_page on public.event_task_comments(task_id,created_at,id);
create table public.event_task_attachments (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,task_id uuid not null,uploaded_by uuid not null references auth.users(id),
 path text not null unique,created_at timestamptz not null default now(),
 foreign key(organization_id,task_id) references public.event_tasks(organization_id,id) on delete cascade
);
create index planning_attachment_task on public.event_task_attachments(task_id,created_at,id);
create table public.planning_history (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,event_id uuid not null,task_id uuid,
 actor_id uuid references auth.users(id),action text not null,system boolean not null default false,details jsonb not null default '{}',created_at timestamptz not null default now(),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete cascade
);
create index planning_history_page on public.planning_history(organization_id,event_id,created_at desc,id);
create table public.planning_automation_rules (
 id uuid primary key default gen_random_uuid(),organization_id uuid references public.organizations(id),
 rule_key text not null check(rule_key in ('lead_followup','proposal_expiry','accepted_contract_task','contract_checklist','event_30','event_7')),
 enabled boolean not null default true,days integer not null check(days between 0 and 365),updated_at timestamptz not null default now()
);
create unique index planning_rule_global on public.planning_automation_rules(rule_key) where organization_id is null;
create unique index planning_rule_tenant on public.planning_automation_rules(organization_id,rule_key) where organization_id is not null;
insert into public.planning_automation_rules(rule_key,days) values('lead_followup',1),('proposal_expiry',1),('accepted_contract_task',0),('contract_checklist',0),('event_30',30),('event_7',7);
create table public.planning_reminders (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),event_id uuid,lead_id uuid,task_id uuid,quote_id uuid,
 title text not null,due_at timestamptz not null,identity_key text not null,visibility text not null default 'internal' check(visibility in ('internal','client')),
 resolved_at timestamptz,dismissed_at timestamptz,dismissed_by uuid references auth.users(id),created_at timestamptz not null default now(),unique(organization_id,identity_key),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete cascade,
 foreign key(organization_id,lead_id) references public.commercial_leads(organization_id,id),
 foreign key(organization_id,task_id) references public.event_tasks(organization_id,id),
 foreign key(organization_id,quote_id) references public.quotes(organization_id,id)
);
create index planning_reminder_queue on public.planning_reminders(organization_id,due_at,id) where resolved_at is null and dismissed_at is null;

-- Membership of an event is derived, not copied. A later client link grants
-- appropriate access to the very same event/tasks/guests, retaining history.
create function public.decpro_planning_client(p_event uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.decpro_is_client() and exists(select 1 from public.events e join public.organizations o on o.id=e.organization_id join public.clients c on c.id=e.client_id
 where e.id=p_event and not e.is_draft and o.status='active' and (c.linked_user_id=auth.uid() or
 (c.linked_user_id is null and exists(select 1 from public.client_contracts k where k.event_id=e.id and k.client_id=auth.uid()
 and k.organization_id=e.organization_id and k.external_client_id=e.client_id and k.source_kind in ('existing','commercial') and k.status in ('confirmed','completed','breached')))));
$$;
create function public.decpro_planning_staff(p_event uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.events where id=p_event and public.decpro_can_operate(organization_id));
$$;
create function public.decpro_planning_related(p_event uuid,p_provider uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.client_contracts where event_id=p_event and provider_id=p_provider and status in ('confirmed','completed','breached'))
 or exists(select 1 from public.event_suppliers x join public.suppliers s on s.id=x.supplier_id where x.event_id=p_event and x.status='confirmado' and s.provider_id=p_provider);
$$;
create function public.decpro_planning_task_access(p_task uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.event_tasks t where t.id=p_task and
 (public.decpro_planning_staff(t.event_id) or (t.visibility<>'internal' and public.decpro_planning_client(t.event_id)) or
 (t.visibility='shared' and public.decpro_manage_provider(t.provider_id) and public.decpro_planning_related(t.event_id,t.provider_id))));
$$;
create function public.decpro_planning_day_access(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.event_day_schedule s where s.id=p_id and
 (public.decpro_planning_staff(s.event_id) or (s.visibility<>'internal' and public.decpro_planning_client(s.event_id)) or
 (s.visibility='shared' and public.decpro_manage_provider(s.provider_id) and public.decpro_planning_related(s.event_id,s.provider_id))));
$$;
create function public.decpro_planning_event_access(p_event uuid,p_private boolean default false) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (public.decpro_planning_staff(p_event) or public.decpro_planning_client(p_event) or (not p_private and
 (exists(select 1 from public.event_tasks t where t.event_id=p_event and public.decpro_planning_task_access(t.id)) or
 exists(select 1 from public.event_day_schedule s where s.event_id=p_event and public.decpro_planning_day_access(s.id)))));
$$;
create function public.decpro_planning_assignment(p_event uuid,p_user uuid,p_provider uuid) returns boolean language sql stable security definer set search_path='' as $$
 select (p_provider is null or public.decpro_planning_related(p_event,p_provider)) and (p_user is null or
 exists(select 1 from public.events e join public.organization_members m on m.organization_id=e.organization_id where e.id=p_event and m.user_id=p_user) or
 exists(select 1 from public.events e join public.clients c on c.id=e.client_id where e.id=p_event and c.linked_user_id=p_user) or
 exists(select 1 from public.client_contracts where event_id=p_event and client_id=p_user and status in ('confirmed','completed','breached')) or
 (p_provider is not null and exists(select 1 from public.provider_profiles p where p.id=p_provider and
 (p.owner_user_id=p_user or exists(select 1 from public.organization_members m where m.organization_id=p.organization_id and m.user_id=p_user)))));
$$;
create function public.decpro_planning_audit(p_event uuid,p_action text,p_task uuid default null,p_details jsonb default '{}') returns void language sql security definer set search_path='' as $$
 insert into public.planning_history(organization_id,event_id,task_id,actor_id,action,system,details)
 select organization_id,id,p_task,auth.uid(),p_action,coalesce(current_setting('decpro.planning_system',true),'')<>'',p_details from public.events where id=p_event;
$$;
create function public.decpro_planning_task_guard() returns trigger language plpgsql set search_path='' as $$ begin
 if auth.uid() is not null and not public.decpro_planning_staff(case when tg_op='DELETE' then old.event_id else new.event_id end)
 and current_user<>pg_get_userbyid((select relowner from pg_class where oid='public.event_tasks'::regclass)) then raise exception 'Use authorized planning actions' using errcode='42501';end if;
 if tg_op='DELETE' then return old;end if;
 if tg_op='UPDATE' and (new.event_id<>old.event_id or new.organization_id<>old.organization_id) then raise exception 'Task identity cannot change' using errcode='23514';end if;
 if not public.decpro_planning_assignment(new.event_id,new.assigned_user_id,new.provider_id) then raise exception 'Invalid planning responsible' using errcode='42501';end if;
 if new.contract_id is not null and not exists(select 1 from public.client_contracts where id=new.contract_id and event_id=new.event_id) then raise exception 'Foreign planning contract' using errcode='42501';end if;
 if current_user<>pg_get_userbyid((select relowner from pg_class where oid='public.event_tasks'::regclass)) and (new.origin<>'manual' and (tg_op='INSERT' or new.origin is distinct from old.origin)) then raise exception 'Task origin is server assigned' using errcode='42501';end if;
 if tg_op='UPDATE' and new.description is distinct from old.description and new.title is not distinct from old.title then new.title=new.description;end if;
 new.title=coalesce(nullif(trim(new.title),''),new.description);
 if length(new.title)>500 or length(coalesce(new.task_detail,''))>4000 then raise exception 'Invalid task text' using errcode='23514';end if;
 if new.due_days_before is not null and (tg_op='INSERT' or new.due_days_before is distinct from old.due_days_before) then select event_date-new.due_days_before into new.due_date from public.events where id=new.event_id;end if;
 if new.status='concluido' then new.completed_at=coalesce(new.completed_at,now());new.completed_by=coalesce(new.completed_by,auth.uid());else new.completed_at=null;new.completed_by=null;end if;
 return new;
end $$;
create trigger planning_task_guard before insert or update or delete on public.event_tasks for each row execute function public.decpro_planning_task_guard();
create or replace function public.decpro_service_checklist_state() returns trigger language plpgsql set search_path='' as $$ begin
 if new.category_id is not null and new.status is distinct from old.status then new.service_state=case when new.status='ignorado' then 'not_needed' when new.status='concluido' then case when old.service_state='not_needed' then 'not_needed' else 'defined' end else 'missing' end;end if;return new;
end $$;
create function public.decpro_planning_task_history() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if tg_op='INSERT' then perform public.decpro_planning_audit(new.event_id,'task_created',new.id,jsonb_build_object('origin',new.origin));
 elsif tg_op='DELETE' then perform public.decpro_planning_audit(old.event_id,'task_removed',old.id);
 else
 if new.status is distinct from old.status then perform public.decpro_planning_audit(new.event_id,case when new.status='concluido' then 'task_completed' else 'task_status_changed' end,new.id,jsonb_build_object('from',old.status,'to',new.status));end if;
 if new.due_date is distinct from old.due_date then perform public.decpro_planning_audit(new.event_id,'task_due_changed',new.id,jsonb_build_object('old',old.due_date,'new',new.due_date));end if;
 if new.contract_id is distinct from old.contract_id and new.contract_id is not null then perform public.decpro_planning_audit(new.event_id,'task_completed_by_contract',new.id,jsonb_build_object('contract_id',new.contract_id));end if;
 end if;return null;
end $$;
create trigger planning_task_history after insert or update or delete on public.event_tasks for each row execute function public.decpro_planning_task_history();

-- Serialize seating mutations on the existing event. Check permission before
-- locking; fresh VOLATILE queries after the lock enforce capacity across clients.
create function public.decpro_planning_seating_guard() returns trigger language plpgsql security definer set search_path='' as $$ declare eid uuid;org uuid;begin
 eid=case when tg_op='DELETE' then old.event_id else new.event_id end;
 org=case when tg_op='DELETE' then old.organization_id else new.organization_id end;
 if auth.uid() is not null and not public.decpro_planning_event_access(eid,true) then raise exception 'Private planning access denied' using errcode='42501';end if;
 perform 1 from public.events where id=eid and organization_id=org and not is_draft for update;
 if not found then raise exception 'Planning event mismatch' using errcode='42501';end if;
 if tg_op='UPDATE' and (new.event_id<>old.event_id or new.organization_id<>old.organization_id) then raise exception 'Private planning identity cannot change' using errcode='23514';end if;
 if tg_table_name='event_guests' then
  if tg_op<>'DELETE' then if new.rsvp='declined' then new.table_id=null;end if;end if;
 end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
create function public.decpro_planning_seating_check() returns trigger language plpgsql security definer set search_path='' as $$ declare tid uuid;used integer;maximum integer;begin
 if tg_table_name='event_guests' then tid=new.table_id;else tid=new.id;end if;
 if tid is null then return null;end if;
 select capacity into maximum from public.event_tables where id=tid;
 select coalesce(sum(1+companions),0) into used from public.event_guests where table_id=tid and rsvp<>'declined';
 if used>maximum then raise exception 'Table capacity exceeded' using errcode='23514';end if;return null;
end $$;
create trigger planning_guest_lock before insert or update or delete on public.event_guests for each row execute function public.decpro_planning_seating_guard();
create trigger planning_table_lock before insert or update or delete on public.event_tables for each row execute function public.decpro_planning_seating_guard();
create trigger planning_group_lock before insert or update or delete on public.event_guest_groups for each row execute function public.decpro_planning_seating_guard();
create trigger planning_guest_capacity after insert or update on public.event_guests for each row execute function public.decpro_planning_seating_check();
create trigger planning_table_capacity after update of capacity on public.event_tables for each row execute function public.decpro_planning_seating_check();
create function public.decpro_planning_private_history() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if tg_op='INSERT' then perform public.decpro_planning_audit(new.event_id,case tg_table_name when 'event_guests' then 'guest_created' when 'event_tables' then 'table_created' else 'group_created' end,null,jsonb_build_object('id',new.id));
 elsif tg_op='DELETE' then perform public.decpro_planning_audit(old.event_id,'planning_record_removed',null,jsonb_build_object('id',old.id,'kind',tg_table_name));
 elsif tg_table_name='event_guests' then
 if new.rsvp is distinct from old.rsvp then perform public.decpro_planning_audit(new.event_id,'guest_rsvp_changed',null,jsonb_build_object('id',new.id,'from',old.rsvp,'to',new.rsvp));end if;
 if new.table_id is distinct from old.table_id then perform public.decpro_planning_audit(new.event_id,'guest_table_changed',null,jsonb_build_object('id',new.id,'from',old.table_id,'to',new.table_id));end if;
 else perform public.decpro_planning_audit(new.event_id,'planning_record_changed',null,jsonb_build_object('id',new.id,'kind',tg_table_name));end if;return null;
end $$;
create trigger planning_guest_history after insert or update or delete on public.event_guests for each row execute function public.decpro_planning_private_history();
create trigger planning_table_history after insert or update or delete on public.event_tables for each row execute function public.decpro_planning_private_history();
create trigger planning_group_history after insert or update or delete on public.event_guest_groups for each row execute function public.decpro_planning_private_history();

create function public.decpro_save_planning_task(p_event uuid,p_data jsonb,p_task uuid default null) returns uuid language plpgsql security definer set search_path='' as $$ declare e public.events;t public.event_tasks;result uuid;begin
 if not public.decpro_planning_staff(p_event) then raise exception 'Planning manager required' using errcode='42501';end if;
 select * into e from public.events where id=p_event and not is_draft;
 if e.id is null or p_data is null or octet_length(p_data::text)>16384 or nullif(trim(p_data->>'title'),'') is null then raise exception 'Invalid planning task' using errcode='23514';end if;
 if p_task is null then
 insert into public.event_tasks(organization_id,event_id,title,description,task_detail,status,due_date,due_days_before,priority,visibility,assigned_user_id,provider_id,contract_id,category_id,responsible)
 values(e.organization_id,e.id,trim(p_data->>'title'),trim(p_data->>'title'),left(p_data->>'detail',4000),coalesce(nullif(p_data->>'status',''),'pendente'),nullif(p_data->>'due_date','')::date,nullif(p_data->>'days_before','')::integer,coalesce(p_data->>'priority','normal'),coalesce(p_data->>'visibility','internal'),nullif(p_data->>'assigned_user_id','')::uuid,nullif(p_data->>'provider_id','')::uuid,nullif(p_data->>'contract_id','')::uuid,nullif(p_data->>'category_id',''),left(p_data->>'responsible',200)) returning id into result;
 else
 select * into t from public.event_tasks where id=p_task and event_id=e.id for update;if t.id is null then raise exception 'Task access denied' using errcode='42501';end if;
 update public.event_tasks set title=trim(p_data->>'title'),description=trim(p_data->>'title'),task_detail=left(p_data->>'detail',4000),status=coalesce(nullif(p_data->>'status',''),'pendente'),due_date=nullif(p_data->>'due_date','')::date,due_days_before=nullif(p_data->>'days_before','')::integer,priority=coalesce(p_data->>'priority','normal'),visibility=coalesce(p_data->>'visibility','internal'),assigned_user_id=nullif(p_data->>'assigned_user_id','')::uuid,provider_id=nullif(p_data->>'provider_id','')::uuid,contract_id=nullif(p_data->>'contract_id','')::uuid,category_id=nullif(p_data->>'category_id',''),responsible=left(p_data->>'responsible',200) where id=t.id;result=t.id;
 end if;return result;
end $$;
create function public.decpro_set_planning_task_status(p_task uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$ declare t public.event_tasks;begin
 if not public.decpro_planning_task_access(p_task) then raise exception 'Task access denied' using errcode='42501';end if;
 select * into t from public.event_tasks where id=p_task for update;
 if not public.decpro_planning_staff(t.event_id) and not ((public.decpro_planning_client(t.event_id) and (t.assigned_user_id=auth.uid() or (t.assigned_user_id is null and t.provider_id is null))) or (t.visibility='shared' and public.decpro_manage_provider(t.provider_id) and public.decpro_planning_related(t.event_id,t.provider_id))) then raise exception 'Assigned task access required' using errcode='42501';end if;
 if p_status is null or p_status not in ('pendente','em_andamento','concluido','ignorado') then raise exception 'Invalid task status' using errcode='23514';end if;
 update public.event_tasks set status=p_status where id=t.id;
end $$;
create function public.decpro_comment_planning_task(p_task uuid,p_content text) returns uuid language plpgsql security definer set search_path='' as $$ declare result uuid;eid uuid;begin
 if not public.decpro_planning_task_access(p_task) then raise exception 'Task access denied' using errcode='42501';end if;
 insert into public.event_task_comments(organization_id,task_id,author_id,content) select organization_id,id,auth.uid(),trim(p_content) from public.event_tasks where id=p_task returning id into result;
 select event_id into eid from public.event_tasks where id=p_task;perform public.decpro_planning_audit(eid,'task_comment_added',p_task);return result;
end $$;
create function public.decpro_planning_task_thread(p_task uuid,p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_planning_task_access(p_task) then raise exception 'Task access denied' using errcode='42501';end if;
 with filtered as(select id,content,created_at,case when author_id=auth.uid() then 'Você' else 'Participante do evento' end as author from public.event_task_comments where task_id=p_task),page as(select * from filtered order by created_at,id limit 20 offset (greatest(1,least(coalesce(p_page,1),100000))-1)*20)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page order by created_at,id) from page),'[]'),'attachments',coalesce((select jsonb_agg(a) from(select id,path,created_at from public.event_task_attachments where task_id=p_task order by created_at desc,id limit 20) a),'[]')) into result;return result;
end $$;
create function public.decpro_save_event_schedule(p_event uuid,p_data jsonb,p_id uuid default null) returns uuid language plpgsql security definer set search_path='' as $$ declare org uuid;result uuid;begin
 if not public.decpro_planning_staff(p_event) then raise exception 'Planning manager required' using errcode='42501';end if;
 if p_data is null or octet_length(p_data::text)>16384 or not public.decpro_planning_assignment(p_event,nullif(p_data->>'assigned_user_id','')::uuid,nullif(p_data->>'provider_id','')::uuid) then raise exception 'Invalid schedule responsible' using errcode='23514';end if;
 select organization_id into org from public.events where id=p_event and not is_draft;
 if org is null then raise exception 'Planning event required' using errcode='42501';end if;
 if p_id is null then
 insert into public.event_day_schedule(organization_id,event_id,activity,start_time,day_offset,assigned_user_id,provider_id,responsible,venue,notes,visibility,status)
 values(org,p_event,trim(p_data->>'activity'),(p_data->>'time')::time,coalesce(nullif(p_data->>'day_offset','')::integer,0),nullif(p_data->>'assigned_user_id','')::uuid,nullif(p_data->>'provider_id','')::uuid,left(p_data->>'responsible',200),left(p_data->>'venue',500),left(p_data->>'notes',2000),coalesce(p_data->>'visibility','internal'),coalesce(p_data->>'status','pendente')) returning id into result;
 else
 update public.event_day_schedule set activity=trim(p_data->>'activity'),start_time=(p_data->>'time')::time,day_offset=coalesce(nullif(p_data->>'day_offset','')::integer,0),assigned_user_id=nullif(p_data->>'assigned_user_id','')::uuid,provider_id=nullif(p_data->>'provider_id','')::uuid,responsible=left(p_data->>'responsible',200),venue=left(p_data->>'venue',500),notes=left(p_data->>'notes',2000),visibility=coalesce(p_data->>'visibility','internal'),status=coalesce(p_data->>'status','pendente'),updated_at=now() where id=p_id and event_id=p_event returning id into result;
 if result is null then raise exception 'Schedule access denied' using errcode='42501';end if;
 end if;perform public.decpro_planning_audit(p_event,'schedule_saved',null,jsonb_build_object('id',result));return result;
end $$;
create function public.decpro_set_event_schedule_status(p_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$ declare s public.event_day_schedule;begin
 if not public.decpro_planning_day_access(p_id) then raise exception 'Schedule access denied' using errcode='42501';end if;
 select * into s from public.event_day_schedule where id=p_id for update;
 if not public.decpro_planning_staff(s.event_id) and not ((public.decpro_planning_client(s.event_id) and (s.assigned_user_id=auth.uid() or (s.assigned_user_id is null and s.provider_id is null))) or (s.visibility='shared' and public.decpro_manage_provider(s.provider_id) and public.decpro_planning_related(s.event_id,s.provider_id))) then raise exception 'Assigned schedule access required' using errcode='42501';end if;
 update public.event_day_schedule set status=p_status,updated_at=now() where id=p_id;perform public.decpro_planning_audit(s.event_id,'schedule_status_changed',null,jsonb_build_object('id',p_id,'status',p_status));
end $$;
create function public.decpro_save_event_guest(p_event uuid,p_data jsonb,p_id uuid default null,p_key uuid default null) returns uuid language plpgsql security definer set search_path='' as $$ declare org uuid;result uuid;begin
 if not public.decpro_planning_event_access(p_event,true) then raise exception 'Private planning access denied' using errcode='42501';end if;
 if p_data is null or octet_length(p_data::text)>16384 then raise exception 'Invalid guest data' using errcode='23514';end if;
 select organization_id into org from public.events where id=p_event and not is_draft for update;
 if org is null then raise exception 'Planning event required' using errcode='42501';end if;
 if p_id is null and p_key is not null then select id into result from public.event_guests where event_id=p_event and creation_key=p_key;if result is not null then return result;end if;end if;
 if p_id is null then
 insert into public.event_guests(organization_id,event_id,full_name,phone,email,group_id,table_id,rsvp,companions,age_group,dietary,notes,creation_key)
 values(org,p_event,trim(p_data->>'full_name'),nullif(trim(p_data->>'phone'),''),nullif(trim(p_data->>'email'),''),nullif(p_data->>'group_id','')::uuid,nullif(p_data->>'table_id','')::uuid,coalesce(p_data->>'rsvp','pending'),coalesce(nullif(p_data->>'companions','')::integer,0),nullif(p_data->>'age_group',''),nullif(trim(p_data->>'dietary'),''),nullif(trim(p_data->>'notes'),''),p_key) returning id into result;
 else
 update public.event_guests set full_name=trim(p_data->>'full_name'),phone=nullif(trim(p_data->>'phone'),''),email=nullif(trim(p_data->>'email'),''),group_id=nullif(p_data->>'group_id','')::uuid,table_id=nullif(p_data->>'table_id','')::uuid,rsvp=coalesce(p_data->>'rsvp','pending'),companions=coalesce(nullif(p_data->>'companions','')::integer,0),age_group=nullif(p_data->>'age_group',''),dietary=nullif(trim(p_data->>'dietary'),''),notes=nullif(trim(p_data->>'notes'),''),updated_at=now() where id=p_id and event_id=p_event returning id into result;
 if result is null then raise exception 'Guest access denied' using errcode='42501';end if;
 end if;return result;
end $$;
create function public.decpro_move_event_guest(p_guest uuid,p_table uuid) returns void language plpgsql security definer set search_path='' as $$ declare eid uuid;begin
 select event_id into eid from public.event_guests where id=p_guest;
 if not public.decpro_planning_event_access(eid,true) then raise exception 'Private planning access denied' using errcode='42501';end if;
 perform 1 from public.events where id=eid for update;
 if p_table is not null and not exists(select 1 from public.event_tables where id=p_table and event_id=eid) then raise exception 'Foreign event table' using errcode='42501';end if;
 update public.event_guests set table_id=p_table,updated_at=now() where id=p_guest;
end $$;
create function public.decpro_save_event_seating(p_event uuid,p_kind text,p_name text,p_capacity integer default null,p_id uuid default null) returns uuid language plpgsql security definer set search_path='' as $$ declare org uuid;result uuid;begin
 if not public.decpro_planning_event_access(p_event,true) then raise exception 'Private planning access denied' using errcode='42501';end if;
 select organization_id into org from public.events where id=p_event and not is_draft for update;
 if p_kind='group' then
 if p_id is null then insert into public.event_guest_groups(organization_id,event_id,name) values(org,p_event,trim(p_name)) returning id into result;
 else update public.event_guest_groups set name=trim(p_name) where id=p_id and event_id=p_event returning id into result;end if;
 elsif p_kind='table' then
 if p_id is null then insert into public.event_tables(organization_id,event_id,name,capacity) values(org,p_event,trim(p_name),p_capacity) returning id into result;
 else update public.event_tables set name=trim(p_name),capacity=p_capacity where id=p_id and event_id=p_event returning id into result;end if;
 else raise exception 'Invalid seating kind' using errcode='23514';end if;
 if result is null then raise exception 'Seating access denied' using errcode='42501';end if;return result;
end $$;
create function public.decpro_remove_planning_record(p_event uuid,p_kind text,p_id uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 if p_kind in ('guest','group','table') then
 if not public.decpro_planning_event_access(p_event,true) then raise exception 'Private planning access denied' using errcode='42501';end if;
 perform 1 from public.events where id=p_event for update;
 if p_kind='guest' then delete from public.event_guests where id=p_id and event_id=p_event;
 elsif p_kind='group' then delete from public.event_guest_groups where id=p_id and event_id=p_event;
 else delete from public.event_tables where id=p_id and event_id=p_event;end if;
 else
 if not public.decpro_planning_staff(p_event) then raise exception 'Planning manager required' using errcode='42501';end if;
 if p_kind='task' then delete from public.event_tasks where id=p_id and event_id=p_event;
 elsif p_kind='schedule' then delete from public.event_day_schedule where id=p_id and event_id=p_event;
 else raise exception 'Invalid planning kind' using errcode='23514';end if;
 end if;
end $$;

create function public.decpro_save_planning_template(p_organization uuid,p_data jsonb,p_id uuid default null) returns uuid language plpgsql security definer set search_path='' as $$ declare result uuid;begin
 if p_organization is null then perform public.decpro_assert_platform_admin();elsif not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 if p_id is null then insert into public.planning_templates(organization_id,kind,name,event_type,items,auto_apply,active) values(p_organization,p_data->>'kind',trim(p_data->>'name'),trim(p_data->>'event_type'),p_data->'items',coalesce((p_data->>'auto_apply')::boolean,false),coalesce((p_data->>'active')::boolean,true)) returning id into result;
 else update public.planning_templates set kind=p_data->>'kind',name=trim(p_data->>'name'),event_type=trim(p_data->>'event_type'),items=p_data->'items',auto_apply=coalesce((p_data->>'auto_apply')::boolean,false),active=coalesce((p_data->>'active')::boolean,true),updated_at=now() where id=p_id and organization_id is not distinct from p_organization returning id into result;end if;
 if result is null then raise exception 'Template access denied' using errcode='42501';end if;return result;
end $$;
create function public.decpro_apply_planning_template_internal(p_event uuid,p_template uuid,p_auto boolean default false) returns integer language plpgsql security definer set search_path='' as $$ declare t public.planning_templates;e public.events;i jsonb;idx integer=0;added integer=0;result uuid;previous text;begin
 select * into e from public.events where id=p_event and not is_draft;select * into t from public.planning_templates where id=p_template and active;
 if e.id is null or t.id is null or (t.organization_id is not null and t.organization_id<>e.organization_id) then raise exception 'Template event mismatch' using errcode='42501';end if;
 previous=current_setting('decpro.planning_system',true);perform set_config('decpro.planning_system','template',true);
 for i in select value from jsonb_array_elements(t.items) loop
 idx=idx+1;result=null;
 if t.kind='checklist' then
 -- Intake creates category tasks later in the same RPC. Auto templates never
 -- compete with those unique rows; manual application can reuse existing rows.
 if p_auto and nullif(i->>'category_id','') is not null then continue;end if;
 if nullif(i->>'category_id','') is not null and exists(select 1 from public.event_tasks where event_id=e.id and category_id=i->>'category_id') then continue;end if;
 insert into public.event_tasks(organization_id,event_id,title,description,task_detail,category_id,due_days_before,priority,visibility,origin,automation_key)
 values(e.organization_id,e.id,trim(i->>'title'),trim(i->>'title'),left(i->>'detail',4000),nullif(i->>'category_id',''),nullif(i->>'days_before','')::integer,coalesce(i->>'priority','normal'),coalesce(i->>'visibility','internal'),'template','template:'||t.id||':'||idx)
 on conflict(event_id,automation_key) where automation_key is not null do nothing returning id into result;
 else
 insert into public.event_day_schedule(organization_id,event_id,activity,start_time,day_offset,visibility,template_key)
 values(e.organization_id,e.id,trim(i->>'title'),(i->>'time')::time,coalesce((i->>'day_offset')::integer,0),coalesce(i->>'visibility','internal'),'template:'||t.id||':'||idx)
 on conflict(event_id,template_key) where template_key is not null do nothing returning id into result;
 end if;if result is not null then added=added+1;end if;
 end loop;
 if added>0 then perform public.decpro_planning_audit(e.id,'template_applied',null,jsonb_build_object('template_id',t.id,'created',added));end if;
 perform set_config('decpro.planning_system',coalesce(previous,''),true);return added;
end $$;
create function public.decpro_apply_planning_template(p_event uuid,p_template uuid) returns integer language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_planning_staff(p_event) then raise exception 'Planning manager required' using errcode='42501';end if;
 perform 1 from public.events where id=p_event for update;return public.decpro_apply_planning_template_internal(p_event,p_template,false);
end $$;
create function public.decpro_planning_event_trigger() returns trigger language plpgsql security definer set search_path='' as $$ declare t record;previous text;begin
 if new.is_draft then return null;end if;
 if tg_op='INSERT' or (tg_op='UPDATE' and old.is_draft) then
 for t in select id from public.planning_templates x where active and auto_apply and kind='checklist' and (organization_id=new.organization_id or (organization_id is null and not exists(select 1 from public.planning_templates own where own.organization_id=new.organization_id and own.active and own.auto_apply and own.kind='checklist' and lower(own.event_type)=lower(new.event_type)))) and lower(event_type)=lower(new.event_type) order by id loop perform public.decpro_apply_planning_template_internal(new.id,t.id,true);end loop;
 elsif new.event_date is distinct from old.event_date then
 previous=current_setting('decpro.planning_system',true);perform set_config('decpro.planning_system','relative_date',true);
 update public.event_tasks set due_date=new.event_date-due_days_before where event_id=new.id and due_days_before is not null and status not in ('concluido','ignorado');
 perform set_config('decpro.planning_system',coalesce(previous,''),true);
 end if;return null;
end $$;
create trigger planning_event_templates after insert or update of is_draft,event_date on public.events for each row execute function public.decpro_planning_event_trigger();

create function public.decpro_planning_rule(p_org uuid,p_key text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('enabled',enabled,'days',days) from public.planning_automation_rules where rule_key=p_key and (organization_id=p_org or organization_id is null) order by organization_id nulls last limit 1;
$$;
create function public.decpro_save_planning_rule(p_org uuid,p_key text,p_enabled boolean,p_days integer) returns void language plpgsql security definer set search_path='' as $$ begin
 if p_org is null then perform public.decpro_assert_platform_admin();else if not public.decpro_can_operate(p_org) then raise exception 'Tenant access denied' using errcode='42501';end if;end if;
 if p_org is null then insert into public.planning_automation_rules(rule_key,enabled,days) values(p_key,p_enabled,p_days) on conflict(rule_key) where organization_id is null do update set enabled=excluded.enabled,days=excluded.days,updated_at=now();
 else insert into public.planning_automation_rules(organization_id,rule_key,enabled,days) values(p_org,p_key,p_enabled,p_days) on conflict(organization_id,rule_key) where organization_id is not null do update set enabled=excluded.enabled,days=excluded.days,updated_at=now();end if;
end $$;
create function public.decpro_planning_remind(p_org uuid,p_key text,p_title text,p_due timestamptz,p_event uuid default null,p_lead uuid default null,p_task uuid default null,p_quote uuid default null,p_visibility text default 'internal') returns void language sql security definer set search_path='' as $$
 insert into public.planning_reminders(organization_id,identity_key,title,due_at,event_id,lead_id,task_id,quote_id,visibility)
 values(p_org,p_key,p_title,p_due,p_event,p_lead,p_task,p_quote,p_visibility)
 on conflict(organization_id,identity_key) do update set title=excluded.title,due_at=excluded.due_at,visibility=excluded.visibility,resolved_at=null;
$$;
create function public.decpro_planning_action_automation() returns trigger language plpgsql security definer set search_path='' as $$
 declare rule jsonb;category text;previous text;result uuid;begin
 previous=current_setting('decpro.planning_system',true);perform set_config('decpro.planning_system','automation',true);
 if tg_table_name='commercial_leads' then
 rule=public.decpro_planning_rule(new.organization_id,'lead_followup');
 if (rule->>'enabled')::boolean and new.next_contact is null and new.stage not in ('fechado','perdido') then
 update public.commercial_leads set next_contact=(((now() at time zone 'America/Sao_Paulo')::date+(rule->>'days')::integer)::timestamp+time '09:00') at time zone 'America/Sao_Paulo' where id=new.id and next_contact is null;
 perform public.decpro_commercial_audit(new.id,'automation_executed','Próximo contato definido pela regra de novo lead',jsonb_build_object('rule','lead_followup'));
 end if;
 elsif tg_table_name='quotes' then
 if not new.is_commercial then perform set_config('decpro.planning_system',coalesce(previous,''),true);return null;end if;
 if new.proposal_state in ('sent','viewed','revision_requested') and new.expires_on is not null then
 rule=public.decpro_planning_rule(new.organization_id,'proposal_expiry');
 if (rule->>'enabled')::boolean then perform public.decpro_planning_remind(new.organization_id,'proposal:'||new.id,'Proposta próxima do vencimento',((new.expires_on-(rule->>'days')::integer)::timestamp+time '09:00') at time zone 'America/Sao_Paulo',new.event_id,new.lead_id,null,new.id);end if;
 elsif new.proposal_state='accepted' then
 update public.planning_reminders set resolved_at=now() where quote_id=new.id and resolved_at is null;
 rule=public.decpro_planning_rule(new.organization_id,'accepted_contract_task');
 if (rule->>'enabled')::boolean and not exists(select 1 from public.client_contracts where quote_id=new.id) then
 if new.event_id is not null then
 insert into public.event_tasks(organization_id,event_id,title,description,origin,automation_key,priority) values(new.organization_id,new.event_id,'Gerar contrato da proposta aceita','Gerar contrato da proposta aceita','automation','accepted:'||new.id||':'||new.accepted_version,'alta') on conflict(event_id,automation_key) where automation_key is not null do nothing returning id into result;
 update public.commercial_activities set task_state='concluido' where organization_id=new.organization_id and automation_key='accepted:'||new.id||':'||new.accepted_version and task_state='pendente';
 else
 insert into public.commercial_activities(organization_id,lead_id,kind,activity_type,description,actor_id,task_state,due_at,automation_key,details)
 values(new.organization_id,new.lead_id,'automation_task','follow_up','Gerar contrato da proposta aceita',auth.uid(),'pendente',now(),'accepted:'||new.id||':'||new.accepted_version,jsonb_build_object('quote_id',new.id,'version',new.accepted_version))
 on conflict(organization_id,automation_key) where automation_key is not null do nothing returning id into result;
 end if;
 end if;
 else update public.planning_reminders set resolved_at=now() where quote_id=new.id and identity_key='proposal:'||new.id and resolved_at is null;end if;
 elsif tg_table_name='client_contracts' then
 if new.event_id is not null and new.status in ('confirmed','completed','breached') then
 rule=public.decpro_planning_rule(new.organization_id,'contract_checklist');
 if (rule->>'enabled')::boolean then
 category=coalesce(new.category_id,(select category_id from public.provider_profiles where id=new.provider_id));
 if category is not null then update public.event_tasks set status='concluido',provider_id=new.provider_id,contract_id=new.id,origin='contract' where event_id=new.event_id and category_id=category and (status<>'concluido' or contract_id is distinct from new.id);end if;
 end if;
 end if;
 if new.quote_id is not null then
 update public.commercial_activities set task_state='concluido' where organization_id=new.organization_id and details->>'quote_id'=new.quote_id::text and task_state='pendente' and kind='automation_task';
 update public.event_tasks set status='concluido' where event_id=new.event_id and automation_key like 'accepted:'||new.quote_id||':%' and status<>'concluido';
 end if;
 end if;
 perform set_config('decpro.planning_system',coalesce(previous,''),true);return null;
end $$;
create trigger planning_lead_followup after insert on public.commercial_leads for each row execute function public.decpro_planning_action_automation();
create trigger planning_proposal_automation after insert or update of proposal_state,event_id,current_version on public.quotes for each row execute function public.decpro_planning_action_automation();
create trigger planning_contract_automation after insert or update of status,event_id,category_id on public.client_contracts for each row execute function public.decpro_planning_action_automation();

-- Keep the established contract refresh while respecting the configurable rule.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_refresh_contract(uuid)'::regprocedure;
 body=replace(original,'if c.category_id is not null then','if c.category_id is not null and coalesce((public.decpro_planning_rule(c.organization_id,''contract_checklist'')->>''enabled'')::boolean,true) then');
 if body=original then raise exception 'Contract planning rule extension failed';end if;
 execute format('create or replace function public.decpro_refresh_contract(p_id uuid) returns void language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;

create function public.decpro_run_planning_internal(p_org uuid) returns jsonb language plpgsql security definer set search_path='' as $$
 declare today date=(now() at time zone 'America/Sao_Paulo')::date;r record;rule jsonb;result uuid;created integer=0;previous text;begin
 if not exists(select 1 from public.organizations where id=p_org and status='active') then raise exception 'Active organization required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||'planning-job',0));
 previous=current_setting('decpro.planning_system',true);perform set_config('decpro.planning_system','automation',true);
 for r in select e.id,e.organization_id,e.event_date,k as rule_key from public.events e cross join unnest(array['event_30','event_7']) k where e.organization_id=p_org and not e.is_draft and e.status not in ('cancelado','concluido') and e.event_date>=today and not exists(select 1 from public.event_tasks t where t.event_id=e.id and t.automation_key=k) and coalesce((public.decpro_planning_rule(p_org,k)->>'enabled')::boolean,false) and e.event_date<=today+(public.decpro_planning_rule(p_org,k)->>'days')::integer order by e.event_date,e.id,k limit 24 loop
 rule=public.decpro_planning_rule(p_org,r.rule_key);
 if (rule->>'enabled')::boolean and r.event_date<=today+(rule->>'days')::integer then
 result=null;insert into public.event_tasks(organization_id,event_id,title,description,due_days_before,origin,automation_key,priority)
 values(p_org,r.id,case r.rule_key when 'event_30' then 'Confirmação final do evento' else 'Revisão operacional do evento' end,case r.rule_key when 'event_30' then 'Confirmação final do evento' else 'Revisão operacional do evento' end,(rule->>'days')::integer,'automation',r.rule_key,'alta')
 on conflict(event_id,automation_key) where automation_key is not null do nothing returning id into result;
 if result is not null then created=created+1;perform public.decpro_planning_audit(r.id,'automation_executed',result,jsonb_build_object('rule',r.rule_key));end if;
 end if;
 end loop;
 -- Resolve prior derived reminders, then refresh only conditions still true.
 -- Dismissal is retained on UPSERT, so recurring jobs do not resurrect it.
 update public.planning_reminders set resolved_at=now() where organization_id=p_org and resolved_at is null;
 rule=public.decpro_planning_rule(p_org,'proposal_expiry');
 -- Six set-based sources: one quota-counted statement, no per-reminder loop.
 with candidates as(
 select 'task:'||t.id as key,'Tarefa com prazo próximo'::text as title,(t.due_date-3)::timestamp at time zone 'America/Sao_Paulo' as due,t.event_id,null::uuid as lead,t.id as task,null::uuid as quote,case when t.visibility='internal' then 'internal' else 'client' end as visibility from public.event_tasks t where t.organization_id=p_org and t.status in ('pendente','em_andamento') and t.due_date<=today+3
 union all select 'followup:'||l.id,'Follow-up aguardando contato',l.next_contact,null,l.id,null,null,'internal' from public.commercial_leads l where l.organization_id=p_org and l.stage not in ('fechado','perdido') and l.next_contact<((today+1)::timestamp at time zone 'America/Sao_Paulo')
 union all select 'proposal:'||q.id,'Proposta próxima do vencimento',((q.expires_on-(rule->>'days')::integer)::timestamp+time '09:00') at time zone 'America/Sao_Paulo',q.event_id,q.lead_id,null,q.id,'internal' from public.quotes q where q.organization_id=p_org and q.is_commercial and q.proposal_state in ('sent','viewed','revision_requested') and (rule->>'enabled')::boolean
 union all select 'meeting:'||a.id,'Compromisso amanhã',today::timestamp at time zone 'America/Sao_Paulo',a.event_id,null,null,null,'internal' from public.appointments a where a.organization_id=p_org and a.appointment_date=today+1
 union all select 'event:'||e.id,'Seu evento está próximo',today::timestamp at time zone 'America/Sao_Paulo',e.id,null,null,null,'client' from public.events e where e.organization_id=p_org and not e.is_draft and e.status not in ('cancelado','concluido') and e.event_date between today and today+7
 union all select 'installment:'||c.id||':'||coalesce(s.id::text,'final'),'Parcela com vencimento passado',s.due_date::timestamp at time zone 'America/Sao_Paulo',c.event_id,null,null,null,'internal' from public.client_contracts c cross join lateral public.decpro_contract_schedule(c.id) s where c.organization_id=p_org and c.source_kind in ('commercial','portal') and c.status in ('confirmed','breached') and s.status='overdue')
 insert into public.planning_reminders(organization_id,identity_key,title,due_at,event_id,lead_id,task_id,quote_id,visibility)
 select p_org,key,title,due,event_id,lead,task,quote,visibility from candidates
 on conflict(organization_id,identity_key) do update set due_at=excluded.due_at,visibility=excluded.visibility,resolved_at=null;
 perform set_config('decpro.planning_system',coalesce(previous,''),true);return jsonb_build_object('created_tasks',created,'refreshed_at',now());
end $$;
create function public.decpro_run_planning_automations(p_org uuid) returns jsonb language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_can_operate(p_org) then raise exception 'Tenant access denied' using errcode='42501';end if;return public.decpro_run_planning_internal(p_org);
end $$;
-- Database-maintenance entry point only. No browser/API/service_role EXECUTE.
-- A separately configured database scheduler can invoke this as its SQL owner.
create function public.decpro_run_all_planning_automations(p_limit integer default 100,p_after uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$ declare r record;n integer=0;last_id uuid;bounded integer=greatest(1,least(coalesce(p_limit,100),1000));begin
 for r in select id from public.organizations where status='active' and (p_after is null or id>p_after) order by id limit bounded loop perform public.decpro_run_planning_internal(r.id);n=n+1;last_id=r.id;end loop;
 return jsonb_build_object('processed',n,'next_after',case when n=bounded then last_id end);
end $$;
create function public.decpro_complete_commercial_task(p_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$ declare a public.commercial_activities;begin
 select * into a from public.commercial_activities where id=p_id;
 if not public.decpro_can_operate(a.organization_id) or a.task_state is null then raise exception 'Commercial task access denied' using errcode='42501';end if;
 if p_status is null or p_status not in ('pendente','concluido','ignorado') then raise exception 'Invalid commercial task status' using errcode='23514';end if;
 update public.commercial_activities set task_state=p_status where id=p_id and task_state is distinct from p_status;
 if found then perform public.decpro_commercial_audit(a.lead_id,'followup_task_changed','Tarefa comercial atualizada',jsonb_build_object('task_id',a.id,'status',p_status));end if;
end $$;

create function public.decpro_planning_summary(p_event uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_planning_event_access(p_event) then raise exception 'Planning access denied' using errcode='42501';end if;
 with t as(select * from public.event_tasks where event_id=p_event and public.decpro_planning_task_access(id)),counts as(select count(*) filter(where status<>'ignorado') as total,count(*) filter(where status='concluido') as completed,count(*) filter(where status in ('pendente','em_andamento')) as pending,count(*) filter(where status in ('pendente','em_andamento') and due_date<(now() at time zone 'America/Sao_Paulo')::date) as overdue,count(*) filter(where status='ignorado') as skipped from t)
 select jsonb_build_object('total',total,'completed',completed,'pending',pending,'overdue',overdue,'skipped',skipped,'progress',case when total=0 then 0 else round(100.0*completed/total) end,
 'days_to_event',(select event_date-(now() at time zone 'America/Sao_Paulo')::date from public.events where id=p_event),
 'guests',case when public.decpro_planning_event_access(p_event,true) then (select jsonb_build_object('registered',count(*),'confirmed',count(*) filter(where rsvp='confirmed'),'pending',count(*) filter(where rsvp='pending'),'declined',count(*) filter(where rsvp='declined'),'maybe',count(*) filter(where rsvp='maybe'),'companions',coalesce(sum(companions) filter(where rsvp<>'declined'),0),'children',count(*) filter(where age_group='child'),'seats',coalesce(sum(1+companions) filter(where rsvp<>'declined'),0)) from public.event_guests where event_id=p_event) end) into result from counts;return result;
end $$;
create function public.decpro_planning_page(p_event uuid,p_kind text default 'checklist',p_page integer default 1,p_search text default '',p_status text default '') returns jsonb language plpgsql stable security definer set search_path='' as $$ declare rows jsonb;total integer;header jsonb;offset_rows integer=(greatest(1,least(coalesce(p_page,1),100000))-1)*24;org uuid;begin
 if not public.decpro_planning_event_access(p_event) then raise exception 'Planning access denied' using errcode='42501';end if;
 select organization_id,jsonb_build_object('id',id,'organization_id',organization_id,'name',name,'event_type',event_type,'event_date',event_date,'venue',venue,'can_manage',public.decpro_planning_staff(id),'private_allowed',public.decpro_planning_event_access(id,true)) into org,header from public.events where id=p_event;
 if p_kind in ('checklist','timeline','tasks') then
 with filtered as(select t.* from public.event_tasks t where event_id=p_event and public.decpro_planning_task_access(id) and (p_status='' or status=p_status) and (p_search='' or concat_ws(' ',title,description) ilike '%'||left(p_search,100)||'%')),
 page as(select * from filtered order by due_date nulls last,sort_order,id limit 24 offset offset_rows)
 select (select count(*) from filtered),coalesce((select jsonb_agg(case when public.decpro_planning_staff(p_event) then to_jsonb(page) else to_jsonb(page)-'notes'-'completed_by'-'automation_key'-'organization_id' end order by due_date nulls last,sort_order,id) from page),'[]') into total,rows;
 elsif p_kind='day' then
 with filtered as(select * from public.event_day_schedule where event_id=p_event and public.decpro_planning_day_access(id)),page as(select * from filtered order by day_offset,start_time,id limit 24 offset offset_rows)
 select (select count(*) from filtered),coalesce((select jsonb_agg(to_jsonb(page)-'template_key'-'organization_id' order by day_offset,start_time,id) from page),'[]') into total,rows;
 elsif p_kind in ('guests','tables','groups') then
 if not public.decpro_planning_event_access(p_event,true) then raise exception 'Guest privacy access denied' using errcode='42501';end if;
 if p_kind='guests' then
 with filtered as(select g.*,gr.name as group_name,t.name as table_name from public.event_guests g left join public.event_guest_groups gr on gr.id=g.group_id left join public.event_tables t on t.id=g.table_id where g.event_id=p_event and (p_status='' or g.rsvp=p_status) and (p_search='' or concat_ws(' ',g.full_name,gr.name) ilike '%'||left(p_search,100)||'%')),page as(select * from filtered order by full_name,id limit 24 offset offset_rows)
 select (select count(*) from filtered),coalesce((select jsonb_agg(to_jsonb(page)-'creation_key'-'organization_id' order by full_name,id) from page),'[]') into total,rows;
 elsif p_kind='tables' then
 with filtered as(select t.*,(select coalesce(sum(1+companions),0) from public.event_guests where table_id=t.id and rsvp<>'declined') as occupied from public.event_tables t where event_id=p_event),page as(select * from filtered order by name,id limit 24 offset offset_rows)
 select (select count(*) from filtered),coalesce((select jsonb_agg(to_jsonb(page)-'organization_id' order by name,id) from page),'[]') into total,rows;
 else with page as(select id,name from public.event_guest_groups where event_id=p_event order by name,id limit 24 offset offset_rows) select (select count(*) from public.event_guest_groups where event_id=p_event),coalesce((select jsonb_agg(page) from page),'[]') into total,rows;end if;
 elsif p_kind='suppliers' then
 with services as(
 select t.id,t.title,t.description,t.service_state,t.provider_id,p.company_name,t.contract_id,'checklist'::text as source,t.service_state as status
 from public.event_tasks t left join public.provider_profiles p on p.id=t.provider_id where t.event_id=p_event and t.category_id is not null and (public.decpro_planning_staff(p_event) or public.decpro_planning_client(p_event))
 and not exists(select 1 from public.client_contracts c left join public.provider_profiles cp on cp.id=c.provider_id where c.event_id=p_event and c.status<>'cancelled' and coalesce(c.category_id,cp.category_id)=t.category_id)
 and not exists(select 1 from public.event_suppliers x join public.provider_categories cat on cat.name=x.category where x.event_id=p_event and cat.id=t.category_id)
 union all select x.id,x.category,x.category,null,s.provider_id,coalesce(s.company_name,s.name),null,'external',x.status from public.event_suppliers x join public.suppliers s on s.id=x.supplier_id where x.event_id=p_event and (public.decpro_planning_staff(p_event) or public.decpro_planning_client(p_event))
 and not exists(select 1 from public.client_contracts c where c.event_id=p_event and c.status<>'cancelled' and (c.supplier_id=s.id or (c.provider_id is not null and c.provider_id=s.provider_id)))
 union all select c.id,coalesce(cat.name,'Serviço'),c.description,null,c.provider_id,p.company_name,c.id,c.source_kind,c.status from public.client_contracts c left join public.provider_profiles p on p.id=c.provider_id left join public.provider_categories cat on cat.id=c.category_id where c.event_id=p_event and c.status<>'cancelled' and (public.decpro_planning_staff(p_event) or public.decpro_planning_client(p_event))
 ),page as(select * from services order by title,id limit 24 offset offset_rows)
 select (select count(*) from services),coalesce((select jsonb_agg(page) from page),'[]') into total,rows;
 elsif p_kind='history' then
 if not public.decpro_planning_staff(p_event) then raise exception 'Private audit access denied' using errcode='42501';end if;
 with page as(select id,action,system,details,created_at from public.planning_history where event_id=p_event order by created_at desc,id limit 24 offset offset_rows)
 select (select count(*) from public.planning_history where event_id=p_event),coalesce((select jsonb_agg(page order by created_at desc,id) from page),'[]') into total,rows;
 elsif p_kind='templates' then
 if not public.decpro_planning_staff(p_event) then raise exception 'Planning manager required' using errcode='42501';end if;
 with page as(select * from public.planning_templates where active and (organization_id is null or organization_id=org) order by kind,name,id limit 24 offset offset_rows)
 select (select count(*) from public.planning_templates where active and (organization_id is null or organization_id=org)),coalesce((select jsonb_agg(page) from page),'[]') into total,rows;
 else raise exception 'Invalid planning view' using errcode='23514';end if;
 return jsonb_build_object('event',header,'total',total,'rows',rows);
end $$;
create function public.decpro_planning_options(p_event uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare org uuid;result jsonb;begin
 if not public.decpro_planning_event_access(p_event) then raise exception 'Planning access denied' using errcode='42501';end if;
 select organization_id into org from public.events where id=p_event;
 select jsonb_build_object('members',case when public.decpro_planning_staff(p_event) then coalesce((select jsonb_agg(m) from(select m.user_id as id,coalesce(p.full_name,'Membro da equipe') as name from public.organization_members m left join public.profiles p on p.id=m.user_id where m.organization_id=org
 union select c.linked_user_id,c.full_name from public.events e join public.clients c on c.id=e.client_id where e.id=p_event and c.linked_user_id is not null
 union select m.user_id,coalesce(pr.full_name,'Profissional relacionado') from public.provider_profiles p join public.organization_members m on m.organization_id=p.organization_id left join public.profiles pr on pr.id=m.user_id where public.decpro_planning_related(p_event,p.id)
 union select p.owner_user_id,p.professional_name from public.provider_profiles p where p.owner_user_id is not null and public.decpro_planning_related(p_event,p.id)) m),'[]') else '[]'::jsonb end,
 'providers',case when public.decpro_planning_staff(p_event) then coalesce((select jsonb_agg(p) from(select id,company_name as name from public.provider_profiles where public.decpro_planning_related(p_event,id) order by company_name,id limit 100) p),'[]') else '[]'::jsonb end,
 'groups',case when public.decpro_planning_event_access(p_event,true) then coalesce((select jsonb_agg(g) from(select id,name from public.event_guest_groups where event_id=p_event order by name,id limit 100) g),'[]') else '[]'::jsonb end,
 'tables',case when public.decpro_planning_event_access(p_event,true) then coalesce((select jsonb_agg(t) from(select id,name,capacity from public.event_tables where event_id=p_event order by name,id limit 100) t),'[]') else '[]'::jsonb end,
 'categories',case when public.decpro_planning_staff(p_event) then coalesce((select jsonb_agg(c) from(select id,name from public.provider_categories order by name) c),'[]') else '[]'::jsonb end,
 'contracts',case when public.decpro_planning_staff(p_event) then coalesce((select jsonb_agg(c) from(select id,coalesce(title,description) as name from public.client_contracts where event_id=p_event and organization_id=org and status<>'cancelled' order by contract_date desc,id limit 100) c),'[]') else '[]'::jsonb end) into result;return result;
end $$;
create function public.decpro_planning_events_page(p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;
 with filtered as(select id,name,event_type,event_date from public.events where not is_draft and public.decpro_planning_event_access(id)),page as(select * from filtered order by event_date desc,id limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(to_jsonb(page)||jsonb_build_object('summary',public.decpro_planning_summary(id)) order by event_date desc,id) from page),'[]')) into result;return result;
end $$;
create function public.decpro_planning_dashboard(p_org uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;today date=(now() at time zone 'America/Sao_Paulo')::date;begin
 if p_org is not null and not public.decpro_can_operate(p_org) then raise exception 'Tenant access denied' using errcode='42501';end if;
 if p_org is null and not public.decpro_is_client() then raise exception 'Client identity required' using errcode='42501';end if;
 with visible as(select id,name,event_date from public.events where not is_draft and status not in ('cancelado','concluido') and (case when p_org is not null then organization_id=p_org else public.decpro_planning_client(id) end)),
 upcoming as(select id,title,description,due_date,event_id from public.event_tasks where event_id in(select id from visible) and status in ('pendente','em_andamento') and public.decpro_planning_task_access(id) order by due_date nulls last,id limit 3)
 select jsonb_build_object('upcoming',coalesce((select jsonb_agg(upcoming order by due_date nulls last,id) from upcoming),'[]'),
 'overdue_tasks',(select count(*) from public.event_tasks where event_id in(select id from visible) and status in ('pendente','em_andamento') and due_date<today and public.decpro_planning_task_access(id)),
 'events_pending',(select count(*) from visible e where exists(select 1 from public.event_tasks where event_id=e.id and status in ('pendente','em_andamento') and public.decpro_planning_task_access(id))),
 'next_event',(select to_jsonb(e)||jsonb_build_object('summary',public.decpro_planning_summary(e.id)) from visible e where event_date>=today order by event_date,id limit 1),
 'appointments',coalesce((select jsonb_agg(a) from(select id,title,appointment_date,appointment_time,event_id from public.appointments where event_id in(select id from visible) and appointment_date>=today and p_org is not null
 union all select d.id,d.activity,e.event_date+d.day_offset,d.start_time,d.event_id from public.event_day_schedule d join public.events e on e.id=d.event_id where d.event_id in(select id from visible) and p_org is null and public.decpro_planning_day_access(d.id) and e.event_date+d.day_offset>=today and d.status not in ('concluido','ignorado') order by appointment_date,id limit 3) a),'[]'),
 'followups',case when p_org is not null then (select jsonb_build_object('today',count(*) filter(where (next_contact at time zone 'America/Sao_Paulo')::date=today),'overdue',count(*) filter(where (next_contact at time zone 'America/Sao_Paulo')::date<today),'upcoming',count(*) filter(where (next_contact at time zone 'America/Sao_Paulo')::date>today)) from public.commercial_leads where organization_id=p_org and stage not in ('fechado','perdido')) end) into result;return result;
end $$;
create function public.decpro_commercial_followups(p_org uuid,p_bucket text default 'today',p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;today date=(now() at time zone 'America/Sao_Paulo')::date;begin
 if not public.decpro_can_operate(p_org) then raise exception 'Tenant access denied' using errcode='42501';end if;
 with filtered as(select id,title,next_contact,stage from public.commercial_leads where organization_id=p_org and stage not in ('fechado','perdido') and
 case p_bucket when 'overdue' then (next_contact at time zone 'America/Sao_Paulo')::date<today when 'upcoming' then (next_contact at time zone 'America/Sao_Paulo')::date>today else (next_contact at time zone 'America/Sao_Paulo')::date=today end),page as(select * from filtered order by next_contact,id limit 24 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*24)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page order by next_contact,id) from page),'[]'),
 'tasks',coalesce((select jsonb_agg(a) from(select id,lead_id,description,due_at from public.commercial_activities where organization_id=p_org and task_state='pendente' order by due_at,id limit 24) a),'[]')) into result;return result;
end $$;
create function public.decpro_planning_reminders_page(p_org uuid default null,p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if p_org is not null and not public.decpro_can_operate(p_org) then raise exception 'Tenant access denied' using errcode='42501';end if;
 if p_org is null and not public.decpro_is_client() then raise exception 'Client identity required' using errcode='42501';end if;
 with filtered as(select id,title,due_at,event_id,lead_id,task_id,quote_id from public.planning_reminders where resolved_at is null and dismissed_at is null and due_at<=now() and
 (case when p_org is not null then organization_id=p_org else visibility='client' and public.decpro_planning_client(event_id) and (task_id is null or public.decpro_planning_task_access(task_id)) end)),page as(select * from filtered order by due_at,id limit 24 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*24)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page order by due_at,id) from page),'[]')) into result;return result;
end $$;
create function public.decpro_dismiss_planning_reminder(p_id uuid) returns void language plpgsql security definer set search_path='' as $$ declare r public.planning_reminders;begin
 select * into r from public.planning_reminders where id=p_id;
 if r.id is null or not (public.decpro_can_operate(r.organization_id) or (r.visibility='client' and public.decpro_planning_client(r.event_id) and (r.task_id is null or public.decpro_planning_task_access(r.task_id)))) then raise exception 'Reminder access denied' using errcode='42501';end if;
 update public.planning_reminders set dismissed_at=now(),dismissed_by=auth.uid() where id=p_id and dismissed_at is null;
end $$;

create function public.decpro_planning_asset_access(p_name text,p_write boolean default false) returns boolean language plpgsql stable security definer set search_path='' as $$ declare tid uuid;org uuid;begin
 if auth.uid() is null or p_name is null or p_name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.optimized\.webp$' then return false;end if;
 begin tid=split_part(p_name,'/',2)::uuid;org=split_part(p_name,'/',1)::uuid;exception when invalid_text_representation then return false;end;
 return public.decpro_planning_task_access(tid) and exists(select 1 from public.event_tasks where id=tid and organization_id=org) and (not p_write or split_part(p_name,'/',3)=auth.uid()::text);
end $$;
create function public.decpro_take_planning_upload(p_task uuid) returns boolean language plpgsql security definer set search_path='' as $$ declare accepted boolean;begin
 if not public.decpro_planning_task_access(p_task) then return false;end if;
 insert into public.decpro_operation_attempts as a values(auth.uid(),'upload',1,clock_timestamp()) on conflict(user_id,action) do update set
 attempts=case when a.window_started_at<=clock_timestamp()-interval '10 minutes' then 1 else a.attempts+1 end,
 window_started_at=case when a.window_started_at<=clock_timestamp()-interval '10 minutes' then clock_timestamp() else a.window_started_at end
 where a.attempts<60 or a.window_started_at<=clock_timestamp()-interval '10 minutes' returning true into accepted;return coalesce(accepted,false);
end $$;
create function public.decpro_attach_planning_image(p_task uuid,p_path text) returns uuid language plpgsql security definer set search_path='' as $$ declare result uuid;eid uuid;begin
 if not public.decpro_planning_asset_access(p_path,true) or split_part(p_path,'/',2)<>p_task::text or not exists(select 1 from storage.objects where bucket_id='decpro-planning' and name=p_path) then raise exception 'Private planning image required' using errcode='42501';end if;
 insert into public.event_task_attachments(organization_id,task_id,uploaded_by,path) select organization_id,id,auth.uid(),p_path from public.event_tasks where id=p_task returning id into result;
 select event_id into eid from public.event_tasks where id=p_task;perform public.decpro_planning_audit(eid,'task_attachment_added',p_task);return result;
end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('decpro-planning','decpro-planning',false,3145728,array['image/webp']) on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy planning_asset_read on storage.objects for select to authenticated using(bucket_id='decpro-planning' and public.decpro_planning_asset_access(name));
create policy planning_asset_insert on storage.objects for insert to authenticated with check(bucket_id='decpro-planning' and public.decpro_planning_asset_access(name,true));
create policy planning_asset_delete on storage.objects for delete to authenticated using(bucket_id='decpro-planning' and public.decpro_planning_asset_access(name,true) and not exists(select 1 from public.event_task_attachments where path=name));
create policy planning_asset_boundary on storage.objects as restrictive for all to public using(bucket_id<>'decpro-planning' or public.decpro_planning_asset_access(name)) with check(bucket_id<>'decpro-planning' or public.decpro_planning_asset_access(name,true));
create policy planning_asset_no_overwrite on storage.objects as restrictive for update to public using(bucket_id<>'decpro-planning') with check(bucket_id<>'decpro-planning');
create policy planning_asset_delete_boundary on storage.objects as restrictive for delete to public using(bucket_id<>'decpro-planning' or (public.decpro_planning_asset_access(name,true) and not exists(select 1 from public.event_task_attachments where path=name)));

do $$ declare t text;begin
 foreach t in array array['planning_templates','event_day_schedule','event_guest_groups','event_tables','event_guests','event_task_comments','event_task_attachments','planning_history','planning_automation_rules','planning_reminders'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create trigger planning_quota before insert or update or delete on public.%I for each statement execute function public.decpro_limit_write()',t);
 end loop;
end $$;
create policy planning_templates_read on public.planning_templates for select to authenticated using(organization_id is null or public.decpro_can_operate(organization_id));
create policy planning_rules_read on public.planning_automation_rules for select to authenticated using(organization_id is null or public.decpro_can_operate(organization_id));
create policy planning_schedule_read on public.event_day_schedule for select to authenticated using(public.decpro_planning_day_access(id));
create policy planning_groups_read on public.event_guest_groups for select to authenticated using(public.decpro_planning_event_access(event_id,true));
create policy planning_tables_read on public.event_tables for select to authenticated using(public.decpro_planning_event_access(event_id,true));
create policy planning_guests_read on public.event_guests for select to authenticated using(public.decpro_planning_event_access(event_id,true));
create policy planning_comments_read on public.event_task_comments for select to authenticated using(public.decpro_planning_task_access(task_id));
create policy planning_attachments_read on public.event_task_attachments for select to authenticated using(public.decpro_planning_task_access(task_id));
create policy planning_history_read on public.planning_history for select to authenticated using(public.decpro_planning_staff(event_id));
create policy planning_reminders_read on public.planning_reminders for select to authenticated using(public.decpro_can_operate(organization_id) or (visibility='client' and public.decpro_planning_client(event_id) and (task_id is null or public.decpro_planning_task_access(task_id))));
-- Raw legacy notes stay staff-only; client/provider task DTOs are delivered by
-- narrow SECURITY DEFINER RPCs after explicit per-task authorization.
create policy planning_task_boundary on public.event_tasks as restrictive for select to authenticated using(public.decpro_planning_staff(event_id));

-- Revoke defaults from every new function; grant only the guarded public API
-- and boolean RLS helpers. The scheduled maintenance entry is SQL-owner-only.
do $$ declare f record;begin
 for f in select p.oid::regprocedure signature,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and
 (p.proname like 'decpro_planning_%' or p.proname in ('decpro_save_planning_task','decpro_set_planning_task_status','decpro_comment_planning_task','decpro_save_event_schedule','decpro_set_event_schedule_status','decpro_save_event_guest','decpro_move_event_guest','decpro_save_event_seating','decpro_remove_planning_record','decpro_save_planning_template','decpro_apply_planning_template_internal','decpro_apply_planning_template','decpro_save_planning_rule','decpro_run_planning_internal','decpro_run_planning_automations','decpro_run_all_planning_automations','decpro_complete_commercial_task','decpro_commercial_followups','decpro_dismiss_planning_reminder','decpro_take_planning_upload','decpro_attach_planning_image')) loop
 execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
 if f.proname not in ('decpro_planning_audit','decpro_planning_task_guard','decpro_planning_task_history','decpro_planning_seating_guard','decpro_planning_seating_check','decpro_planning_private_history','decpro_planning_event_trigger','decpro_planning_rule','decpro_planning_remind','decpro_planning_action_automation','decpro_apply_planning_template_internal','decpro_run_planning_internal','decpro_run_all_planning_automations') then execute format('grant execute on function %s to authenticated',f.signature);end if;
 end loop;
end $$;
revoke all on function public.decpro_service_checklist_state() from public,anon,authenticated;
-- Tag future intake service tasks at their existing creation point. Keep its
-- signature, tenant checks, atomic finalization and idempotency unchanged.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_save_event_intake(uuid,uuid,jsonb,boolean)'::regprocedure;
 body=replace(original,'event_id,description,status,category_id,service_state,notes)','event_id,description,status,category_id,service_state,notes,origin)');
 if body=original then raise exception 'Intake task origin columns extension failed';end if;original=body;
 body=replace(body,'when need_state=''evaluating'' then ''Ainda avaliando'' else null end);','when need_state=''evaluating'' then ''Ainda avaliando'' else null end,''intake'');');
 if body=original then raise exception 'Intake task origin values extension failed';end if;
 execute format('create or replace function public.decpro_save_event_intake(p_organization uuid,p_event uuid,p_data jsonb,p_finalize boolean default false) returns uuid language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
notify pgrst,'reload schema';
commit;



