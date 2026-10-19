-- Apply manually AFTER 202610170001. Existing contracts retain legacy behavior.
-- New proposal-derived contracts require signature + professional review before
-- activation. No receipts/payments are created by signature or review.
begin;
alter table public.client_contracts add column signature_state text not null default 'legacy'
 check(signature_state in ('legacy','draft','awaiting_signature','signed','reviewed')),
 add column document_snapshot jsonb,add column document_hash text;
create table public.contract_signatures(
 id uuid primary key default gen_random_uuid(),contract_id uuid not null references public.client_contracts(id),
 quote_version_id uuid not null references public.quote_versions(id),document_hash text not null,
 signer_user_id uuid references auth.users(id),signer_name text,recorded_by uuid not null references auth.users(id),
 method text not null check(method in ('decpro_electronic','physical')),consent boolean not null check(consent),
 signed_date date not null,created_at timestamptz not null default now(),unique(contract_id),
 check((method='physical' and signer_user_id is null and signer_name is not null and length(trim(signer_name)) between 2 and 150 and signer_name ~ '^[[:alpha:]][[:alpha:][:space:]’''-]*$')
  or (method='decpro_electronic' and signer_user_id is not null and signer_name is null and signer_user_id=recorded_by))
);
alter table public.contract_signatures enable row level security;
revoke all on public.contract_signatures from public,anon,authenticated,service_role;
grant select on public.contract_signatures to authenticated;
create policy contract_signature_read on public.contract_signatures for select to authenticated using(public.decpro_contract_member(contract_id));
create trigger contract_signature_quota before insert or update or delete on public.contract_signatures for each statement execute function public.decpro_limit_write();
create function public.decpro_signature_record_guard() returns trigger language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;begin
 if tg_op<>'INSERT' then raise exception 'Signature evidence is immutable' using errcode='23514';end if;
 select * into c from public.client_contracts where id=new.contract_id for update;
 if new.document_hash is distinct from c.document_hash or new.quote_version_id is distinct from c.quote_version_id or new.recorded_by is distinct from auth.uid() or c.status<>'proposed' then raise exception 'Matching document required' using errcode='23514';end if;
 if new.method='decpro_electronic' then
  if c.signature_state<>'awaiting_signature' or new.signer_user_id is distinct from c.client_id or new.signer_user_id is distinct from auth.uid() or not public.decpro_is_client() then raise exception 'Contract signer denied' using errcode='42501';end if;
 elsif c.signature_state not in ('draft','awaiting_signature') or not public.decpro_contract_manager(c.id) then raise exception 'Contract manager required' using errcode='42501';end if;
 return new;
end $$;
create trigger signature_record_guard before insert or update or delete on public.contract_signatures for each row execute function public.decpro_signature_record_guard();
-- Keep the accepted proposal as the base. Only the authorized draft plan can
-- evolve; parties/names/service schema never come from mutable tables again.
create function decpro_private.contract_document_snapshot(c public.client_contracts) returns jsonb
language sql stable security definer set search_path='' as $$
 select c.document_snapshot||jsonb_build_object(
  'contract_id',c.id,'organization_id',c.organization_id,'external_client_id',c.external_client_id,
  'client_id',c.client_id,'provider_id',c.provider_id,'event_id',c.event_id,'supplier_id',c.supplier_id,
  'quote_id',c.quote_id,'quote_version_id',c.quote_version_id,'accepted_total',c.accepted_total,
  'commercial_lead_id',c.commercial_lead_id,'category_id',c.category_id,'source_kind',c.source_kind,
  'title',c.title,'description',c.description,'terms',c.terms,'total',c.total,
  'contract_date',c.contract_date,'start_date',c.start_date,'service_date',c.service_date,
  'final_due_date',c.final_due_date,'due_days_before',c.due_days_before,
  'deposit_type',c.deposit_type,'deposit_value',c.deposit_value,'deposit_amount',c.deposit_amount,'payment_model',c.payment_model,
  'installments',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'sequence',i.sequence,'description',i.description,'amount',i.amount,'due_date',i.due_date,'is_deposit',i.is_deposit,'due_days_before',i.due_days_before) order by i.sequence,i.due_date,i.id) from public.contract_installments i where i.contract_id=c.id),'[]'::jsonb));
$$;
-- SECURITY INVOKER is intentional: the table-owner check must inspect the
-- actual RPC/DML role, not a SECURITY DEFINER trigger's own effective owner.
create function public.decpro_contract_signature_guard() returns trigger language plpgsql set search_path='' as $$ declare v public.quote_versions;mutable text[];begin
 if tg_op='INSERT' and new.quote_id is not null then
  select * into v from public.quote_versions where id=new.quote_version_id and quote_id=new.quote_id;
  if v.id is null or not exists(select 1 from public.quotes where id=new.quote_id and proposal_state='accepted' and accepted_version=v.version) then raise exception 'Accepted snapshot required' using errcode='23514';end if;
  new.signature_state='draft';new.total=v.total;new.title=left(v.snapshot->>'title',200);
  new.description=coalesce(nullif(left(v.snapshot->>'description',500),''),left(new.title,500));new.terms=v.snapshot->>'terms';
  new.document_snapshot=v.snapshot;
  new.document_snapshot=decpro_private.contract_document_snapshot(new);
  new.document_hash=encode(sha256(convert_to(new.document_snapshot::text,'UTF8')),'hex');
 elsif tg_op='UPDATE' and old.signature_state<>'legacy' then
  -- Everything except these operational lifecycle fields is contractual. This
  -- includes every party/source ID, accepted version, amount, deposit and date.
  -- Frozen: id, organization_id, client_id, external_client_id, provider_id,
  -- event_id, supplier_id, commercial_lead_id, quote_id, quote_version_id,
  -- accepted_total, total, title, description, terms, category_id, source_kind,
  -- contract_date, start_date, service_date, final_due_date, due_days_before,
  -- deposit_type/value/amount, document_snapshot/hash, creation_key, created_at.
  -- payment_model is additionally frozen once the draft plan is sent/signed.
  mutable=array['signature_state','updated_at','status','signed_path','assigned_to','notes','cancelled_at','cancellation_reason','cancellation_note','service_completed_at'];
  if old.signature_state='draft' and public.decpro_contract_manager(old.id) then mutable=array_append(mutable,'payment_model');end if;
  if (to_jsonb(new)-mutable) is distinct from (to_jsonb(old)-mutable) then raise exception 'Contract document is immutable' using errcode='23514';end if;
  if new.signature_state is distinct from old.signature_state and current_user<>pg_get_userbyid((select relowner from pg_class where oid='public.client_contracts'::regclass)) then raise exception 'Use signature actions' using errcode='42501';end if;
  if new.signature_state is distinct from old.signature_state and not (
   (old.signature_state='draft' and new.signature_state='awaiting_signature' and public.decpro_contract_manager(old.id) and old.client_id is not null)
   or (old.signature_state in ('draft','awaiting_signature') and new.signature_state='signed' and exists(select 1 from public.contract_signatures s where s.contract_id=old.id and s.document_hash=old.document_hash and s.quote_version_id=old.quote_version_id and ((s.method='physical' and public.decpro_contract_manager(old.id)) or (old.signature_state='awaiting_signature' and s.signer_user_id=auth.uid() and old.client_id=auth.uid() and public.decpro_is_client()))))
   or (old.signature_state='signed' and new.signature_state='reviewed' and public.decpro_contract_manager(old.id) and exists(select 1 from public.contract_signatures s where s.contract_id=old.id and s.document_hash=old.document_hash and s.quote_version_id=old.quote_version_id))
  ) then raise exception 'Invalid signature transition' using errcode='23514';end if;
  if old.signature_state='draft' then
   if not public.decpro_contract_manager(old.id) then raise exception 'Contract manager required' using errcode='42501';end if;
   new.document_snapshot=decpro_private.contract_document_snapshot(new);
   new.document_hash=encode(sha256(convert_to(new.document_snapshot::text,'UTF8')),'hex');
  end if;
 end if;
 if new.signature_state<>'legacy' and new.status in ('confirmed','completed','breached') and new.signature_state<>'reviewed' then raise exception 'Signature and professional review required' using errcode='23514';end if;
 return new;
end $$;
create trigger signature_contract_guard before insert or update on public.client_contracts for each row execute function public.decpro_contract_signature_guard();
-- Installments are contractual too. Serialize on the parent so a simultaneous
-- send cannot freeze an outdated plan. Receipts remain on their canonical path.
create function public.decpro_signature_installment_guard() returns trigger language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;begin
 select * into c from public.client_contracts where id=case when tg_op='DELETE' then old.contract_id else new.contract_id end for update;
 if c.signature_state<>'legacy' then
  if c.signature_state<>'draft' then raise exception 'Contract document is immutable' using errcode='23514';end if;
  if not public.decpro_contract_manager(c.id) then raise exception 'Contract manager required' using errcode='42501';end if;
 end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
create function public.decpro_signature_installment_snapshot() returns trigger language plpgsql security definer set search_path='' as $$ begin
 update public.client_contracts set payment_model=payment_model where id=case when tg_op='DELETE' then old.contract_id else new.contract_id end and signature_state='draft';return null;
end $$;
create trigger signature_installment_guard before insert or update or delete on public.contract_installments for each row execute function public.decpro_signature_installment_guard();
create trigger signature_installment_snapshot after insert or update or delete on public.contract_installments for each row execute function public.decpro_signature_installment_snapshot();
create function public.decpro_contract_document(p_contract uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare c public.client_contracts;begin
 if not public.decpro_contract_member(p_contract) then raise exception 'Contract access denied' using errcode='42501';end if;
 select * into c from public.client_contracts where id=p_contract;
 return jsonb_build_object('state',c.signature_state,'snapshot',c.document_snapshot,'hash',c.document_hash,'quote_version_id',c.quote_version_id,'signatures',coalesce((select jsonb_agg(to_jsonb(s)-'id') from public.contract_signatures s where contract_id=c.id),'[]'));
end $$;
create function public.decpro_contract_signature_action(p_contract uuid,p_action text,p_hash text,p_confirm boolean,p_date date default null,p_signer_name text default null) returns void language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;signature public.contract_signatures;begin
 if not public.decpro_account_access() then raise exception 'Identity required' using errcode='42501';end if;
 select * into c from public.client_contracts where id=p_contract for update;
 if c.id is null or c.signature_state='legacy' or p_hash is distinct from c.document_hash or p_confirm is distinct from true then raise exception 'Current document confirmation required' using errcode='23514';end if;
 if p_action='review' and c.signature_state='reviewed' and public.decpro_contract_manager(c.id) then return;end if;
 if c.status<>'proposed' then raise exception 'Proposed contract required' using errcode='23514';end if;
 if p_action='send' then
  if not public.decpro_contract_manager(c.id) or c.client_id is null then raise exception 'Contract manager and linked client required' using errcode='42501';end if;
  if c.signature_state='awaiting_signature' then return;end if;
  if c.signature_state<>'draft' then raise exception 'Draft document required' using errcode='23514';end if;
  update public.client_contracts set signature_state='awaiting_signature' where id=c.id;
  perform public.decpro_notify(c.organization_id,c.client_id,'contract:'||c.id,'Contrato disponível para assinatura','commercial','contract_signature',c.id,'/cliente/gastos/'||c.id);
 elsif p_action in ('sign','physical') then
  if p_action='sign' then
   if c.client_id is distinct from auth.uid() or not public.decpro_is_client() then raise exception 'Contract signer denied' using errcode='42501';end if;
   if c.signature_state='signed' and exists(select 1 from public.contract_signatures where contract_id=c.id and signer_user_id=auth.uid() and method='decpro_electronic') then return;end if;
   if c.signature_state<>'awaiting_signature' then raise exception 'Awaiting signature required' using errcode='23514';end if;
  else
   if not public.decpro_contract_manager(c.id) then raise exception 'Contract manager required' using errcode='42501';end if;
   if p_signer_name is null or length(trim(p_signer_name)) not between 2 and 150 or p_signer_name !~ '^[[:alpha:]][[:alpha:][:space:]’''-]*$' then raise exception 'Physical signer name required' using errcode='23514';end if;
   if c.signature_state='signed' and exists(select 1 from public.contract_signatures where contract_id=c.id and method='physical' and signer_name=trim(p_signer_name) and signed_date=p_date) then return;end if;
   if c.signature_state not in ('draft','awaiting_signature') or p_date is null or p_date>(now() at time zone 'America/Sao_Paulo')::date then raise exception 'Physical signature date required' using errcode='23514';end if;
  end if;
  insert into public.contract_signatures(contract_id,quote_version_id,document_hash,signer_user_id,signer_name,recorded_by,method,consent,signed_date)
  values(c.id,c.quote_version_id,c.document_hash,case when p_action='sign' then auth.uid() end,case when p_action='physical' then trim(p_signer_name) end,auth.uid(),case when p_action='sign' then 'decpro_electronic' else 'physical' end,true,case when p_action='sign' then (now() at time zone 'America/Sao_Paulo')::date else p_date end) returning * into signature;
  update public.client_contracts set signature_state='signed' where id=c.id;
  if p_action='sign' then
   perform public.decpro_notify_provider(c.provider_id,c.organization_id,'signed:'||c.id,'Contrato assinado pelo cliente','commercial','contract_signature',c.id,'/contratos/'||c.id,'/profissional/contratos/'||c.id);
  elsif c.client_id is not null and c.client_id<>auth.uid() then
   perform public.decpro_notify(c.organization_id,c.client_id,'physical:'||c.id,'Assinatura física registrada','commercial','contract_signature',c.id,'/cliente/gastos/'||c.id);
  end if;
 elsif p_action='review' then
  if not public.decpro_contract_manager(c.id) then raise exception 'Contract manager required' using errcode='42501';end if;
  if c.signature_state<>'signed' or not exists(select 1 from public.contract_signatures where contract_id=c.id and document_hash=c.document_hash and quote_version_id=c.quote_version_id) then raise exception 'Matching signature required' using errcode='23514';end if;
  update public.client_contracts set signature_state='reviewed' where id=c.id;
  perform public.decpro_contract_transition(c.id,'confirmed');
 else raise exception 'Invalid signature operation' using errcode='23514';end if;
 perform public.decpro_contract_audit(c.id,'signature_'||p_action,'Etapa de assinatura do contrato',jsonb_build_object('hash',c.document_hash,'quote_version_id',c.quote_version_id,'method',signature.method,'signer_user_id',signature.signer_user_id,'signer_name',signature.signer_name,'recorded_by',signature.recorded_by,'signed_date',signature.signed_date,'timestamp',statement_timestamp(),'consent',signature.consent,'reviewer',case when p_action='review' then auth.uid() end));
end $$;
revoke all on function decpro_private.contract_document_snapshot(public.client_contracts),public.decpro_signature_record_guard(),public.decpro_signature_installment_guard(),public.decpro_signature_installment_snapshot(),public.decpro_contract_signature_guard(),public.decpro_contract_document(uuid),public.decpro_contract_signature_action(uuid,text,text,boolean,date,text) from public,anon,authenticated,service_role;
grant execute on function public.decpro_contract_document(uuid),public.decpro_contract_signature_action(uuid,text,text,boolean,date,text) to authenticated;
-- A linked client's signature updates ONLY signature_state on the unchanged
-- proposed document. The booking guard still locks the provider and performs
-- its existing checks for every date/status/tenant-changing write.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_availability_lock()'::regprocedure;
 body=replace(original,'elsif not public.decpro_can_operate(case when tg_op=''DELETE'' then old.organization_id else new.organization_id end) then',
 'elsif not public.decpro_can_operate(case when tg_op=''DELETE'' then old.organization_id else new.organization_id end) and not (tg_op=''UPDATE'' and old.signature_state=''awaiting_signature'' and new.signature_state=''signed'' and new.status=''proposed'' and new.client_id=auth.uid() and public.decpro_is_client() and (to_jsonb(new)-''signature_state''-''updated_at'')=(to_jsonb(old)-''signature_state''-''updated_at'') and exists(select 1 from public.contract_signatures s where s.contract_id=new.id and s.signer_user_id=auth.uid() and s.document_hash=new.document_hash)) then');
 if body=original then raise exception 'Signature booking boundary extension mismatch';end if;
 execute format('create or replace function public.decpro_availability_lock() returns trigger language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
notify pgrst,'reload schema';
commit;
