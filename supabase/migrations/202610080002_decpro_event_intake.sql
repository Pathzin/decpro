-- Phase 1: extend existing tenant resources; no new client/event/contract copies.
-- Apply after the security migrations. No remote data is removed.
begin;
alter table public.clients add column if not exists whatsapp text,
 add column if not exists city text, add column if not exists state text,
 add column if not exists address text, add column if not exists is_draft boolean not null default false,
 add column if not exists linked_user_id uuid references public.client_profiles(user_id);
alter table public.clients alter column full_name drop not null, alter column phone drop not null;
alter table public.events add column if not exists is_draft boolean not null default false,
 add column if not exists end_time time, add column if not exists city text, add column if not exists state text,
 add column if not exists client_source text, add column if not exists commercial_stage text,
 add column if not exists intake_data jsonb, add column if not exists intake_key uuid;
alter table public.events alter column name drop not null, alter column principal_name drop not null,
 alter column event_type drop not null, alter column event_date drop not null, alter column venue drop not null;
alter table public.suppliers add column if not exists provider_id uuid references public.provider_profiles(id),
 add column if not exists company_name text;
alter table public.event_tasks add column if not exists category_id text references public.provider_categories(id),
 add column if not exists service_state text;
alter table public.client_contracts add column if not exists organization_id uuid references public.organizations(id),
 add column if not exists external_client_id uuid,
 add column if not exists supplier_id uuid,
 add column if not exists source_kind text not null default 'portal',
 add column if not exists notes text;
alter table public.client_contracts alter column client_id drop not null, alter column provider_id drop not null,
 alter column final_due_date drop not null;
alter table public.transactions add column if not exists source_contract_id uuid references public.client_contracts(id);
create table if not exists public.event_intake_options (
 kind text not null check(kind in ('type','source','stage')), id text not null,
 label text not null, position integer not null default 0, primary key(kind,id)
);
insert into public.event_intake_options(kind,id,label,position) values
 ('type','Casamento','Casamento',1),('type','Aniversário','Aniversário',2),('type','Debutante','Debutante',3),('type','Formatura','Formatura',4),('type','Corporativo','Corporativo',5),('type','Chá revelação','Chá revelação',6),('type','Noivado','Noivado',7),('type','Outro','Outro',8),
 ('source','DecPro','DecPro',1),('source','Instagram','Instagram',2),('source','WhatsApp','WhatsApp',3),('source','Google','Google',4),('source','Indicação','Indicação',5),('source','Cliente antigo','Cliente antigo',6),('source','Evento','Evento',7),('source','Outro','Outro',8),
 ('stage','primeiro_contato','Primeiro contato',1),('stage','reuniao_marcada','Reunião marcada',2),('stage','necessidades','Levantando necessidades',3),('stage','orcamento','Orçamento',4),('stage','proposta','Proposta',5),('stage','negociacao','Negociação',6),('stage','fechado','Fechado',7),('stage','perdido','Perdido',8)
 on conflict do nothing;
alter table public.event_intake_options enable row level security;
revoke all on public.event_intake_options from public,anon,authenticated;
grant select on public.event_intake_options to authenticated;
drop policy if exists intake_options_read on public.event_intake_options;
create policy intake_options_read on public.event_intake_options for select to authenticated using(true);
do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.clients'::regclass and conname='intake_client_name') then
  alter table public.clients add constraint intake_client_name check(is_draft or full_name is not null);
  alter table public.events add constraint intake_event_required check(is_draft or (name is not null and event_type is not null and event_date is not null and principal_name is not null));
  alter table public.client_contracts add constraint intake_contract_source check(source_kind in ('portal','existing') and (source_kind='existing' or (client_id is not null and provider_id is not null and final_due_date is not null)) and (source_kind='portal' or (organization_id is not null and external_client_id is not null and event_id is not null and supplier_id is not null)));
  alter table public.client_contracts add constraint intake_contract_client foreign key(organization_id,external_client_id) references public.clients(organization_id,id);
  alter table public.client_contracts add constraint intake_contract_event foreign key(organization_id,event_id) references public.events(organization_id,id);
  alter table public.client_contracts add constraint intake_contract_supplier foreign key(organization_id,supplier_id) references public.suppliers(organization_id,id);
  alter table public.event_tasks add constraint intake_service_state check(service_state is null or service_state in ('defined','missing','evaluating','not_needed'));
 end if;
end $$;
create unique index if not exists intake_task_category on public.event_tasks(organization_id,event_id,category_id) where category_id is not null;
create index if not exists intake_clients_link on public.clients(linked_user_id,organization_id) where linked_user_id is not null;
create index if not exists intake_events_drafts on public.events(organization_id,is_draft,updated_at desc,id);
create unique index if not exists intake_events_key on public.events(organization_id,intake_key) where intake_key is not null;
create index if not exists intake_contracts_event on public.client_contracts(organization_id,event_id) where organization_id is not null;
create unique index if not exists intake_contract_transactions on public.transactions(source_contract_id,status) where source_contract_id is not null;
drop policy if exists intake_contract_tenant on public.client_contracts;
create policy intake_contract_tenant on public.client_contracts for select to authenticated using(organization_id is not null and public.decpro_can_operate(organization_id));
drop policy if exists intake_contract_boundary on public.client_contracts;
create policy intake_contract_boundary on public.client_contracts as restrictive for select to authenticated using(source_kind<>'existing' or public.decpro_can_operate(organization_id) or (client_id=auth.uid() and public.decpro_is_client()));
create or replace function public.decpro_contract_member(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.client_contracts c where c.id=p_id and
  case when c.source_kind='existing' then public.decpro_can_operate(c.organization_id) or (c.client_id=auth.uid() and public.decpro_is_client())
  else (c.client_id=auth.uid() and public.decpro_is_client()) or public.decpro_manage_provider(c.provider_id) end)
$$;
revoke all on function public.decpro_contract_member(uuid) from public,anon;
grant execute on function public.decpro_contract_member(uuid) to authenticated;

create or replace function public.decpro_normalize_cpf(p_value text) returns text
language plpgsql immutable set search_path='' as $$
declare digits text; total integer; pos integer; check_digit integer; begin
 if nullif(trim(p_value),'') is null then return null;end if;
 if p_value ~ '[^0-9.\-\s]' then raise exception 'Invalid CPF' using errcode='23514';end if;
 digits=regexp_replace(p_value,'\D','','g');
 if length(digits)<>11 or digits=repeat(substr(digits,1,1),11) then raise exception 'Invalid CPF' using errcode='23514';end if;
 for pos in 10..11 loop
  total=0;for check_digit in 1..pos-1 loop total=total+substr(digits,check_digit,1)::int*(pos+1-check_digit);end loop;
  total=(total*10)%11;if total=10 then total=0;end if;
  if total<>substr(digits,pos,1)::int then raise exception 'Invalid CPF' using errcode='23514';end if;
 end loop;return digits;
end $$;
revoke all on function public.decpro_normalize_cpf(text) from public,anon;
grant execute on function public.decpro_normalize_cpf(text) to authenticated;
create or replace function public.decpro_intake_client_guard() returns trigger
language plpgsql security definer set search_path='' as $$ begin
 if tg_op='INSERT' or new.document_number is distinct from old.document_number then new.document_number=public.decpro_normalize_cpf(new.document_number);end if;
 if auth.uid() is not null and new.linked_user_id is not null and (tg_op='INSERT' or new.linked_user_id is distinct from old.linked_user_id) then
  if not exists(select 1 from auth.users u join public.client_profiles cp on cp.user_id=u.id join public.decpro_accounts a on a.user_id=u.id where u.id=new.linked_user_id and a.account_type='client' and lower(trim(u.email))=lower(trim(new.email))) then raise exception 'Client link denied' using errcode='42501';end if;
 end if;return new;
end $$;
revoke all on function public.decpro_intake_client_guard() from public,anon,authenticated;
drop trigger if exists intake_client_guard on public.clients;
create trigger intake_client_guard before insert or update on public.clients for each row execute function public.decpro_intake_client_guard();

create or replace function public.decpro_link_external_client(p_organization uuid,p_client uuid,p_email text,p_confirm boolean) returns void
language plpgsql security definer set search_path='' as $$ declare uid uuid; c public.clients;begin
 if not public.decpro_can_operate(p_organization) or p_confirm is distinct from true then raise exception 'Client link denied' using errcode='42501';end if;
 select * into c from public.clients where id=p_client and organization_id=p_organization for update;
 if c.id is null or nullif(trim(p_email),'') is null or lower(trim(c.email)) is distinct from lower(trim(p_email)) then raise exception 'Client link denied' using errcode='42501';end if;
 select u.id into uid from auth.users u join public.client_profiles cp on cp.user_id=u.id join public.decpro_accounts a on a.user_id=u.id where lower(trim(u.email))=lower(trim(p_email)) and a.account_type='client';
 if uid is null or (c.linked_user_id is not null and c.linked_user_id<>uid) then raise exception 'Client account unavailable' using errcode='42501';end if;
 update public.clients set linked_user_id=uid where id=c.id;
 update public.client_contracts set client_id=uid where organization_id=p_organization and external_client_id=c.id and source_kind='existing';
end $$;
revoke all on function public.decpro_link_external_client(uuid,uuid,text,boolean) from public,anon;
grant execute on function public.decpro_link_external_client(uuid,uuid,text,boolean) to authenticated;

create or replace function public.decpro_event_recommendations(p_organization uuid,p_category text,p_city text default '',p_state text default '',p_budget numeric default null,p_page integer default 1,p_search text default '') returns jsonb
language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 with eligible as (
  select p.id,p.professional_name,p.company_name,p.category_id,p.city,p.state,p.description,p.starting_price,p.whatsapp,
   exists(select 1 from public.provider_partnerships r join public.provider_profiles owner on owner.id=r.provider_id where owner.organization_id=p_organization and r.partner_id=p.id) as partner,
   (lower(p.city)=lower(trim(p_city)) and (p_state='' or p.state=upper(p_state))) as local,
   exists(select 1 from public.provider_service_areas a where a.provider_id=p.id and lower(a.city)=lower(trim(p_city)) and (p_state='' or a.state=upper(p_state))) as serves_region
  from public.provider_profiles p where p.category_id=p_category and public.decpro_visible_provider(p.id)
   and (p.organization_id is null or p.organization_id<>p_organization)
   and (p_search='' or concat_ws(' ',p.company_name,p.professional_name) ilike '%'||left(p_search,100)||'%')
 ), filtered as(select * from eligible where partner or p_city='' or local or serves_region),
 ranked as(select *,case when partner then 0 when local then 1 else 2 end as priority from filtered),
 page as(select * from ranked order by priority,case when p_budget is not null and starting_price<=p_budget then 0 else 1 end,company_name,id limit 12 offset (greatest(1,least(coalesce(p_page,1),100000))-1)*12)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page order by priority,case when p_budget is not null and starting_price<=p_budget then 0 else 1 end,company_name,id) from page),'[]'::jsonb)) into result;return result;
end $$;
revoke all on function public.decpro_event_recommendations(uuid,text,text,text,numeric,integer,text) from public,anon;
grant execute on function public.decpro_event_recommendations(uuid,text,text,text,numeric,integer,text) to authenticated;

create or replace function public.decpro_save_event_intake(p_organization uuid,p_event uuid,p_data jsonb,p_finalize boolean default false) returns uuid
language plpgsql security definer set search_path='' as $$
declare eid uuid; cid uuid; existing public.events; c jsonb; e jsonb; service jsonb; cat record; sid uuid; pid uuid; need_state text; contract jsonb; contract_id uuid; paid numeric; total numeric; deposit numeric; due date; budget numeric; palette jsonb;
begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>65536 then raise exception 'Invalid event data' using errcode='23514';end if;
 c=coalesce(p_data->'client','{}');e=coalesce(p_data->'event','{}');
 if nullif(p_data->>'request_id','') is not null then
  perform pg_advisory_xact_lock(hashtextextended(p_organization::text||(p_data->>'request_id'),0));
  if p_event is null then
   select id into p_event from public.events where organization_id=p_organization and intake_key=(p_data->>'request_id')::uuid;
   if p_finalize and p_event is not null and exists(select 1 from public.events where id=p_event and not is_draft) then return p_event;end if;
  end if;
 end if;
 if p_event is not null then
  select * into existing from public.events where id=p_event and organization_id=p_organization for update;
  if existing.id is null or not existing.is_draft then raise exception 'Draft access denied' using errcode='42501';end if;eid=existing.id;
 end if;
 if nullif(c->>'id','') is not null then
  select id into cid from public.clients where id=(c->>'id')::uuid and organization_id=p_organization for update;
  if cid is null then raise exception 'Client access denied' using errcode='42501';end if;
 elsif existing.client_id is not null and exists(select 1 from public.clients where id=existing.client_id and is_draft and organization_id=p_organization) then cid=existing.client_id;
 end if;
 if cid is null then insert into public.clients(organization_id,is_draft,full_name,phone) values(p_organization,true,null,null) returning id into cid;end if;
 if nullif(c->>'id','') is null then
  update public.clients set full_name=nullif(trim(c->>'full_name'),''),phone=nullif(trim(c->>'phone'),''),whatsapp=nullif(trim(c->>'whatsapp'),''),email=nullif(trim(c->>'email'),''),document_number=public.decpro_normalize_cpf(c->>'document_number'),city=nullif(trim(c->>'city'),''),state=nullif(upper(trim(c->>'state')),''),address=nullif(trim(c->>'address'),''),notes=nullif(c->>'notes',''),is_draft=not p_finalize where id=cid;
 end if;
 if p_finalize and not exists(select 1 from public.clients where id=cid and nullif(trim(full_name),'') is not null) then raise exception 'Client name required' using errcode='23514';end if;
 if coalesce((c->>'link_account')::boolean,false) then perform public.decpro_link_external_client(p_organization,cid,c->>'email',true);end if;
 if p_finalize and (nullif(trim(e->>'name'),'') is null or nullif(e->>'event_date','') is null or nullif(trim(e->>'event_type'),'') is null) then raise exception 'Event title, type and date required' using errcode='23514';end if;
 budget=nullif(e->>'expected_budget','')::numeric;
 if budget is not null and (budget::text in ('NaN','Infinity','-Infinity') or budget<0 or budget>100000000) then raise exception 'Invalid event budget' using errcode='23514';end if;
 if eid is null then insert into public.events(organization_id,client_id,is_draft,status,intake_key) values(p_organization,cid,true,'planejamento',nullif(p_data->>'request_id','')::uuid) returning id into eid;end if;
 update public.events set client_id=cid,name=nullif(trim(e->>'name'),''),principal_name=(select full_name from public.clients where id=cid),event_type=nullif(e->>'event_type',''),event_date=nullif(e->>'event_date','')::date,event_time=nullif(e->>'event_time','')::time,end_time=nullif(e->>'end_time','')::time,city=nullif(trim(e->>'city'),''),state=nullif(upper(e->>'state'),''),venue=nullif(trim(e->>'venue'),''),address=nullif(trim(e->>'address'),''),guest_count=nullif(e->>'guest_count','')::integer,expected_budget=budget,theme=nullif(e->>'theme',''),notes=nullif(e->>'notes',''),client_source=nullif(e->>'client_source',''),commercial_stage=nullif(e->>'commercial_stage',''),intake_data=p_data,is_draft=not p_finalize where id=eid;
 if not p_finalize then return eid;end if;
 for cat in select id,name from public.provider_categories order by name loop
  service=coalesce(p_data->'services'->cat.id,'{}');need_state=coalesce(service->>'state','missing');sid=null;pid=nullif(service->>'provider_id','')::uuid;
  if need_state not in ('defined','missing','evaluating','not_needed') then raise exception 'Invalid service state' using errcode='23514';end if;
  if pid is not null and not exists(select 1 from public.provider_profiles where id=pid and category_id=cat.id and public.decpro_visible_provider(id)) then raise exception 'Provider unavailable' using errcode='42501';end if;
  if need_state='defined' and (pid is not null or nullif(trim(service->>'name'),'') is not null) then
   insert into public.suppliers(organization_id,provider_id,name,company_name,category,city,state,phone,email,address,notes)
   select p_organization,pid,coalesce(nullif(trim(service->>'name'),''),p.company_name,p.professional_name),nullif(service->>'company_name',''),cat.name,coalesce(nullif(service->>'city',''),p.city,''),coalesce(nullif(service->>'state_code',''),p.state,''),coalesce(nullif(service->>'phone',''),p.phone),nullif(service->>'email',''),nullif(service->>'address',''),nullif(service->>'notes','') from (select 1) one left join public.provider_profiles p on p.id=pid returning id into sid;
   insert into public.event_suppliers(organization_id,event_id,supplier_id,category,status,quoted_value,notes) values(p_organization,eid,sid,cat.name,'confirmado',nullif(service->>'value','')::numeric,nullif(service->>'notes',''));
  end if;
  insert into public.event_tasks(organization_id,event_id,description,status,category_id,service_state,notes)
   values(p_organization,eid,cat.name,case when need_state in ('defined','not_needed') then 'concluido' else 'pendente' end,cat.id,need_state,case when need_state='not_needed' then 'Serviço não necessário' when need_state='evaluating' then 'Ainda avaliando' else null end);
  contract=service->'contract';
  if contract is not null and coalesce((contract->>'enabled')::boolean,false) then
   if sid is null or need_state<>'defined' then raise exception 'Existing contract requires a defined supplier' using errcode='23514';end if;
   total=nullif(contract->>'total','')::numeric;paid=coalesce(nullif(contract->>'paid','')::numeric,0);deposit=coalesce(nullif(contract->>'deposit','')::numeric,0);due=nullif(contract->>'due_date','')::date;
   if total is null or total::text in ('NaN','Infinity','-Infinity') or paid::text in ('NaN','Infinity','-Infinity') or deposit::text in ('NaN','Infinity','-Infinity') or total<=0 or total>100000000 or paid<0 or paid>total or deposit<0 or deposit>total or (paid<total and due is null) then raise exception 'Invalid existing contract amounts or due date' using errcode='23514';end if;
   insert into public.client_contracts(organization_id,external_client_id,supplier_id,client_id,provider_id,event_id,source_kind,description,total,deposit_type,deposit_value,deposit_amount,contract_date,final_due_date,status,notes)
    values(p_organization,cid,sid,(select linked_user_id from public.clients where id=cid),pid,eid,'existing',coalesce(nullif(trim(contract->>'description'),''),cat.name||' — contrato existente'),total,'fixed',deposit,deposit,coalesce(nullif(contract->>'contract_date','')::date,current_date),coalesce(due,nullif(contract->>'payment_date','')::date,current_date),'confirmed',nullif(contract->>'notes','')) returning id into contract_id;
   if paid>0 then
    insert into public.contract_payments(contract_id,amount,payment_date,status,reported_by,confirmed_by,confirmed_at) values(contract_id,paid,coalesce(nullif(contract->>'payment_date','')::date,nullif(contract->>'contract_date','')::date,current_date),'confirmed',auth.uid(),auth.uid(),now());
   end if;
   insert into public.contract_history(contract_id,actor_id,action) values(contract_id,auth.uid(),'existing_recorded');
  end if;
 end loop;
 if jsonb_typeof(p_data->'palette')='array' then
  for palette in select value from jsonb_array_elements(p_data->'palette') loop
   insert into public.event_colors(organization_id,event_id,name,hex) values(p_organization,eid,coalesce(nullif(palette->>'name',''),palette->>'hex'),palette->>'hex');
  end loop;
 end if;
 update public.events set intake_data=null where id=eid;
 return eid;
end $$;
revoke all on function public.decpro_save_event_intake(uuid,uuid,jsonb,boolean) from public,anon;
grant execute on function public.decpro_save_event_intake(uuid,uuid,jsonb,boolean) to authenticated;

create or replace function public.decpro_event_intake_summary(p_organization uuid,p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_can_operate(p_organization) or not exists(select 1 from public.events where organization_id=p_organization and id=p_event) then raise exception 'Tenant access denied' using errcode='42501';end if;
 select jsonb_build_object('budget',e.expected_budget,'contracted',coalesce((select sum(c.total) from public.client_contracts c where c.event_id=e.id and c.status='confirmed' and (c.organization_id=p_organization or c.source_kind='portal')),0),'remaining',e.expected_budget-coalesce((select sum(c.total) from public.client_contracts c where c.event_id=e.id and c.status='confirmed' and (c.organization_id=p_organization or c.source_kind='portal')),0),
 'services',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'category_id',t.category_id,'name',t.description,'state',t.service_state)) from public.event_tasks t where t.organization_id=p_organization and t.event_id=e.id and t.category_id is not null),'[]'::jsonb),
 'contracts',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'description',c.description,'total',c.total,'due_date',c.final_due_date,'paid',coalesce((select sum(p.amount) from public.contract_payments p where p.contract_id=c.id and p.status='confirmed'),0))) from public.client_contracts c where c.organization_id=p_organization and c.event_id=e.id and c.source_kind='existing'),'[]'::jsonb)) into result from public.events e where e.id=p_event;return result;
end $$;
revoke all on function public.decpro_event_intake_summary(uuid,uuid) from public,anon;
grant execute on function public.decpro_event_intake_summary(uuid,uuid) to authenticated;

-- Existing external records are owned by the tenant, not by the marketplace
-- provider mentioned in them. Portal RPCs cannot mutate another tenant's ledger.
create or replace function public.decpro_existing_contract_guard() returns trigger
language plpgsql security definer set search_path='' as $$ declare c public.client_contracts; used numeric;begin
 if tg_table_name='client_contracts' then
  if tg_op='UPDATE' and old.source_kind='existing' and (new.source_kind<>old.source_kind or new.organization_id is distinct from old.organization_id or new.external_client_id is distinct from old.external_client_id or new.event_id is distinct from old.event_id or new.supplier_id is distinct from old.supplier_id) then raise exception 'Contract identity cannot change' using errcode='23514';end if;
  if (tg_op='DELETE' and old.source_kind='existing') or (tg_op<>'DELETE' and new.source_kind='existing') then
   if auth.uid() is not null and not public.decpro_can_operate(case when tg_op='DELETE' then old.organization_id else new.organization_id end) then raise exception 'Tenant access denied' using errcode='42501';end if;
  end if;
 else
  select * into c from public.client_contracts where id=case when tg_op='DELETE' then old.contract_id else new.contract_id end for update;
  if c.source_kind='existing' then
   if auth.uid() is not null and not public.decpro_can_operate(c.organization_id) then raise exception 'Tenant access denied' using errcode='42501';end if;
   if tg_op='UPDATE' and new.contract_id<>old.contract_id then raise exception 'Contract identity cannot change' using errcode='23514';end if;
   if tg_op<>'DELETE' and new.status='confirmed' then
    select coalesce(sum(amount),0) into used from public.contract_payments where contract_id=c.id and status='confirmed' and id<>new.id;
    if new.amount::text in ('NaN','Infinity','-Infinity') or used+new.amount>c.total then raise exception 'Payment exceeds balance' using errcode='23514';end if;
   end if;
  end if;
 end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
create or replace function public.decpro_existing_contract_finance() returns trigger
language plpgsql security definer set search_path='' as $$ declare c public.client_contracts; paid numeric; paid_date date; target uuid;begin
 if tg_table_name='client_contracts' then target=new.id;elsif tg_op='DELETE' then target=old.contract_id;else target=new.contract_id;end if;
 select * into c from public.client_contracts where id=target for update;
 if c.source_kind<>'existing' or c.id is null then return null;end if;
 select coalesce(sum(amount),0),max(payment_date) into paid,paid_date from public.contract_payments where contract_id=c.id and status='confirmed';
 if paid>c.total then raise exception 'Payment exceeds balance' using errcode='23514';end if;
 if paid>0 then
  insert into public.transactions(organization_id,event_id,source_contract_id,kind,description,amount,due_date,paid_on,status,category)
   values(c.organization_id,c.event_id,c.id,'despesa',c.description||' — já pago',paid,paid_date,paid_date,'pago','Contrato existente')
   on conflict(source_contract_id,status) where source_contract_id is not null do update set amount=excluded.amount,due_date=excluded.due_date,paid_on=excluded.paid_on;
 else delete from public.transactions where source_contract_id=c.id and status='pago';end if;
 if paid<c.total then
  if c.final_due_date is null then raise exception 'Final due date required' using errcode='23514';end if;
  insert into public.transactions(organization_id,event_id,source_contract_id,kind,description,amount,due_date,status,category)
   values(c.organization_id,c.event_id,c.id,'despesa',c.description||' — saldo contratado',c.total-paid,c.final_due_date,'pendente','Contrato existente')
   on conflict(source_contract_id,status) where source_contract_id is not null do update set amount=excluded.amount,due_date=excluded.due_date;
 else delete from public.transactions where source_contract_id=c.id and status='pendente';end if;return null;
end $$;
create or replace function public.decpro_linked_transaction_guard() returns trigger language plpgsql set search_path='' as $$ begin
 if auth.uid() is not null and pg_trigger_depth()<=1 and ((tg_op<>'DELETE' and new.source_contract_id is not null) or (tg_op<>'INSERT' and old.source_contract_id is not null)) then raise exception 'Linked finances must be changed through the contract' using errcode='42501';end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
revoke all on function public.decpro_existing_contract_guard(),public.decpro_existing_contract_finance(),public.decpro_linked_transaction_guard() from public,anon,authenticated;
drop trigger if exists intake_contract_guard on public.client_contracts;
create trigger intake_contract_guard before insert or update or delete on public.client_contracts for each row execute function public.decpro_existing_contract_guard();
drop trigger if exists intake_payment_guard on public.contract_payments;
create trigger intake_payment_guard before insert or update or delete on public.contract_payments for each row execute function public.decpro_existing_contract_guard();
drop trigger if exists intake_contract_finance on public.client_contracts;
create trigger intake_contract_finance after insert or update of total,final_due_date on public.client_contracts for each row execute function public.decpro_existing_contract_finance();
drop trigger if exists intake_payment_finance on public.contract_payments;
create trigger intake_payment_finance after insert or update or delete on public.contract_payments for each row execute function public.decpro_existing_contract_finance();
drop trigger if exists intake_transaction_guard on public.transactions;
create trigger intake_transaction_guard before insert or update or delete on public.transactions for each row execute function public.decpro_linked_transaction_guard();
create or replace function public.decpro_service_checklist_state() returns trigger language plpgsql set search_path='' as $$ begin
 if new.category_id is not null and new.status is distinct from old.status then
  new.service_state=case when new.status='concluido' then case when old.service_state='not_needed' then 'not_needed' else 'defined' end else 'missing' end;
 end if;return new;
end $$;
revoke all on function public.decpro_service_checklist_state() from public,anon,authenticated;
drop trigger if exists intake_checklist_state on public.event_tasks;
create trigger intake_checklist_state before update of status on public.event_tasks for each row execute function public.decpro_service_checklist_state();
-- Drafts are private working records, not confirmed calendar entries.
create or replace function public.decpro_calendar_page(p_organization_id uuid,p_from date,p_until date,p_page integer default 1)
returns jsonb language sql stable security invoker set search_path='' as $$
 with agenda as (
 select id,event_date as date,coalesce(event_time::text,'') as time,name as title,venue as subtitle,'Evento' as type,'/eventos/'||id as link
 from public.events where organization_id=p_organization_id and not is_draft and status<>'cancelado' and event_date between p_from and p_until
 union all
 select id,due_date,'',description,coalesce(responsible,''),'Prazo','/eventos/'||event_id||'?tab=checklist'
 from public.event_tasks where organization_id=p_organization_id and status<>'concluido' and due_date between p_from and p_until
 union all
 select id,appointment_date,coalesce(appointment_time::text,''),title,coalesce(venue,''),'Compromisso',case when event_id is null then '' else '/eventos/'||event_id end
 from public.appointments where organization_id=p_organization_id and appointment_date between p_from and p_until
 ), page as (select * from agenda order by date,time,id,type limit 30 offset (greatest(1,least(coalesce(p_page,1),100000))-1)*30)
 select jsonb_build_object('total',(select count(*) from agenda),'rows',coalesce((select jsonb_agg(page) from page),'[]'::jsonb));
$$;
commit;
