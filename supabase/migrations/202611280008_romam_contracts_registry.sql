-- Romam does not draft, send or sign contracts. Professionals close contracts
-- with their clients outside the platform and only register them here (value,
-- dates, payment plan, optional photo of the signed document) so both sides
-- follow amounts and payments.
-- 1. Contracts created from an accepted proposal no longer enter the document
--    and signature flow: they start as a plain record ('legacy'), keeping the
--    accepted amount and terms copied from the accepted version.
-- 2. Contracts still in that flow (draft, awaiting signature or signed but not
--    reviewed) become plain records. Reviewed contracts and every signature
--    row stay untouched as history.
-- 3. Online signature actions are no longer callable.
begin;

do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_contract_signature_guard()'::regprocedure;
 -- Whitespace-tolerant: deployed bodies may be formatted differently from the file.
 body=regexp_replace(original,'new\.signature_state\s*=\s*''draft''\s*;','new.signature_state=''legacy'';');
 if body=original then
  -- Already applied: contracts from proposals start as plain records.
  if original ~ 'new\.signature_state\s*=\s*''legacy''' then return;end if;
  raise exception 'Contract registry patch failed';
 end if;
 execute format('create or replace function public.decpro_contract_signature_guard() returns trigger language plpgsql set search_path='''' as $fn$%s$fn$',body);
end $$;

-- The guard only allows forward signature transitions, so it is paused for this
-- one-time conversion inside the transaction. No other column changes.
alter table public.client_contracts disable trigger signature_contract_guard;
update public.client_contracts set signature_state='legacy' where signature_state in ('draft','awaiting_signature','signed');
alter table public.client_contracts enable trigger signature_contract_guard;

revoke execute on function public.decpro_contract_signature_action(uuid,text,text,boolean,date,text) from public,anon,authenticated;

-- Automatic follow-up tasks now ask to register the contract, not to generate it.
do $$ declare r record;def text;begin
 for r in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f' and p.prosrc like '%Gerar contrato da proposta aceita%' loop
  def=pg_get_functiondef(r.oid);execute replace(def,'Gerar contrato da proposta aceita','Registrar o contrato fechado da proposta aceita');
 end loop;
end $$;

notify pgrst,'reload schema';
commit;
