-- Either side can register a contract closed outside Romam; the other side
-- recognises it or answers "Não reconheço".
-- * registered_by records who registered it. A contract registered by one side
--   never becomes active by that side's client-facing confirmation alone:
--   the client cannot accept a contract the client registered.
-- * A client registers a contract with a professional found on Romam. It starts
--   as 'proposed' and counts in the budget only after the professional
--   recognises it (normal manager activation).
-- * "Não reconheço": on a pending contract it cancels it with the reason kept;
--   on an active one it flags the dispute for both sides and the contract
--   leaves the client's committed budget until the flag is withdrawn.
--   Payments, installments and history are never deleted.
begin;

alter table public.client_contracts
 add column registered_by text not null default 'provider' check(registered_by in ('provider','client')),
 add column disputed_by text check(disputed_by in ('provider','client')),
 add column disputed_at timestamptz,
 add column dispute_reason text check(dispute_reason is null or length(trim(dispute_reason)) between 2 and 500),
 add constraint contract_dispute_shape check((disputed_by is null)=(disputed_at is null) and (disputed_by is null)=(dispute_reason is null));

-- Clients only accept contracts a professional registered.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_accept_contract(uuid)'::regprocedure;
 body=regexp_replace(original,'and\s+status\s*=\s*''proposed''\s+and\s+source_kind\s*=\s*''portal''\s*;','and status=''proposed'' and source_kind=''portal'' and registered_by=''provider'';');
 if body=original then raise exception 'Accept contract patch failed';end if;
 execute format('create or replace function public.decpro_accept_contract(p_contract uuid) returns void language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;

create function public.decpro_client_register_contract(p_provider uuid,p_data jsonb,p_key uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare cp public.client_profiles;title text;total numeric;signed date;due date;result uuid;today date=(now() at time zone 'America/Sao_Paulo')::date;begin
 if not public.decpro_is_client() or p_key is null then raise exception 'Client required' using errcode='42501';end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>8000 then raise exception 'Invalid contract' using errcode='23514';end if;
 if not public.decpro_visible_provider(p_provider) then raise exception 'Provider not found' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_key::text,9));
 select id into result from public.client_contracts where client_id=auth.uid() and creation_key=p_key;if result is not null then return result;end if;
 select * into cp from public.client_profiles where user_id=auth.uid();
 title=nullif(trim(p_data->>'title'),'');
 total=nullif(p_data->>'total','')::numeric;
 signed=coalesce(nullif(p_data->>'contract_date','')::date,today);
 due=coalesce(nullif(p_data->>'final_due_date','')::date,cp.event_date,signed);
 if title is null or length(title)>200 or total is null or total<=0 or total>100000000 or total::text in ('NaN','Infinity','-Infinity') or signed>today or due<signed then raise exception 'Invalid contract' using errcode='23514';end if;
 if (select count(*) from public.client_contracts where client_id=auth.uid() and registered_by='client' and status='proposed')>=20 then raise exception 'Too many pending contracts' using errcode='23514';end if;
 insert into public.client_contracts(client_id,provider_id,organization_id,title,description,total,deposit_type,deposit_value,deposit_amount,contract_date,final_due_date,creation_key,registered_by,notes)
 select auth.uid(),p.id,p.organization_id,title,left(coalesce(nullif(trim(p_data->>'description'),''),title),500),round(total,2),'fixed',0,0,signed,due,p_key,'client',left(nullif(trim(p_data->>'notes'),''),2000)
 from public.provider_profiles p where p.id=p_provider returning id into result;
 perform public.decpro_contract_audit(result,'proposed','Contrato registrado pela cliente');
 perform public.decpro_notify_provider(p_provider,(select organization_id from public.provider_profiles where id=p_provider),'client-contract:'||result,'Uma cliente registrou um contrato com você. Confira e reconheça.','commercial','contract_signature',result,'/contratos/'||result,'/profissional/contratos/'||result);
 return result;
end $$;

create function public.decpro_contract_dispute(p_contract uuid,p_reason text,p_withdraw boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare c public.client_contracts;side text;begin
 select * into c from public.client_contracts where id=p_contract for update;
 if c.id is null then raise exception 'Contract access denied' using errcode='42501';end if;
 if c.client_id=auth.uid() and public.decpro_is_client() then side='client';
 elsif public.decpro_contract_manager(c.id) then side='provider';
 else raise exception 'Contract access denied' using errcode='42501';end if;
 if p_withdraw then
  if c.disputed_by is distinct from side then raise exception 'Only who disputed can withdraw' using errcode='42501';end if;
  update public.client_contracts set disputed_by=null,disputed_at=null,dispute_reason=null where id=c.id;
  perform public.decpro_contract_audit(c.id,'dispute_withdrawn',null);return;
 end if;
 if side=c.registered_by then raise exception 'The registering side cannot dispute its own contract' using errcode='42501';end if;
 if c.status='cancelled' or c.disputed_by is not null then return;end if;
 if p_reason is null or length(trim(p_reason)) not between 2 and 500 then raise exception 'Dispute reason required' using errcode='23514';end if;
 if c.status='proposed' then
  update public.client_contracts set status='cancelled',cancelled_at=now(),cancellation_reason=case side when 'client' then 'Não reconhecido pela cliente' else 'Não reconhecido pelo profissional' end,cancellation_note=left(trim(p_reason),500),disputed_by=side,disputed_at=now(),dispute_reason=left(trim(p_reason),500) where id=c.id;
 else
  update public.client_contracts set disputed_by=side,disputed_at=now(),dispute_reason=left(trim(p_reason),500) where id=c.id;
 end if;
 perform public.decpro_contract_audit(c.id,'disputed',left(trim(p_reason),500));
 if side='client' then perform public.decpro_notify_provider(c.provider_id,c.organization_id,'dispute:'||c.id,'A cliente não reconheceu um contrato registrado por você.','commercial','contract_signature',c.id,'/contratos/'||c.id,'/profissional/contratos/'||c.id);
 else perform public.decpro_notify(c.organization_id,c.client_id,'dispute:'||c.id,'O profissional não reconheceu o contrato que você registrou.','commercial','contract_signature',c.id,'/cliente/gastos/'||c.id);end if;
end $$;

-- A disputed contract leaves the client's committed budget.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_client_summary()'::regprocedure;
 body=regexp_replace(original,'where\s+status\s+in\s*\(\s*''accepted''\s*,\s*''confirmed''\s*,\s*''completed''\s*,\s*''breached''\s*\)\s*\)','where status in (''accepted'',''confirmed'',''completed'',''breached'') and not exists(select 1 from public.client_contracts x where x.id=decpro_client_expenses.id and x.disputed_at is not null))');
 if body=original then raise exception 'Client summary patch failed';end if;
 execute format('create or replace function public.decpro_client_summary() returns jsonb language plpgsql stable security definer set search_path='''' as $fn$%s$fn$',body);
 select prosrc into original from pg_proc where oid='public.decpro_client_expenses_page(integer)'::regprocedure;
 body=regexp_replace(original,'jsonb_agg\s*\(\s*to_jsonb\s*\(\s*page\s*\)\s+order\s+by','jsonb_agg(to_jsonb(page)||coalesce((select jsonb_build_object(''registered_by'',x.registered_by,''disputed_by'',x.disputed_by) from public.client_contracts x where x.id=page.id),''{}''::jsonb) order by');
 if body=original then raise exception 'Expenses page patch failed';end if;
 execute format('create or replace function public.decpro_client_expenses_page(p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='''' as $fn$%s$fn$',body);
end $$;

-- Professionals the client already talked to, saved or received a proposal from.
create function public.decpro_client_contract_providers() returns table(id uuid,name text) language sql stable security definer set search_path='' as $$
 select p.id,coalesce(nullif(p.company_name,''),p.professional_name) from public.provider_profiles p
 where public.decpro_is_client() and public.decpro_visible_provider(p.id) and (
  exists(select 1 from public.conversations c where c.provider_id=p.id and c.client_id=auth.uid())
  or exists(select 1 from public.client_favorites f where f.provider_id=p.id and f.client_id=auth.uid())
  or exists(select 1 from public.quotes q where q.provider_id=p.id and q.recipient_user_id=auth.uid()))
 order by 2,1 limit 200;
$$;

revoke all on function public.decpro_client_register_contract(uuid,jsonb,uuid),public.decpro_contract_dispute(uuid,text,boolean),public.decpro_client_contract_providers() from public,anon,authenticated;
grant execute on function public.decpro_client_register_contract(uuid,jsonb,uuid),public.decpro_contract_dispute(uuid,text,boolean),public.decpro_client_contract_providers() to authenticated;
notify pgrst,'reload schema';
commit;
