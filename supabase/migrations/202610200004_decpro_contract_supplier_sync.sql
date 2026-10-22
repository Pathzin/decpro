-- LOCAL ONLY, pending manual review/application AFTER 202610200003.
-- An initialized professional profile may legitimately have no city/state.
-- Do not invent a location or let an optional partner projection roll back a
-- signature review, receipt, ledger or event integration. Reuse existing links;
-- create the missing partner only on a later refresh with real location data.
-- No table, RLS, ACL, signature, historical data or stored document changes.
begin;
-- Stop rather than overwrite an unknown manual customization. Normalize only
-- line endings so copying this script between operating systems is harmless.
do $$ declare fingerprint text;begin
 select md5(replace(prosrc,E'\r\n',E'\n')) into fingerprint from pg_proc
 where oid='public.decpro_refresh_contract(uuid)'::regprocedure;
 if fingerprint is null or fingerprint not in ('1895fc8aa826fd0b47384e05f6b8bd24','03d334ae0be6205cbd3477c2340c96f5') then
  raise exception 'Contract refresh definition differs from reviewed baseline; inspect before applying 202610200004';
 end if;
end $$;
CREATE OR REPLACE FUNCTION public.decpro_refresh_contract(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if c.category_id is not null and coalesce((public.decpro_planning_rule(c.organization_id,'contract_checklist')->>'enabled')::boolean,true) then
   insert into public.event_tasks(organization_id,event_id,description,status,category_id,service_state) select c.organization_id,c.event_id,name,'concluido',id,'defined' from public.provider_categories where id=c.category_id
   on conflict(organization_id,event_id,category_id) where category_id is not null do update set status='concluido',service_state='defined';
  end if;
  sid=c.supplier_id;
  if sid is null and c.provider_id is not null then
   select * into prov from public.provider_profiles where id=c.provider_id;
   select id into sid from public.suppliers where organization_id=c.organization_id and provider_id=prov.id order by created_at,id limit 1;
   if sid is null and nullif(trim(prov.city),'') is not null and nullif(trim(prov.state),'') is not null then insert into public.suppliers(organization_id,provider_id,name,company_name,category,city,state,phone) values(c.organization_id,prov.id,prov.professional_name,prov.company_name,coalesce((select name from public.provider_categories where id=c.category_id),'Serviço'),prov.city,prov.state,prov.phone) returning id into sid;end if;
  end if;
  if sid is not null and not exists(select 1 from public.event_suppliers where organization_id=c.organization_id and event_id=c.event_id and supplier_id=sid) then
   insert into public.event_suppliers(organization_id,event_id,supplier_id,category,status,quoted_value) values(c.organization_id,c.event_id,sid,coalesce((select name from public.provider_categories where id=c.category_id),'Serviço'),'confirmado',c.total);
  end if;
  update public.events set commercial_stage='fechado' where id=c.event_id and organization_id=c.organization_id and commercial_stage is distinct from 'fechado';
  if c.commercial_lead_id is not null then update public.commercial_leads set stage='fechado' where id=c.commercial_lead_id and stage<>'fechado';end if;
 end if;
 perform set_config('decpro.contract_refresh','',true);
end $function$
;
notify pgrst,'reload schema';
commit;
