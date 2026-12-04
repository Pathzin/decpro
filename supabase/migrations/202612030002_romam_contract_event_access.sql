-- A contracted provider reaches only the client's event named on the contract,
-- and only while the contract is in force (status 'confirmed'). Before, any
-- confirmed, completed or breached contract opened every personal event of the
-- client. Portal contracts never carried the client's event: event_id points to
-- the provider's own organization event, so a separate column is added.
begin;

alter table public.client_contracts add column if not exists client_event_id uuid references public.events(id) on delete set null;
comment on column public.client_contracts.client_event_id is 'The client''s own (personal) event this contract serves; the only event the contracted provider can organize.';
create index if not exists client_contracts_client_event on public.client_contracts (client_event_id) where client_event_id is not null;

-- Which event the provider may organize and whether guests are shared are
-- operational choices of the client, not contract terms: let them change on signed
-- contracts too. Without this the guard rejected share_planning (202612010001) and
-- the confirmation trigger below on every signed contract.
do $$ declare original text;body text;begin
 select pg_get_functiondef('public.decpro_contract_signature_guard()'::regprocedure) into original;
 if position('''client_event_id''' in original)>0 then return;end if;
 body=replace(original,'''service_completed_at''];','''service_completed_at'',''share_planning'',''client_event_id''];');
 if body=original then raise exception 'Signature guard patch failed';end if;
 execute body;
end $$;

-- The caller's single active personal event, or null when there are none or several.
create or replace function decpro_private.client_single_event(p_client uuid) returns uuid
language sql stable security definer set search_path='' as $$
 select case when count(*)=1 then min(e.id::text)::uuid end
 from public.events e join public.clients c on c.id=e.client_id and c.organization_id=e.organization_id
 where e.organization_id=public.decpro_personal_organization() and c.linked_user_id=p_client
  and not e.is_draft and e.status not in ('cancelado','concluido');
$$;

-- Existing contracts in force: link the event only when the client has exactly one.
update public.client_contracts k set client_event_id=decpro_private.client_single_event(k.client_id)
where k.client_event_id is null and k.status='confirmed' and k.client_id is not null;

-- New confirmations get the same automatic link; with several events the client chooses.
create or replace function decpro_private.contract_client_event() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if new.status='confirmed' and new.client_event_id is null and new.client_id is not null then
  new.client_event_id=decpro_private.client_single_event(new.client_id);
 end if;
 return new;
end $$;
drop trigger if exists contract_client_event on public.client_contracts;
create trigger contract_client_event before insert or update of status on public.client_contracts for each row execute function decpro_private.contract_client_event();

-- Same rule as 202612010001, scoped to the contract's event and to contracts in force.
create or replace function public.decpro_planning_contracted(p_event uuid,p_private boolean default false) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(
  select 1 from public.events e
  join public.clients c on c.id=e.client_id and c.organization_id=e.organization_id
  join public.client_contracts k on k.client_event_id=e.id and k.client_id=c.linked_user_id
  where e.id=p_event and e.organization_id=public.decpro_personal_organization() and not e.is_draft and e.status<>'cancelado'
   and k.status='confirmed' and (not p_private or k.share_planning)
   and public.decpro_manage_provider(k.provider_id));
$$;

-- The client names which of their events a contract serves (null unlinks it).
create or replace function public.decpro_client_contract_event(p_contract uuid,p_event uuid) returns void
language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_is_client() then raise exception 'Client required' using errcode='42501';end if;
 if p_event is not null and not exists(select 1 from public.events e join public.clients c on c.id=e.client_id and c.organization_id=e.organization_id
  where e.id=p_event and e.organization_id=public.decpro_personal_organization() and c.linked_user_id=auth.uid() and not e.is_draft and e.status<>'cancelado') then
  raise exception 'Foreign event' using errcode='42501';
 end if;
 update public.client_contracts set client_event_id=p_event where id=p_contract and client_id=auth.uid() and status='confirmed';
 if not found then raise exception 'Contract required' using errcode='42501';end if;
end $$;

-- The caller's active personal events, to choose the one a contract serves.
-- Same events the access rule accepts (a concluded event keeps the contract's access).
create or replace function public.decpro_client_personal_events() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'event_date',e.event_date) order by e.event_date,e.id),'[]'::jsonb)
 from public.events e join public.clients c on c.id=e.client_id and c.organization_id=e.organization_id
 where public.decpro_is_client() and e.organization_id=public.decpro_personal_organization() and c.linked_user_id=auth.uid()
  and not e.is_draft and e.status<>'cancelado';
$$;

revoke all on function decpro_private.client_single_event(uuid),decpro_private.contract_client_event() from public,anon,authenticated,service_role;
revoke all on function public.decpro_client_contract_event(uuid,uuid),public.decpro_client_personal_events() from public,anon;
grant execute on function public.decpro_client_contract_event(uuid,uuid),public.decpro_client_personal_events() to authenticated;
notify pgrst,'reload schema';
commit;
