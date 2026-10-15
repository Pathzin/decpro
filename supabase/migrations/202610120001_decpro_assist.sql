-- 6A: bounded, authorized, read-only context. No conversations or model credentials stored.
begin;
create table decpro_private.assist_usage (
 scope text not null check(scope in ('user','organization')),subject_id uuid not null,day date not null,
 attempts integer not null default 0,window_attempts integer not null default 0,window_started_at timestamptz not null default now(),
 primary key(scope,subject_id,day)
);
alter table decpro_private.assist_usage enable row level security;
revoke all on decpro_private.assist_usage from public,anon,authenticated,service_role;
create function public.decpro_assist_identity() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare kind text;org uuid;begin
 if auth.uid() is null then raise exception 'Assist identity required' using errcode='42501';end if;
 select account_type into kind from public.decpro_accounts where user_id=auth.uid();
 if kind='client' then
  if not public.decpro_is_client() or not exists(select 1 from public.client_profiles where user_id=auth.uid()) then raise exception 'Client profile required' using errcode='42501';end if;
 else
  select m.organization_id into org from public.organization_members m join public.organizations o on o.id=m.organization_id where m.user_id=auth.uid() and o.status='active' and public.decpro_can_operate(o.id) order by m.organization_id limit 1;
  if org is null and not exists(select 1 from public.provider_profiles p where public.decpro_manage_provider(p.id)) then raise exception 'Active workspace required' using errcode='42501';end if;
  kind=case when kind='provider' then 'provider' else 'decorator' end;
 end if;
 return jsonb_build_object('account_type',kind,'organization_id',org);
end $$;
create function public.decpro_take_assist_turn() returns boolean language plpgsql security definer set search_path='' as $$
declare identity jsonb;org uuid;r decpro_private.assist_usage;today date=(now() at time zone 'America/Sao_Paulo')::date;begin
 identity=public.decpro_assist_identity();org=(identity->>'organization_id')::uuid;
 -- Common order for all callers, including multiple members of an organization.
 if org is not null then perform pg_advisory_xact_lock(hashtextextended('assist-org:'||org,0));end if;
 perform pg_advisory_xact_lock(hashtextextended('assist-user:'||auth.uid(),0));
 insert into decpro_private.assist_usage(scope,subject_id,day) values('user',auth.uid(),today) on conflict do nothing;
 select * into r from decpro_private.assist_usage where scope='user' and subject_id=auth.uid() and day=today;
 if r.attempts>=40 or (r.window_started_at>now()-interval '10 minutes' and r.window_attempts>=6) then return false;end if;
 if org is not null then
  insert into decpro_private.assist_usage(scope,subject_id,day) values('organization',org,today) on conflict do nothing;
  select * into r from decpro_private.assist_usage where scope='organization' and subject_id=org and day=today;
  if r.attempts>=600 or (r.window_started_at>now()-interval '10 minutes' and r.window_attempts>=60) then return false;end if;
 end if;
 update decpro_private.assist_usage set attempts=attempts+1,window_attempts=case when window_started_at<=now()-interval '10 minutes' then 1 else window_attempts+1 end,window_started_at=case when window_started_at<=now()-interval '10 minutes' then now() else window_started_at end
 where day=today and ((scope='user' and subject_id=auth.uid()) or (scope='organization' and subject_id=org));return true;
end $$;
create function public.decpro_assist_context(p_tool text,p_event uuid default null,p_category text default '') returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare identity jsonb;org uuid;client boolean;staff boolean=false;e public.events;result jsonb;cp public.client_profiles;ranked jsonb;today date=(now() at time zone 'America/Sao_Paulo')::date;begin
 identity=public.decpro_assist_identity();org=(identity->>'organization_id')::uuid;client=identity->>'account_type'='client';
 if p_tool not in ('get_event_summary','get_pending_tasks','get_budget_summary','get_upcoming_events','get_pending_followups','get_contract_summary','get_inventory_conflicts','get_guest_summary','search_available_providers','get_operation_summary','get_notification_summary') then raise exception 'Unknown Assist tool' using errcode='23514';end if;
 if p_event is not null then
  select * into e from public.events where id=p_event and not is_draft;
  if e.id is null or (client and not public.decpro_planning_client(e.id)) or (not client and not (public.decpro_planning_staff(e.id) or public.decpro_planning_event_access(e.id))) then raise exception 'Assist event access denied' using errcode='42501';end if;
  -- Staff contexts must use the currently resolved organization, never another membership selected by input.
  if not client and public.decpro_planning_staff(e.id) and e.organization_id is distinct from org then raise exception 'Assist workspace mismatch' using errcode='42501';end if;
 end if;
 if p_tool in ('get_event_summary','get_pending_tasks','get_guest_summary','get_operation_summary') and e.id is null then raise exception 'Select an authorized event' using errcode='23514';end if;
 if p_tool='get_event_summary' then
  result=jsonb_build_object('event_date',e.event_date,'event_type',e.event_type,'status',e.status,'planning',public.decpro_planning_summary(e.id));
 elsif p_tool='get_pending_tasks' then
  staff=not client and public.decpro_planning_staff(e.id);
  select jsonb_build_object('total',count(*),'overdue',count(*) filter(where t.due_date<today),'rows',coalesce((select jsonb_agg(x) from(select left(coalesce(title,description),160) as title,due_date,status,priority from public.event_tasks where event_id=e.id and status in ('pendente','em_andamento') and (staff or (client and visibility<>'internal') or (not staff and not client and public.decpro_planning_task_access(id))) order by due_date nulls last,id limit 12) x),'[]')) into result
  from public.event_tasks t where t.event_id=e.id and t.status in ('pendente','em_andamento') and (staff or (client and t.visibility<>'internal') or (not staff and not client and public.decpro_planning_task_access(t.id)));
 elsif p_tool='get_budget_summary' then
  if client then result=public.decpro_client_summary();
  elsif e.id is not null and public.decpro_planning_staff(e.id) then
   select jsonb_build_object('expected_budget',e.expected_budget,'contracted_expenses',coalesce(sum(total),0)) into result from public.client_contracts where event_id=e.id and organization_id=org and source_kind='existing' and status in ('confirmed','completed','breached');
  else raise exception 'Budget scope required' using errcode='42501';end if;
 elsif p_tool='get_upcoming_events' then
  select jsonb_build_object('rows',coalesce(jsonb_agg(x),'[]')) into result from(select event_date,event_type,status from public.events where not is_draft and status not in ('cancelado','concluido') and event_date>=today and (case when client then public.decpro_planning_client(id) when org is not null then organization_id=org else public.decpro_planning_event_access(id) end) order by event_date,id limit 5) x;
 elsif p_tool='get_pending_followups' then
  if client or org is null then raise exception 'Commercial scope denied' using errcode='42501';end if;
  select jsonb_build_object('today',count(*) filter(where (next_contact at time zone 'America/Sao_Paulo')::date=today),'overdue',count(*) filter(where (next_contact at time zone 'America/Sao_Paulo')::date<today),'unanswered_proposals',(select count(*) from public.quotes where organization_id=org and is_commercial and public.decpro_proposal_status(proposal_state,expires_on) in ('sent','viewed'))) into result from public.commercial_leads where organization_id=org and stage not in ('fechado','perdido');
 elsif p_tool='get_contract_summary' then
  with contracts as materialized(select c.id,c.total,c.final_due_date,c.status from public.client_contracts c where public.decpro_contract_member(c.id) and c.status in ('confirmed','completed','breached') and (case when client then c.client_id=auth.uid() when org is not null then c.organization_id=org else public.decpro_contract_manager(c.id) end) and (p_event is null or c.event_id=p_event)),
  paid as(select p.contract_id,sum(p.amount) as amount from public.contract_payments p join contracts c on c.id=p.contract_id where p.status='confirmed' group by p.contract_id),
  installments as(select i.contract_id,i.id,i.amount,i.due_date,coalesce(i.sequence,row_number() over(partition by i.contract_id order by i.due_date,i.id)::integer) as sequence from public.contract_installments i join contracts c on c.id=i.contract_id where i.cancelled_at is null),
  scheduled as(select * from installments union all select c.id,null,c.total-coalesce(sum(i.amount),0),c.final_due_date,2147483647 from contracts c left join installments i on i.contract_id=c.id group by c.id,c.total,c.final_due_date having c.total>coalesce(sum(i.amount),0)),
  allocation as(select s.*,coalesce(sum(s.amount) over(partition by s.contract_id order by s.due_date,s.sequence,s.id rows between unbounded preceding and 1 preceding),0) as previous from scheduled s),
  balances as(select c.status,a.due_date,greatest(0,a.amount-least(a.amount,greatest(0,coalesce(p.amount,0)-a.previous))) as balance from allocation a join contracts c on c.id=a.contract_id left join paid p on p.contract_id=c.id)
  select jsonb_build_object('contracts',(select count(*) from contracts),'contracted',coalesce((select sum(total) from contracts),0),'paid',coalesce((select sum(amount) from paid),0),'balance',coalesce((select sum(total) from contracts),0)-coalesce((select sum(amount) from paid),0),'overdue',coalesce((select sum(balance) from balances where balance>0 and due_date<today),0),'next_due',(select min(due_date) from balances where balance>0 and status in ('confirmed','breached'))) into result;
 elsif p_tool='get_inventory_conflicts' then
  if client or org is null then raise exception 'Inventory scope denied' using errcode='42501';end if;
  select jsonb_build_object('conflicts',count(*),'rows',coalesce((select jsonb_agg(x) from(select left(i.name,160) as item,i.total_quantity,public.decpro_inventory_unavailable(i.id) as unavailable,public.decpro_reservation_peak(i.id) as reserved_peak from public.inventory_items i where i.organization_id=org and public.decpro_reservation_peak(i.id)>i.total_quantity-public.decpro_inventory_unavailable(i.id) order by i.id limit 12) x),'[]')) into result from public.inventory_items i where i.organization_id=org and public.decpro_reservation_peak(i.id)>i.total_quantity-public.decpro_inventory_unavailable(i.id);
 elsif p_tool='get_guest_summary' then
  if not public.decpro_planning_event_access(e.id,true) then raise exception 'Guest aggregate access denied' using errcode='42501';end if;
  result=public.decpro_planning_summary(e.id)->'guests';
 elsif p_tool='get_operation_summary' then
  if client or not public.decpro_planning_staff(e.id) then raise exception 'Operation scope denied' using errcode='42501';end if;
  select jsonb_build_object('reserved_units',coalesce(sum(quantity),0),'unpicked_units',coalesce(sum(greatest(0,quantity-coalesce((progress->>'picked')::integer,0))),0),'unreturned_loaded_units',coalesce(sum(greatest(0,coalesce((progress->>'loaded')::integer,0)-coalesce((progress->>'returned')::integer,0))),0),'loads',(select count(*) from public.event_loads where event_id=e.id and organization_id=org)) into result from public.inventory_reservations where event_id=e.id and organization_id=org and checked_at is null;
 elsif p_tool='get_notification_summary' then
  result=public.decpro_notifications_page(1);result=jsonb_build_object('total',result->'total','unread',result->'unread');
 elsif p_tool='search_available_providers' then
  if not client then raise exception 'Client discovery required' using errcode='42501';end if;
  if not exists(select 1 from public.provider_categories where id=p_category) then raise exception 'Category required' using errcode='23514';end if;
  select * into cp from public.client_profiles where user_id=auth.uid();
  -- Reuse the deterministic read engine directly: the marketplace wrapper
  -- records search analytics, which must not be a side effect of Assist tools.
  ranked=public.decpro_rank_providers(p_category,coalesce(e.city,cp.city,''),coalesce(e.state,cp.state,''),'',coalesce(e.event_date,cp.event_date),greatest(0,(public.decpro_client_summary()->>'remaining')::numeric),true,null,null,null,'','recommended',1,false);
  select jsonb_build_object('total',ranked->'total','date',ranked->'date','rows',coalesce(jsonb_agg(x),'[]')) into result from(select value->>'company_name' as company,value->>'category_name' as category,value->>'city' as city,value->'starting_price' as starting_price,value->>'date_availability' as availability,value->'recommendation_reasons' as reasons from jsonb_array_elements(ranked->'rows') with ordinality r(value,n) where n<=3) x;
 end if;
 return jsonb_build_object('tool',p_tool,'as_of',today,'data',result,'limited',true);
end $$;
-- Explicit small public tools, sharing only internal authorization/projection.
do $$ declare t text;begin
 foreach t in array array['get_event_summary','get_pending_tasks','get_budget_summary','get_upcoming_events','get_pending_followups','get_contract_summary','get_inventory_conflicts','get_guest_summary','search_available_providers','get_operation_summary','get_notification_summary'] loop
  execute format('create function public.decpro_assist_%I(p_event uuid default null,p_category text default '''') returns jsonb language sql volatile security definer set search_path='''' as $fn$ select public.decpro_assist_context(%L,p_event,p_category); $fn$',t,t);
 end loop;
end $$;
do $$ declare f record;begin
 for f in select p.oid::regprocedure as signature,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and (p.proname like 'decpro_assist_%' or p.proname='decpro_take_assist_turn') loop
  execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
  if f.proname<>'decpro_assist_context' then execute format('grant execute on function %s to authenticated',f.signature);end if;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
