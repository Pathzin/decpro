-- Client branch of decpro_planning_dashboard: start from the caller's own events
-- instead of calling decpro_planning_client() for every event of the platform and
-- decpro_planning_task_access() for every task. Same visibility rules, written
-- inline: the client sees every task and schedule item of their personal events
-- and the non-internal ones of events a company manages for them. The
-- organization branch is unchanged (its operator already sees everything).
begin;

create index if not exists event_tasks_event_status_due on public.event_tasks (event_id, status, due_date, id);

create or replace function public.decpro_planning_dashboard(p_org uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;today date=(now() at time zone 'America/Sao_Paulo')::date;personal uuid=public.decpro_personal_organization();begin
 if p_org is not null and not public.decpro_can_operate(p_org) then raise exception 'Tenant access denied' using errcode='42501';end if;
 if p_org is null and not public.decpro_is_client() then raise exception 'Client identity required' using errcode='42501';end if;
 with mine as(
  -- Same two paths as decpro_planning_client: linked client record, or a recognized contract.
  select e.id from public.clients c join public.events e on e.client_id=c.id
  where p_org is null and c.linked_user_id=auth.uid()
  union
  select e.id from public.client_contracts k join public.events e on e.id=k.event_id and e.organization_id=k.organization_id and e.client_id=k.external_client_id
  join public.clients c on c.id=e.client_id and c.linked_user_id is null
  where p_org is null and k.client_id=auth.uid() and k.source_kind in ('existing','commercial') and k.status in ('confirmed','completed','breached')),
 visible as(
  select e.id,e.name,e.event_date,p_org is not null or e.organization_id=personal as full_access from public.events e
  where not e.is_draft and e.status not in ('cancelado','concluido') and (case when p_org is not null then e.organization_id=p_org
   else e.id in(select id from mine) and exists(select 1 from public.organizations o where o.id=e.organization_id and o.status='active') end)),
 open_tasks as(
  select t.id,t.title,t.description,t.due_date,t.event_id from public.event_tasks t join visible v on v.id=t.event_id
  where t.status in ('pendente','em_andamento') and (v.full_access or t.visibility<>'internal')),
 upcoming as(select * from open_tasks order by due_date nulls last,id limit 3)
 select jsonb_build_object('upcoming',coalesce((select jsonb_agg(upcoming order by due_date nulls last,id) from upcoming),'[]'),
 'overdue_tasks',(select count(*) from open_tasks where due_date<today),
 'events_pending',(select count(distinct event_id) from open_tasks),
 'next_event',(select jsonb_build_object('id',e.id,'name',e.name,'event_date',e.event_date)||jsonb_build_object('summary',public.decpro_planning_summary(e.id)) from visible e where event_date>=today order by event_date,id limit 1),
 'appointments',coalesce((select jsonb_agg(a) from(select id,title,appointment_date,appointment_time,event_id from public.appointments where event_id in(select id from visible) and appointment_date>=today and p_org is not null
 union all select d.id,d.activity,e.event_date+d.day_offset,d.start_time,d.event_id from public.event_day_schedule d join visible e on e.id=d.event_id where p_org is null and (e.full_access or d.visibility<>'internal') and e.event_date+d.day_offset>=today and d.status not in ('concluido','ignorado') order by appointment_date,id limit 3) a),'[]'),
 'followups',case when p_org is not null then (select jsonb_build_object('today',count(*) filter(where (next_contact at time zone 'America/Sao_Paulo')::date=today),'overdue',count(*) filter(where (next_contact at time zone 'America/Sao_Paulo')::date<today),'upcoming',count(*) filter(where (next_contact at time zone 'America/Sao_Paulo')::date>today)) from public.commercial_leads where organization_id=p_org and stage not in ('fechado','perdido')) end) into result;return result;
end $$;

notify pgrst,'reload schema';
commit;
