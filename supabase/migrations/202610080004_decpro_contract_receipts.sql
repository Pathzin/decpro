-- Phase 1 / Part 3. Reuse contracts, installments, payments, history and ledger.
-- Apply after Part 2. No payment processing and no data removal.
begin;
alter table public.client_contracts drop constraint client_contracts_status_check,
 add constraint client_contracts_status_check check(status in ('proposed','confirmed','completed','cancelled','breached'));
alter table public.client_contracts drop constraint intake_contract_source,
 add constraint intake_contract_source check(
  (source_kind='portal' and client_id is not null and provider_id is not null and final_due_date is not null)
  or (source_kind='existing' and organization_id is not null and external_client_id is not null and event_id is not null and supplier_id is not null)
  or (source_kind='commercial' and organization_id is not null and external_client_id is not null and final_due_date is not null));
alter table public.client_contracts add column title text,add column start_date date,add column terms text,
 add column payment_model text not null default 'flexible' check(payment_model in ('single','deposit_balance','deposit_installments','installments','flexible')),
 add column assigned_to uuid references auth.users(id),add column commercial_lead_id uuid,
 add column quote_id uuid,add column quote_version_id uuid references public.quote_versions(id),add column accepted_total numeric(14,2),
 add column creation_key uuid,add column category_id text references public.provider_categories(id),
 add column due_days_before integer check(due_days_before between 0 and 3650),add column signed_path text,
 add column cancelled_at timestamptz,add column cancellation_reason text,add column cancellation_note text,
 add constraint receipt_contract_lead foreign key(organization_id,commercial_lead_id) references public.commercial_leads(organization_id,id),
 add constraint receipt_contract_quote foreign key(organization_id,quote_id) references public.quotes(organization_id,id),
 add constraint receipt_quote_snapshot check((quote_id is null and quote_version_id is null and accepted_total is null) or (quote_id is not null and quote_version_id is not null and accepted_total is not null and total=accepted_total));
create unique index receipt_contract_quote on public.client_contracts(quote_id) where quote_id is not null;
create unique index receipt_contract_key on public.client_contracts(organization_id,creation_key) where creation_key is not null;
create index receipt_contract_tenant on public.client_contracts(organization_id,status,contract_date desc,id);
create index receipt_contract_event on public.client_contracts(organization_id,event_id,category_id);
alter table public.contract_installments add column sequence integer,add column description text,
 add column is_deposit boolean not null default false,add column due_days_before integer check(due_days_before between 0 and 3650),
 add column cancelled_at timestamptz;
alter table public.contract_payments add column method text not null default 'other' check(method in ('pix_external','transfer','cash','card_external','boleto_external','other')),
 add column notes text,add column receipt_path text,add column origin text not null default 'client' check(origin in ('client','manual')),
 add column operation_key uuid;
create unique index receipt_payment_key on public.contract_payments(contract_id,operation_key) where operation_key is not null;
alter table public.contract_history add column description text,add column details jsonb not null default '{}';
alter table public.transactions add column source_payment_id uuid references public.contract_payments(id),
 add column source_installment_id uuid references public.contract_installments(id);
-- Preserve the old aggregate pair while allowing one ledger row per receipt/date.
drop index public.intake_contract_transactions;
create unique index intake_contract_transactions on public.transactions(source_contract_id,status)
 where source_contract_id is not null and source_payment_id is null and source_installment_id is null;
create unique index receipt_transaction_payment on public.transactions(source_payment_id) where source_payment_id is not null;
create unique index receipt_transaction_installment on public.transactions(source_installment_id) where source_installment_id is not null;

create function public.decpro_contract_manager(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.client_contracts c where c.id=p_id and
 case when c.source_kind in ('existing','commercial') then public.decpro_can_operate(c.organization_id) else public.decpro_manage_provider(c.provider_id) end)
 and not exists(select 1 from public.client_contracts c where c.id=p_id and c.client_id=auth.uid() and public.decpro_is_client());
$$;
create or replace function public.decpro_contract_member(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.client_contracts c where c.id=p_id and
 ((c.client_id=auth.uid() and public.decpro_is_client()) or
 case when c.source_kind in ('existing','commercial') then public.decpro_can_operate(c.organization_id) else public.decpro_manage_provider(c.provider_id) end));
$$;
create policy receipt_contract_read_boundary on public.client_contracts as restrictive for select to authenticated using(public.decpro_contract_member(id));
create policy receipt_installment_boundary on public.contract_installments as restrictive for select to authenticated using(public.decpro_contract_member(contract_id));
create policy receipt_payment_boundary on public.contract_payments as restrictive for select to authenticated using(public.decpro_contract_member(contract_id));
create policy receipt_history_boundary on public.contract_history as restrictive for select to authenticated using(public.decpro_contract_member(contract_id));

create function public.decpro_contract_audit(p_id uuid,p_action text,p_description text default null,p_details jsonb default '{}') returns void
language sql security definer set search_path='' as $$
 insert into public.contract_history(contract_id,actor_id,action,description,details) values(p_id,auth.uid(),p_action,left(p_description,4000),p_details);
$$;
-- Pure allocation: confirmed receipts amortize due dates first. Unscheduled
-- balance is a virtual final installment; do not store inconsistent paid totals.
create function public.decpro_contract_schedule(p_id uuid)
returns table(id uuid,sequence integer,description text,amount numeric,due_date date,is_deposit boolean,paid numeric,balance numeric,status text,due_days_before integer,paid_on date)
language sql stable security definer set search_path='' as $$
 with c as(select * from public.client_contracts where id=p_id),p as(select coalesce(sum(amount),0) as paid from public.contract_payments where contract_id=p_id and status='confirmed'),
 rows as(select i.id,coalesce(i.sequence,row_number() over(order by i.due_date,i.id)::integer) as sequence,coalesce(i.description,'Parcela') as description,i.amount,i.due_date,i.is_deposit,i.cancelled_at,i.due_days_before
 from public.contract_installments i where i.contract_id=p_id
 union all select null,2147483647,'Saldo final',c.total-coalesce((select sum(amount) from public.contract_installments where contract_id=p_id and cancelled_at is null),0),c.final_due_date,false,null,c.due_days_before from c
 where c.total>coalesce((select sum(amount) from public.contract_installments where contract_id=p_id and cancelled_at is null),0)),
 allocation as(select rows.*,coalesce(sum(case when cancelled_at is null then amount else 0 end) over(order by due_date,sequence,id rows between unbounded preceding and 1 preceding),0) as previous from rows),
 calculated as(select allocation.*,case when cancelled_at is null then least(amount,greatest(0,p.paid-previous)) else 0 end as received from allocation cross join p)
 select calculated.id,calculated.sequence,calculated.description,calculated.amount,calculated.due_date,calculated.is_deposit,received,amount-received,
 case when c.status='cancelled' or calculated.cancelled_at is not null then 'cancelled' when received>=amount then 'paid' when calculated.due_date<(now() at time zone 'America/Sao_Paulo')::date then 'overdue' when received>0 then 'partial' else 'pending' end,calculated.due_days_before,case when received>=calculated.amount then (select r.payment_date from (select payment_date,id,sum(amount) over(order by payment_date,id) as accumulated from public.contract_payments where contract_id=p_id and status='confirmed') r where r.accumulated>=calculated.previous+calculated.amount order by r.payment_date,r.id limit 1) end
 from calculated cross join c order by calculated.due_date,calculated.sequence,calculated.id;
$$;
create or replace function public.decpro_contract_balance(p_contract uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_contract_member(p_contract) then raise exception 'Contract access denied' using errcode='42501';end if;
 with s as(select * from public.decpro_contract_schedule(p_contract)),p as(select coalesce(sum(amount) filter(where status='confirmed'),0) as paid,coalesce(sum(amount) filter(where status='reported'),0) as reported from public.contract_payments where contract_id=p_contract)
 select jsonb_build_object('paid',p.paid,'reported',p.reported,'balance',c.total-p.paid,'overdue',coalesce((select sum(balance) from s where status='overdue'),0),'overdue_count',(select count(*) from s where status='overdue'),'oldest_overdue',(select min(due_date) from s where status='overdue'),'next_due',(select min(due_date) from s where status in ('pending','partial','overdue') and c.status in ('confirmed','breached'))) into result from public.client_contracts c cross join p where c.id=p_contract;return result;
end $$;
create or replace function public.decpro_next_contract_due(p_contract uuid) returns date language plpgsql stable security definer set search_path='' as $$ begin
 if not public.decpro_contract_member(p_contract) then raise exception 'Contract access denied' using errcode='42501';end if;
 return (public.decpro_contract_balance(p_contract)->>'next_due')::date;
end $$;

create function public.decpro_receipt_guard() returns trigger language plpgsql set search_path='' as $$ declare c public.client_contracts;v public.quote_versions;begin
 if tg_table_name='client_contracts' then
  if tg_op='DELETE' then raise exception 'Contract audit cannot be deleted' using errcode='42501';end if;
  if new.source_kind='commercial' then
   if current_user<>pg_get_userbyid((select relowner from pg_class where oid='public.client_contracts'::regclass)) then raise exception 'Use contract actions' using errcode='42501';end if;
   if tg_op='UPDATE' and (new.organization_id is distinct from old.organization_id or new.external_client_id is distinct from old.external_client_id or new.provider_id is distinct from old.provider_id or new.quote_id is distinct from old.quote_id or new.quote_version_id is distinct from old.quote_version_id or new.accepted_total is distinct from old.accepted_total or new.source_kind<>old.source_kind or new.event_id is distinct from old.event_id) then raise exception 'Contract identity cannot change' using errcode='23514';end if;
   if tg_op='UPDATE' and new.client_id is distinct from old.client_id and not (old.client_id is null and new.client_id is not null and public.decpro_can_operate(new.organization_id) and exists(select 1 from public.clients where id=new.external_client_id and organization_id=new.organization_id and linked_user_id=new.client_id)) then raise exception 'Contract recipient cannot change' using errcode='42501';end if;
   if new.assigned_to is not null and not exists(select 1 from public.organization_members where organization_id=new.organization_id and user_id=new.assigned_to) then raise exception 'Invalid responsible member' using errcode='42501';end if;
   if new.provider_id is not null and not exists(select 1 from public.provider_profiles where id=new.provider_id and organization_id=new.organization_id) then raise exception 'Provider tenant mismatch' using errcode='42501';end if;
   if new.client_id is not null and not exists(select 1 from public.clients where id=new.external_client_id and organization_id=new.organization_id and linked_user_id=new.client_id union all select 1 from public.commercial_leads where id=new.commercial_lead_id and organization_id=new.organization_id and client_user_id=new.client_id) then raise exception 'Invalid contract recipient' using errcode='42501';end if;
   if new.quote_id is not null then
    select * into v from public.quote_versions where id=new.quote_version_id and quote_id=new.quote_id and organization_id=new.organization_id;
    if v.id is null or v.total<>new.accepted_total or not exists(select 1 from public.quotes where id=new.quote_id and accepted_version=v.version and proposal_state='accepted') then raise exception 'Accepted snapshot required' using errcode='23514';end if;
   end if;
  elsif tg_op='UPDATE' and old.source_kind='commercial' then raise exception 'Contract identity cannot change' using errcode='23514';end if;
  if new.signed_path is not null and (split_part(new.signed_path,'/',1) is distinct from new.organization_id::text or new.signed_path !~ '^[a-zA-Z0-9_/-]+\.optimized\.webp$' or position('..' in new.signed_path)>0) then raise exception 'Invalid contract image' using errcode='23514';end if;
  if new.status='completed' and new.total<>(select coalesce(sum(amount),0) from public.contract_payments where contract_id=new.id and status='confirmed') then raise exception 'Contract has outstanding balance' using errcode='23514';end if;
  if new.source_kind='portal' and new.organization_id is null then select organization_id into new.organization_id from public.provider_profiles where id=new.provider_id;end if;
 else
  select * into c from public.client_contracts where id=case when tg_op='DELETE' then old.contract_id else new.contract_id end;
  if c.source_kind='commercial' and current_user<>pg_get_userbyid((select relowner from pg_class where oid='public.client_contracts'::regclass)) then raise exception 'Use contract actions' using errcode='42501';end if;
  if tg_op='UPDATE' and new.contract_id is distinct from old.contract_id then raise exception 'Payment or installment identity cannot change' using errcode='23514';end if;
  if tg_op<>'DELETE' and tg_table_name='contract_payments' then
   if new.amount::text in ('NaN','Infinity','-Infinity') then raise exception 'Invalid payment amount' using errcode='23514';end if;
   if new.receipt_path is not null and (split_part(new.receipt_path,'/',1) is distinct from c.organization_id::text or new.receipt_path !~ '^[a-zA-Z0-9_/-]+\.optimized\.webp$' or position('..' in new.receipt_path)>0) then raise exception 'Invalid receipt image' using errcode='23514';end if;
  end if;
 end if;if tg_op='DELETE' then return old;end if;return new;
end $$;
create trigger receipt_contract_guard before insert or update or delete on public.client_contracts for each row execute function public.decpro_receipt_guard();
create trigger receipt_payment_guard before insert or update or delete on public.contract_payments for each row execute function public.decpro_receipt_guard();
create trigger receipt_installment_guard before insert or update or delete on public.contract_installments for each row execute function public.decpro_receipt_guard();
-- The established email/identity-confirmed link also connects new manual
-- contracts. Never replace a recipient that has already been assigned.
do $$ declare body text;begin
 select prosrc into body from pg_proc where oid='public.decpro_link_external_client(uuid,uuid,text,boolean)'::regprocedure;
 body=replace(body,'source_kind=''existing''','source_kind in (''existing'',''commercial'') and (client_id is null or client_id=uid)');
 execute format('create or replace function public.decpro_link_external_client(p_organization uuid,p_client uuid,p_email text,p_confirm boolean) returns void language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;

create function public.decpro_refresh_contract(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare c public.client_contracts;paid numeric;s record;sid uuid;prov public.provider_profiles;kind text;begin
 if current_setting('decpro.contract_refresh',true)=p_id::text or current_setting('decpro.contract_build',true)=p_id::text then return;end if;
 select * into c from public.client_contracts where id=p_id for update;if c.id is null then return;end if;
 perform set_config('decpro.contract_refresh',p_id::text,true);
 select coalesce(sum(amount),0) into paid from public.contract_payments where contract_id=c.id and status='confirmed';
 if paid>c.total then raise exception 'Payment exceeds balance' using errcode='23514';end if;
 if paid=c.total and c.status in ('confirmed','breached') then update public.client_contracts set status='completed' where id=c.id;perform public.decpro_contract_audit(c.id,'completed','Contrato quitado');c.status='completed';end if;
 if c.source_kind='existing' and c.status='cancelled' then
  update public.transactions set status='cancelado' where source_contract_id=c.id and status in ('pendente','atrasado');
 end if;
 if c.source_kind in ('commercial','portal') and c.organization_id is not null then
  -- Preserve every confirmed receipt in the existing ledger, with its real date.
  insert into public.transactions(organization_id,event_id,source_contract_id,source_payment_id,kind,description,amount,due_date,paid_on,status,category)
  select c.organization_id,c.event_id,c.id,p.id,'receita',coalesce(c.title,c.description)||' — recebimento',p.amount,p.payment_date,p.payment_date,'pago','Contrato'
  from public.contract_payments p where p.contract_id=c.id and p.status='confirmed'
  on conflict(source_payment_id) where source_payment_id is not null do nothing;
  -- Old forecasts become cancelled/settled, never deleted. Reuse same rows.
  update public.transactions set status='cancelado' where source_contract_id=c.id and source_payment_id is null and status in ('pendente','atrasado');
  if c.status in ('confirmed','breached') then
   for s in select * from public.decpro_contract_schedule(c.id) where balance>0 and status<>'cancelled' loop
    if s.id is null then
     update public.transactions set amount=s.balance,due_date=s.due_date,status='pendente' where source_contract_id=c.id and source_payment_id is null and source_installment_id is null;
     if not found then insert into public.transactions(organization_id,event_id,source_contract_id,kind,description,amount,due_date,status,category) values(c.organization_id,c.event_id,c.id,'receita',coalesce(c.title,c.description)||' — saldo final',s.balance,s.due_date,'pendente','Contrato');end if;
    else
     insert into public.transactions(organization_id,event_id,source_contract_id,source_installment_id,kind,description,amount,due_date,status,category)
     values(c.organization_id,c.event_id,c.id,s.id,'receita',coalesce(c.title,c.description)||' — '||s.description,s.balance,s.due_date,'pendente','Contrato')
     on conflict(source_installment_id) where source_installment_id is not null do update set amount=excluded.amount,due_date=excluded.due_date,status='pendente';
    end if;
   end loop;
  end if;
 end if;
 if c.source_kind='commercial' and c.event_id is not null and c.status in ('confirmed','completed','breached') then
  if c.category_id is not null then
   insert into public.event_tasks(organization_id,event_id,description,status,category_id,service_state) select c.organization_id,c.event_id,name,'concluido',id,'defined' from public.provider_categories where id=c.category_id
   on conflict(organization_id,event_id,category_id) where category_id is not null do update set status='concluido',service_state='defined';
  end if;
  sid=c.supplier_id;
  if sid is null and c.provider_id is not null then
   select * into prov from public.provider_profiles where id=c.provider_id;
   select id into sid from public.suppliers where organization_id=c.organization_id and provider_id=prov.id order by created_at,id limit 1;
   if sid is null then insert into public.suppliers(organization_id,provider_id,name,company_name,category,city,state,phone) values(c.organization_id,prov.id,prov.professional_name,prov.company_name,coalesce((select name from public.provider_categories where id=c.category_id),'Serviço'),prov.city,prov.state,prov.phone) returning id into sid;end if;
  end if;
  if sid is not null and not exists(select 1 from public.event_suppliers where organization_id=c.organization_id and event_id=c.event_id and supplier_id=sid) then
   insert into public.event_suppliers(organization_id,event_id,supplier_id,category,status,quoted_value) values(c.organization_id,c.event_id,sid,coalesce((select name from public.provider_categories where id=c.category_id),'Serviço'),'confirmado',c.total);
  end if;
  update public.events set commercial_stage='fechado' where id=c.event_id and organization_id=c.organization_id and commercial_stage is distinct from 'fechado';
  if c.commercial_lead_id is not null then update public.commercial_leads set stage='fechado' where id=c.commercial_lead_id and stage<>'fechado';end if;
 end if;
 perform set_config('decpro.contract_refresh','',true);
end $$;
create function public.decpro_receipt_refresh_trigger() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if tg_table_name='client_contracts' then perform public.decpro_refresh_contract(new.id);
 elsif tg_op='DELETE' then perform public.decpro_refresh_contract(old.contract_id);
 else perform public.decpro_refresh_contract(new.contract_id);end if;return null;
end $$;
create trigger receipt_refresh_contract after insert or update of status,final_due_date on public.client_contracts for each row execute function public.decpro_receipt_refresh_trigger();
create trigger receipt_refresh_payment after insert or update or delete on public.contract_payments for each row execute function public.decpro_receipt_refresh_trigger();
create trigger receipt_refresh_installment after insert or update or delete on public.contract_installments for each row execute function public.decpro_receipt_refresh_trigger();
-- Existing expense ledger implementation is unchanged, apart from adapting the
-- partial-index inference to the two new nullable linkage columns.
do $$ declare body text;begin
 select prosrc into body from pg_proc where oid='public.decpro_existing_contract_finance()'::regprocedure;
 body=replace(body,'where source_contract_id is not null do update','where source_contract_id is not null and source_payment_id is null and source_installment_id is null do update');
 execute format('create or replace function public.decpro_existing_contract_finance() returns trigger language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
-- Settlement never removes a supplier's full contracted cost from the intake
-- budget. Continue using its established expense summary and source semantics.
do $$ declare body text;begin
 select prosrc into body from pg_proc where oid='public.decpro_event_intake_summary(uuid,uuid)'::regprocedure;
 body=replace(body,'c.status=''confirmed''','c.status in (''confirmed'',''completed'',''breached'')');
 execute format('create or replace function public.decpro_event_intake_summary(p_organization uuid,p_event uuid) returns jsonb language plpgsql stable security definer set search_path='''' as $fn$%s$fn$',body);
end $$;

create function public.decpro_save_contract_plan(p_contract uuid,p_model text,p_installments jsonb,p_deposit_due date default null) returns void
language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;i jsonb;amount numeric;due date;days integer;planned numeric;seq integer=0;begin
 select * into c from public.client_contracts where id=p_contract for update;
 if not public.decpro_contract_manager(c.id) or c.status<>'proposed' or exists(select 1 from public.contract_payments where contract_id=c.id) then raise exception 'Unpaid draft required' using errcode='42501';end if;
 if p_model is null or p_installments is null or p_model not in ('single','deposit_balance','deposit_installments','installments','flexible') or jsonb_typeof(p_installments)<>'array' or jsonb_array_length(p_installments)>36 then raise exception 'Invalid payment plan' using errcode='23514';end if;
 if p_model in ('single','installments') and c.deposit_amount<>0 then raise exception 'This model has no separate deposit' using errcode='23514';end if;
 if exists(select 1 from public.contract_installments where contract_id=c.id) then raise exception 'Plan already configured' using errcode='23514';end if;
 perform set_config('decpro.contract_build',c.id::text,true);
 update public.client_contracts set payment_model=p_model where id=c.id;
 if p_model in ('deposit_balance','deposit_installments','flexible') and c.deposit_amount>0 then
  seq=1;insert into public.contract_installments(contract_id,sequence,description,amount,due_date,is_deposit) values(c.id,seq,'Entrada',c.deposit_amount,coalesce(p_deposit_due,c.contract_date),true);
  perform public.decpro_contract_audit(c.id,'installment_created','Entrada definida');
 end if;
 if p_model in ('deposit_installments','installments') then
  for i in select value from jsonb_array_elements(p_installments) loop
   amount=(i->>'amount')::numeric;days=nullif(i->>'days_before','')::integer;due=nullif(i->>'due_date','')::date;
   if days is not null then select event_date-days into due from public.events where id=c.event_id and organization_id=c.organization_id;end if;
   if amount is null or amount<=0 or amount::text in ('NaN','Infinity','-Infinity') or due is null or due>c.final_due_date or (days is not null and days not between 0 and 3650) then raise exception 'Invalid installment' using errcode='23514';end if;
   seq=seq+1;insert into public.contract_installments(contract_id,sequence,description,amount,due_date,due_days_before) values(c.id,seq,coalesce(nullif(left(i->>'description',200),''),'Parcela '||seq),round(amount,2),due,days);
   perform public.decpro_contract_audit(c.id,'installment_created','Parcela definida',jsonb_build_object('sequence',seq,'amount',round(amount,2),'due_date',due));
  end loop;
 elsif p_model='single' then
  insert into public.contract_installments(contract_id,sequence,description,amount,due_date,due_days_before) values(c.id,1,'Pagamento único',c.total,c.final_due_date,c.due_days_before);
 elsif p_model='deposit_balance' and c.total>c.deposit_amount then
  insert into public.contract_installments(contract_id,sequence,description,amount,due_date,due_days_before) values(c.id,seq+1,'Saldo final',c.total-c.deposit_amount,c.final_due_date,c.due_days_before);
 end if;
 select coalesce(sum(i.amount),0) into planned from public.contract_installments i where i.contract_id=c.id;
 if planned>c.total or (p_model<>'flexible' and planned<>c.total) or exists(select 1 from public.contract_installments where contract_id=c.id and due_date>c.final_due_date) then raise exception 'Installments must match contract total and final date' using errcode='23514';end if;
 perform public.decpro_contract_audit(c.id,'deposit_configured','Plano e entrada configurados',jsonb_build_object('model',p_model,'deposit',c.deposit_amount));
 perform set_config('decpro.contract_build','',true);perform public.decpro_refresh_contract(c.id);
end $$;

create function public.decpro_create_managed_contract(p_organization uuid,p_data jsonb,p_key uuid,p_quote uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare c public.client_contracts;q public.quotes;v public.quote_versions;cid uuid;client_uid uuid;eid uuid;lead uuid;pid uuid;sid uuid;category text;total numeric;deposit numeric;deposit_value numeric;due date;days integer;result uuid;begin
 if not public.decpro_can_operate(p_organization) or p_key is null then raise exception 'Tenant access denied' using errcode='42501';end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>32768 then raise exception 'Invalid contract data' using errcode='23514';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_organization::text||coalesce(p_quote::text,p_key::text),4));
 select id into result from public.client_contracts where organization_id=p_organization and (creation_key=p_key or (p_quote is not null and quote_id=p_quote));if result is not null then return result;end if;
 if p_quote is not null then
  select * into q from public.quotes where id=p_quote and organization_id=p_organization and is_commercial for update;
  if q.id is null or q.proposal_state<>'accepted' then raise exception 'Accepted proposal required' using errcode='23514';end if;
  select * into v from public.quote_versions where quote_id=q.id and version=q.accepted_version;
  if v.id is null then raise exception 'Accepted snapshot required' using errcode='23514';end if;
  total=v.total;cid=q.client_id;client_uid=q.recipient_user_id;eid=q.event_id;lead=q.lead_id;pid=q.provider_id;
 else
  cid=nullif(p_data->>'client_id','')::uuid;eid=nullif(p_data->>'event_id','')::uuid;total=(p_data->>'total')::numeric;pid=nullif(p_data->>'provider_id','')::uuid;
  select linked_user_id into client_uid from public.clients where id=cid and organization_id=p_organization;
 end if;
 if not exists(select 1 from public.clients where id=cid and organization_id=p_organization and not is_draft) then raise exception 'Client access denied' using errcode='42501';end if;
 if eid is not null and not exists(select 1 from public.events where id=eid and organization_id=p_organization and client_id=cid and not is_draft) then raise exception 'Event access denied' using errcode='42501';end if;
 if pid is null then select id into pid from public.provider_profiles where organization_id=p_organization order by created_at,id limit 1;end if;
 sid=nullif(p_data->>'supplier_id','')::uuid;
 category=coalesce(nullif(p_data->>'category_id',''),(select category_id from public.provider_profiles where id=pid));
 if total is null or total<=0 or total>100000000 or total::text in ('NaN','Infinity','-Infinity') or nullif(trim(p_data->>'title'),'') is null then raise exception 'Invalid contract amount or title' using errcode='23514';end if;
 deposit_value=coalesce(nullif(p_data->>'deposit_value','')::numeric,0);
 if deposit_value::text in ('NaN','Infinity','-Infinity') or deposit_value<0 then raise exception 'Invalid deposit' using errcode='23514';end if;
 if p_data->>'deposit_type'='percent' then if deposit_value>100 then raise exception 'Invalid deposit' using errcode='23514';end if;deposit=round(total*deposit_value/100,2);
 elsif p_data->>'deposit_type'='fixed' then deposit=round(deposit_value,2);else raise exception 'Invalid deposit type' using errcode='23514';end if;
 if deposit>total then raise exception 'Deposit exceeds total' using errcode='23514';end if;
 days=nullif(p_data->>'days_before','')::integer;due=nullif(p_data->>'final_due_date','')::date;
 if days is not null then if days not between 0 and 3650 then raise exception 'Invalid relative deadline' using errcode='23514';end if;select event_date-days into due from public.events where id=eid and organization_id=p_organization;end if;
 if due is null then raise exception 'Final date required' using errcode='23514';end if;
 insert into public.client_contracts(organization_id,external_client_id,client_id,provider_id,event_id,supplier_id,commercial_lead_id,quote_id,quote_version_id,accepted_total,creation_key,source_kind,title,description,total,deposit_type,deposit_value,deposit_amount,contract_date,start_date,final_due_date,due_days_before,terms,notes,assigned_to,category_id)
 values(p_organization,cid,client_uid,pid,eid,sid,lead,p_quote,v.id,case when p_quote is not null then total end,p_key,'commercial',left(trim(p_data->>'title'),200),coalesce(nullif(left(p_data->>'description',500),''),left(trim(p_data->>'title'),500)),total,p_data->>'deposit_type',deposit_value,deposit,coalesce(nullif(p_data->>'contract_date','')::date,(now() at time zone 'America/Sao_Paulo')::date),nullif(p_data->>'start_date','')::date,due,days,left(p_data->>'terms',4000),left(p_data->>'notes',4000),nullif(p_data->>'assigned_to','')::uuid,category) returning id into result;
 perform public.decpro_contract_audit(result,'created','Contrato criado');
 if p_quote is not null then perform public.decpro_contract_audit(result,'from_proposal','Originado da versão aceita',jsonb_build_object('quote_id',q.id,'version',v.version,'accepted_total',v.total));end if;
 perform public.decpro_save_contract_plan(result,coalesce(p_data->>'payment_model','flexible'),coalesce(p_data->'installments','[]'),nullif(p_data->>'deposit_due','')::date);
 if coalesce((p_data->>'activate')::boolean,false) then update public.client_contracts set status='confirmed' where id=result;perform public.decpro_contract_audit(result,'activated','Contrato ativo');end if;
 return result;
end $$;

create function public.decpro_record_contract_payment(p_contract uuid,p_amount numeric,p_date date,p_method text,p_note text,p_key uuid,p_manual boolean default false) returns uuid
language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;result uuid;reserved numeric;begin
 select * into c from public.client_contracts where id=p_contract for update;
 if c.id is null or (p_manual and not public.decpro_contract_manager(c.id)) or (not p_manual and (not public.decpro_is_client() or c.client_id is distinct from auth.uid())) then raise exception 'Payment access denied' using errcode='42501';end if;
 if p_key is not null then select id into result from public.contract_payments where contract_id=c.id and operation_key=p_key;if result is not null then return result;end if;end if;
 if c.status not in ('confirmed','breached') then raise exception 'Active contract required' using errcode='23514';end if;
 select coalesce(sum(amount),0) into reserved from public.contract_payments where contract_id=c.id and status in ('reported','confirmed');
 if p_amount is null or p_amount<=0 or p_amount::text in ('NaN','Infinity','-Infinity') or round(p_amount,2)>c.total-reserved or p_date is null or p_date>(now() at time zone 'America/Sao_Paulo')::date then raise exception 'Invalid payment amount or date' using errcode='23514';end if;
 insert into public.contract_payments(contract_id,amount,payment_date,method,notes,origin,status,reported_by,confirmed_by,confirmed_at,operation_key)
 values(c.id,round(p_amount,2),p_date,p_method,left(p_note,4000),case when p_manual then 'manual' else 'client' end,case when p_manual then 'confirmed' else 'reported' end,auth.uid(),case when p_manual then auth.uid() end,case when p_manual then now() end,p_key) returning id into result;
 perform public.decpro_contract_audit(c.id,case when p_manual then 'payment_confirmed' else 'payment_reported' end,case when p_manual then 'Recebimento registrado manualmente' else 'Pagamento informado pela cliente' end,jsonb_build_object('payment_id',result,'amount',round(p_amount,2),'date',p_date,'manual',p_manual));return result;
end $$;
create or replace function public.decpro_report_payment(p_contract uuid,p_amount numeric,p_date date) returns uuid language plpgsql security definer set search_path='' as $$ begin
 return public.decpro_record_contract_payment(p_contract,p_amount,p_date,'other',null,null,false);
end $$;
-- Preserve portal acceptance without allowing a customer to activate a tenant draft.
create or replace function public.decpro_accept_contract(p_contract uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_is_client() then raise exception 'Client identity required' using errcode='42501';end if;
 update public.client_contracts set status='confirmed' where id=p_contract and client_id=auth.uid() and status='proposed' and source_kind='portal';
 if not found then raise exception 'Invalid proposal';end if;
 perform public.decpro_contract_audit(p_contract,'accepted','Contrato aceito pela cliente');
end $$;
create or replace function public.decpro_confirm_contract_payment(p_payment uuid,p_confirm boolean default true) returns void language plpgsql security definer set search_path='' as $$ declare p public.contract_payments;c public.client_contracts;paid numeric;begin
 select * into p from public.contract_payments where id=p_payment;
 select * into c from public.client_contracts where id=p.contract_id for update;
 if c.id is null or not public.decpro_contract_manager(c.id) then raise exception 'Provider confirmation required' using errcode='42501';end if;
 select * into p from public.contract_payments where id=p_payment for update;
 if (p_confirm and p.status='confirmed') or (not p_confirm and p.status='rejected') then return;end if;
 if p.status<>'reported' or c.status not in ('confirmed','breached') then raise exception 'Pending payment required' using errcode='23514';end if;
 select coalesce(sum(amount),0) into paid from public.contract_payments where contract_id=c.id and status='confirmed';
 if p_confirm and p.amount>c.total-paid then raise exception 'Payment exceeds balance' using errcode='23514';end if;
 update public.contract_payments set status=case when p_confirm then 'confirmed' else 'rejected' end,confirmed_by=auth.uid(),confirmed_at=now() where id=p.id;
 perform public.decpro_contract_audit(c.id,case when p_confirm then 'payment_confirmed' else 'payment_rejected' end,'Pagamento conferido pelo profissional',jsonb_build_object('payment_id',p.id,'amount',p.amount));
end $$;
create or replace function public.decpro_add_installment(p_contract uuid,p_amount numeric,p_due date) returns uuid language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;result uuid;begin
 select * into c from public.client_contracts where id=p_contract for update;
 if not public.decpro_contract_manager(c.id) or c.status not in ('proposed','confirmed','breached') then raise exception 'Provider access denied' using errcode='42501';end if;
 if p_amount is null or p_amount<=0 or p_amount::text in ('NaN','Infinity','-Infinity') or p_due is null or p_due>c.final_due_date or (select coalesce(sum(amount),0) from public.contract_installments where contract_id=c.id and cancelled_at is null)+round(p_amount,2)>c.total then raise exception 'Invalid installment' using errcode='23514';end if;
 insert into public.contract_installments(contract_id,sequence,description,amount,due_date) values(c.id,(select coalesce(max(sequence),0)+1 from public.contract_installments where contract_id=c.id),'Parcela',round(p_amount,2),p_due) returning id into result;
 perform public.decpro_contract_audit(c.id,'installment_created','Parcela adicionada',jsonb_build_object('id',result,'amount',round(p_amount,2),'due_date',p_due));return result;
end $$;
create function public.decpro_contract_transition(p_contract uuid,p_status text,p_date timestamptz default null,p_reason text default null,p_note text default null) returns void language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;begin
 select * into c from public.client_contracts where id=p_contract for update;
 if not public.decpro_contract_manager(c.id) then raise exception 'Contract manager required' using errcode='42501';end if;
 if p_status not in ('confirmed','cancelled','breached') then raise exception 'Invalid contract transition' using errcode='23514';end if;
 if c.status=p_status then return;end if;
 if c.status='cancelled' or (p_status='confirmed' and c.status not in ('proposed','breached')) or (p_status='breached' and c.status<>'confirmed') then raise exception 'Invalid contract transition' using errcode='23514';end if;
 if p_status='cancelled' and (p_date is null or nullif(trim(p_reason),'') is null) then raise exception 'Cancellation reason and date required' using errcode='23514';end if;
 update public.client_contracts set status=p_status,cancelled_at=case when p_status='cancelled' then p_date else cancelled_at end,cancellation_reason=case when p_status='cancelled' then left(p_reason,500) else cancellation_reason end,cancellation_note=case when p_status='cancelled' then left(p_note,4000) else cancellation_note end where id=c.id;
 perform public.decpro_contract_audit(c.id,case p_status when 'cancelled' then 'cancelled' when 'breached' then 'breached' else 'activated' end,p_reason,jsonb_build_object('date',p_date,'note',left(p_note,4000)));
end $$;
create function public.decpro_change_contract_due(p_contract uuid,p_installment uuid,p_due date,p_days integer,p_note text) returns void language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;old_due date;begin
 select * into c from public.client_contracts where id=p_contract for update;
 if not public.decpro_contract_manager(c.id) or c.status in ('cancelled','completed') then raise exception 'Contract manager required' using errcode='42501';end if;
 if nullif(trim(p_note),'') is null then raise exception 'Deadline change note required' using errcode='23514';end if;
 if p_days is not null then if p_days not between 0 and 3650 then raise exception 'Invalid relative deadline' using errcode='23514';end if;select event_date-p_days into p_due from public.events where id=c.event_id and organization_id=c.organization_id;end if;
 if p_due is null then raise exception 'Due date required' using errcode='23514';end if;
 if p_installment is null then
  if exists(select 1 from public.contract_installments where contract_id=c.id and cancelled_at is null and due_date>p_due and due_days_before is null) then raise exception 'Fixed installments exceed final date' using errcode='23514';end if;
  old_due=c.final_due_date;update public.client_contracts set final_due_date=p_due,due_days_before=p_days where id=c.id;
 else
  select due_date into old_due from public.contract_installments where id=p_installment and contract_id=c.id for update;
  if old_due is null or p_due>c.final_due_date or exists(select 1 from public.decpro_contract_schedule(c.id) where id=p_installment and status='paid') then raise exception 'Open installment required' using errcode='23514';end if;
  update public.contract_installments set due_date=p_due,due_days_before=p_days where id=p_installment;
 end if;
 perform public.decpro_contract_audit(c.id,'due_changed',p_note,jsonb_build_object('installment_id',p_installment,'old',old_due,'new',p_due,'days_before',p_days));
end $$;
create function public.decpro_contract_event_date() returns trigger language plpgsql security definer set search_path='' as $$ declare c record;begin
 if new.event_date is not distinct from old.event_date then return null;end if;
 for c in select * from public.client_contracts where event_id=new.id and organization_id=new.organization_id and status not in ('cancelled','completed') and (due_days_before is not null or exists(select 1 from public.contract_installments where contract_id=client_contracts.id and due_days_before is not null)) for update loop
  if new.event_date is null then raise exception 'Relative contract deadlines need an event date' using errcode='23514';end if;
  perform set_config('decpro.contract_build',c.id::text,true);
  if c.due_days_before is not null then update public.client_contracts set final_due_date=new.event_date-c.due_days_before where id=c.id;end if;
  update public.contract_installments i set due_date=new.event_date-i.due_days_before where i.contract_id=c.id and i.due_days_before is not null and not exists(select 1 from public.decpro_contract_schedule(c.id) s where s.id=i.id and s.status='paid');
  perform public.decpro_contract_audit(c.id,'due_changed','Datas relativas recalculadas após alteração do evento',jsonb_build_object('old_event_date',old.event_date,'new_event_date',new.event_date));
  perform set_config('decpro.contract_build','',true);perform public.decpro_refresh_contract(c.id);
 end loop;return null;
end $$;
create trigger receipt_event_dates after update of event_date on public.events for each row execute function public.decpro_contract_event_date();

create or replace function public.decpro_contract_info(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_contract_member(p_id) then raise exception 'Contract access denied' using errcode='42501';end if;
 select to_jsonb(c)||jsonb_build_object('company_name',coalesce(o.name,p.company_name),'full_name',coalesce(cl.full_name,cp.full_name),'event_name',e.name,'manager',public.decpro_contract_manager(c.id),'balance_info',public.decpro_contract_balance(c.id),'origin',case when c.quote_id is not null then 'proposal' when c.source_kind='commercial' then 'manual' else c.source_kind end)
 into result from public.client_contracts c left join public.organizations o on o.id=c.organization_id left join public.provider_profiles p on p.id=c.provider_id left join public.clients cl on cl.id=c.external_client_id left join public.client_profiles cp on cp.user_id=c.client_id left join public.events e on e.id=c.event_id where c.id=p_id;
 if not public.decpro_contract_manager(p_id) then result=result-'assigned_to'-'creation_key'-'cancellation_note';end if;return result;
end $$;
create or replace function public.decpro_contract_page(p_page integer default 1,p_conversation uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;
 with filtered as(select c.id,c.provider_id,c.description,c.title,c.total,c.deposit_amount,c.final_due_date,c.contract_date,c.status,c.source_kind,c.organization_id,coalesce(o.name,p.company_name) as company_name,coalesce(cl.full_name,cp.full_name) as full_name
 from public.client_contracts c left join public.provider_profiles p on p.id=c.provider_id left join public.organizations o on o.id=c.organization_id left join public.clients cl on cl.id=c.external_client_id left join public.client_profiles cp on cp.user_id=c.client_id
 where public.decpro_contract_member(c.id) and (p_conversation is null or exists(select 1 from public.conversations v where v.id=p_conversation and v.client_id=c.client_id and v.provider_id=c.provider_id))),
 page as(select * from filtered order by contract_date desc,id limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12),enriched as(select page.*,public.decpro_contract_balance(id) as balance_info from page)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(to_jsonb(enriched)||jsonb_build_object('paid',(balance_info->>'paid')::numeric,'reported',(balance_info->>'reported')::numeric,'next_due',balance_info->>'next_due') order by contract_date desc,id) from enriched),'[]')) into result;return result;
end $$;
create function public.decpro_managed_contract_page(p_organization uuid,p_page integer default 1,p_search text default '',p_status text default '',p_event uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 with filtered as(select c.id,c.title,c.description,c.total,c.deposit_amount,c.final_due_date,c.contract_date,c.status,c.quote_id,c.event_id,e.name as event_name,coalesce(cl.full_name,cp.full_name) as full_name
 from public.client_contracts c left join public.clients cl on cl.id=c.external_client_id left join public.client_profiles cp on cp.user_id=c.client_id left join public.events e on e.id=c.event_id where c.organization_id=p_organization and c.source_kind in ('commercial','portal') and (p_event is null or c.event_id=p_event) and (p_search='' or concat_ws(' ',c.title,c.description,cl.full_name,e.name) ilike '%'||left(p_search,100)||'%') and (p_status='' or c.status=p_status)),
 page as(select * from filtered order by contract_date desc,id limit 24 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*24)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(to_jsonb(page)||jsonb_build_object('balance_info',public.decpro_contract_balance(id)) order by contract_date desc,id) from page),'[]')) into result;return result;
end $$;
create function public.decpro_contract_installments_page(p_contract uuid,p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_contract_member(p_contract) then raise exception 'Contract access denied' using errcode='42501';end if;
 with s as(select * from public.decpro_contract_schedule(p_contract)),page as(select * from s order by due_date,sequence,id limit 24 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*24)
 select jsonb_build_object('total',(select count(*) from s),'rows',coalesce((select jsonb_agg(page order by due_date,sequence,id) from page),'[]')) into result;return result;
end $$;
create function public.decpro_receivables_summary(p_organization uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 with contracts as(select * from public.client_contracts where organization_id=p_organization and source_kind in ('commercial','portal')),active as(select * from contracts where status in ('confirmed','breached')),s as(select schedule.* from active c cross join lateral public.decpro_contract_schedule(c.id) schedule)
 select jsonb_build_object('receivable',coalesce((select sum(balance) from s where status in ('pending','partial','overdue')),0),'overdue',coalesce((select sum(balance) from s where status='overdue'),0),'next_due',(select min(due_date) from s where balance>0),'pending_confirmation',(select count(*) from public.contract_payments p join contracts c on c.id=p.contract_id where p.status='reported'),'received_period',coalesce((select sum(p.amount) from public.contract_payments p join contracts c on c.id=p.contract_id where p.status='confirmed' and p.payment_date>=date_trunc('month',now() at time zone 'America/Sao_Paulo')::date and p.payment_date<=(now() at time zone 'America/Sao_Paulo')::date),0)) into result;return result;
end $$;
create or replace function public.decpro_client_summary() returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_is_client() then raise exception 'Client required' using errcode='42501';end if;
 with contracts as(select id,total from public.client_contracts where client_id=auth.uid() and status in ('confirmed','completed','breached')),paid as(select coalesce(sum(p.amount),0) as amount from public.contract_payments p join contracts c on c.id=p.contract_id where p.status='confirmed')
 select jsonb_build_object('budget',cp.budget,'contracted',coalesce((select sum(total) from contracts),0),'paid',(select amount from paid),'due',coalesce((select sum(total) from contracts),0)-(select amount from paid),'remaining',cp.budget-coalesce((select sum(total) from contracts),0)) into result from public.client_profiles cp where user_id=auth.uid();return result;
end $$;

create or replace function public.decpro_upcoming_client_payments() returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_is_client() then raise exception 'Client required' using errcode='42501';end if;
 with due as(select id,coalesce(title,description) as description,public.decpro_next_contract_due(id) as next_due from public.client_contracts where client_id=auth.uid() and status in ('confirmed','breached')),page as(select * from due where next_due is not null order by next_due,id limit 3)
 select coalesce(jsonb_agg(page),'[]'::jsonb) into result from page;return result;
end $$;

-- Only the existing image decoder/tenant upload pipeline is used for attachments.
create function public.decpro_attach_contract_image(p_contract uuid,p_payment uuid,p_path text) returns void language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;begin
 select * into c from public.client_contracts where id=p_contract for update;
 if not public.decpro_contract_manager(c.id) or c.organization_id is null or p_path not like c.organization_id::text||'/contracts/'||c.id::text||'/%' or p_path !~ '^[a-zA-Z0-9_/-]+\.optimized\.webp$' or position('..' in p_path)>0 then raise exception 'Contract image access denied' using errcode='42501';end if;
 if not exists(select 1 from storage.objects where bucket_id='decpro-assets' and name=p_path) then raise exception 'Uploaded image required' using errcode='23514';end if;
 if p_payment is null then update public.client_contracts set signed_path=p_path where id=c.id;
 else update public.contract_payments set receipt_path=p_path where id=p_payment and contract_id=c.id;if not found then raise exception 'Payment access denied' using errcode='42501';end if;end if;
 perform public.decpro_contract_audit(c.id,'attachment_added','Imagem anexada ao contrato');
end $$;
create function public.decpro_contract_asset_read(p_name text) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.client_contracts c where public.decpro_contract_member(c.id) and
 (c.signed_path=p_name or replace(c.signed_path,'.optimized.webp','.thumb.webp')=p_name or exists(select 1 from public.contract_payments p where p.contract_id=c.id and (p.receipt_path=p_name or replace(p.receipt_path,'.optimized.webp','.thumb.webp')=p_name))));
$$;
drop policy decpro_assets_boundary on storage.objects;
create policy decpro_assets_read_boundary on storage.objects as restrictive for select to public using(bucket_id<>'decpro-assets' or (auth.uid() is not null and (public.decpro_asset_access(name) or public.decpro_contract_asset_read(name))));
create policy decpro_assets_write_boundary on storage.objects as restrictive for insert to public with check(bucket_id<>'decpro-assets' or (auth.uid() is not null and public.decpro_asset_access(name)));
create policy decpro_assets_delete_boundary on storage.objects as restrictive for delete to public using(bucket_id<>'decpro-assets' or (auth.uid() is not null and public.decpro_asset_access(name)));
create policy receipt_assets_read on storage.objects for select to authenticated using(bucket_id='decpro-assets' and public.decpro_contract_asset_read(name));

do $$ declare f record;begin
 for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('decpro_contract_manager','decpro_contract_member','decpro_contract_asset_read','decpro_contract_balance','decpro_next_contract_due','decpro_contract_info','decpro_contract_page','decpro_client_summary','decpro_save_contract_plan','decpro_create_managed_contract','decpro_record_contract_payment','decpro_report_payment','decpro_confirm_contract_payment','decpro_add_installment','decpro_contract_transition','decpro_change_contract_due','decpro_managed_contract_page','decpro_contract_installments_page','decpro_receivables_summary','decpro_attach_contract_image') loop
  execute format('revoke all on function %s from public,anon',f.signature);execute format('grant execute on function %s to authenticated',f.signature);
 end loop;
 for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('decpro_contract_schedule','decpro_contract_audit','decpro_receipt_guard','decpro_refresh_contract','decpro_receipt_refresh_trigger','decpro_contract_event_date') loop execute format('revoke all on function %s from public,anon,authenticated',f.signature);end loop;
end $$;
-- Existing confirmed organization-backed portal receipts participate immediately.
do $$ declare contract_row record;begin
 update public.client_contracts c set organization_id=p.organization_id from public.provider_profiles p where c.source_kind='portal' and c.organization_id is null and c.provider_id=p.id and p.organization_id is not null;
 for contract_row in select id from public.client_contracts where source_kind='portal' and organization_id is not null loop perform public.decpro_refresh_contract(contract_row.id);end loop;
end $$;
notify pgrst,'reload schema';
commit;
