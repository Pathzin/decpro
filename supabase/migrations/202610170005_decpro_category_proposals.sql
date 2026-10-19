-- Manual application AFTER 202610170004. Same requests, quotes and immutable
-- snapshots; category-specific service details travel with the accepted version.
begin;
-- Retain the existing expected-version guard even for legacy callers that send
-- SQL NULL; SQL's three-valued comparison must not bypass optimistic locking.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_save_proposal(uuid,uuid,integer,jsonb)'::regprocedure;
 body=replace(original,'if not public.decpro_can_operate(p_organization) then','if p_version is null or p_version<1 then raise exception ''Draft version required'' using errcode=''42501'';end if; if not public.decpro_can_operate(p_organization) then');
 if body=original then raise exception 'Proposal version guard extension mismatch';end if;
 execute format('create or replace function public.decpro_save_proposal(p_organization uuid,p_quote uuid,p_version integer,p_data jsonb) returns void language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
alter table public.quotes add column service_details jsonb not null default '{}'
 check(jsonb_typeof(service_details)='object' and octet_length(service_details::text)<=16384),
 add column service_fields jsonb not null default '[]' check(jsonb_typeof(service_fields)='array' and octet_length(service_fields::text)<=16384);
-- Browser ACLs already deny raw writes. These guards also enforce history for
-- writes originating in privileged RPCs: an accepted version is never retargeted.
create function public.decpro_proposal_history_guard() returns trigger language plpgsql set search_path='' as $$ begin
 if tg_table_name='quote_versions' then raise exception 'Published snapshot is immutable' using errcode='23514';end if;
 if old.is_commercial then
  if old.accepted_version is not null and (new.accepted_version is distinct from old.accepted_version or new.accepted_at is distinct from old.accepted_at or new.accepted_by is distinct from old.accepted_by) then raise exception 'Accepted version is immutable' using errcode='23514';end if;
  if old.proposal_state<>'draft' and (new.service_details is distinct from old.service_details or new.service_fields is distinct from old.service_fields) then raise exception 'Published service schema is immutable' using errcode='23514';end if;
 end if;return new;
end $$;
create trigger category_proposal_history before update on public.quotes for each row execute function public.decpro_proposal_history_guard();
create trigger category_version_history before update or delete on public.quote_versions for each row execute function public.decpro_proposal_history_guard();
revoke all on function public.decpro_proposal_history_guard() from public,anon,authenticated,service_role;
create function public.decpro_validate_category_details(p_category text,p_details jsonb) returns void language plpgsql stable security definer set search_path='' as $$ declare f jsonb;k text;v text;fields jsonb;begin
 if p_details is null or jsonb_typeof(p_details)<>'object' or octet_length(p_details::text)>16384 then raise exception 'Invalid service details' using errcode='23514';end if;
 if exists(select 1 from jsonb_each(p_details) where jsonb_typeof(value)<>'string') then raise exception 'Invalid service detail value' using errcode='23514';end if;
 select c.fields into fields from public.provider_category_capabilities c where c.category_id=p_category;
 fields=coalesce(fields,'[{"key":"detail_1","type":"text"},{"key":"detail_2","type":"textarea"},{"key":"detail_3","type":"date"}]');
 for k,v in select key,value from jsonb_each_text(p_details) loop
  select value into f from jsonb_array_elements(fields) where value->>'key'=k;
  if f is null or length(v)>4000 or (f->>'type'='number' and v<>'' and (v!~'^\d+(\.\d{1,2})?$' or v::numeric>100000000)) or (f->>'type'='time' and v<>'' and v!~'^([01]\d|2[0-3]):[0-5]\d$') then raise exception 'Invalid category detail' using errcode='23514';end if;
  if f->>'type'='date' and v<>'' then perform v::date;end if;
 end loop;
end $$;
create function public.decpro_save_category_proposal(p_organization uuid,p_quote uuid,p_version integer,p_data jsonb) returns void language plpgsql security definer set search_path='' as $$ declare category text;begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 select category_id into category from public.provider_profiles where organization_id=p_organization;
 perform public.decpro_validate_category_details(category,coalesce(p_data->'service_details','{}'));
 perform public.decpro_save_proposal(p_organization,p_quote,p_version,p_data);
 update public.quotes set service_details=coalesce(p_data->'service_details','{}'),service_fields=(public.decpro_category_context(p_organization)->'fields') where id=p_quote and organization_id=p_organization;
end $$;
create or replace function public.decpro_save_and_send_proposal(p_organization uuid,p_quote uuid,p_version integer,p_data jsonb) returns void language plpgsql security definer set search_path='' as $$ begin
 if nullif(p_data->>'expires_on','') is null then p_data=jsonb_set(p_data,'{expires_on}',to_jsonb(((now() at time zone 'America/Sao_Paulo')::date+15)::text));end if;
 perform public.decpro_save_category_proposal(p_organization,p_quote,p_version,p_data);
 perform public.decpro_send_proposal(p_organization,p_quote,p_version);
end $$;
-- Preserve the exact established snapshot, add structured service fields only.
do $$ declare definition text;begin
 definition=pg_get_functiondef('public.decpro_proposal_snapshot(uuid)'::regprocedure);
 execute replace(definition,'FUNCTION public.decpro_proposal_snapshot(', 'FUNCTION decpro_private.category_original_snapshot(');
end $$;
create or replace function public.decpro_proposal_snapshot(p_quote uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select decpro_private.category_original_snapshot(p_quote)||jsonb_build_object('service_details',q.service_details,'service_fields',q.service_fields,
 'event_details',coalesce((select jsonb_build_object('name',e.name,'date',e.event_date,'time',e.event_time,'city',e.city,'state',e.state,'venue',e.venue) from public.events e where e.id=q.event_id and e.organization_id=q.organization_id),
 (select jsonb_build_object('name',l.title,'date',l.event_date,'city',l.city,'state',(select r.request_data->>'state' from public.supplier_requests r where r.lead_id=l.id order by created_at desc,id desc limit 1)) from public.commercial_leads l where l.id=q.lead_id and l.organization_id=q.organization_id))) from public.quotes q where q.id=p_quote;
$$;
create function public.decpro_category_request_guard() returns trigger language plpgsql security definer set search_path='' as $$ declare category text;fields jsonb;begin
 if new.provider_id is not null then
  if tg_op='UPDATE' then
   if new.provider_id=old.provider_id and new.request_data->'service_details' is not distinct from old.request_data->'service_details' then new.request_data=new.request_data||jsonb_build_object('service_category_id',old.request_data->'service_category_id','service_fields',old.request_data->'service_fields');return new;end if;
  end if;
  select category_id into category from public.provider_profiles where id=new.provider_id;
  perform public.decpro_validate_category_details(category,coalesce(new.request_data->'service_details','{}'));
  select c.fields into fields from public.provider_category_capabilities c where category_id=category;
  fields=coalesce(fields,'[{"key":"detail_1","label":"Serviço","type":"text"},{"key":"detail_2","label":"Escopo","type":"textarea"},{"key":"detail_3","label":"Entrega","type":"date"}]');
  new.request_data=new.request_data||jsonb_build_object('service_category_id',category,'service_fields',fields);
 end if;return new;
end $$;
create trigger category_request_details before insert or update of request_data on public.supplier_requests for each row execute function public.decpro_category_request_guard();
-- The original request RPC deliberately whitelists public fields. Extend that
-- whitelist rather than bypassing it or writing requests through another path.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_request_commercial_quote(uuid,jsonb,uuid)'::regprocedure;
 body=replace(original,'p_data=jsonb_build_object(''service'',','p_data=jsonb_build_object(''service_details'',coalesce(p_data->''service_details'',''{}''),''service'',');
 if body=original then raise exception 'Category request payload extension mismatch';end if;
 execute format('create or replace function public.decpro_request_commercial_quote(p_provider uuid,p_data jsonb,p_key uuid) returns uuid language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
create function public.decpro_seed_proposal_service() returns trigger language plpgsql security definer set search_path='' as $$ declare category text;begin
 if not new.is_commercial then return new;end if;
 select category_id into category from public.provider_profiles where organization_id=new.organization_id;
 select coalesce(r.request_data->'service_details','{}'),coalesce(r.request_data->'service_fields','[]') into new.service_details,new.service_fields from public.supplier_requests r where r.lead_id=new.lead_id and r.organization_id=new.organization_id and r.request_data->>'service_category_id'=category order by r.created_at desc,r.id desc limit 1;
 new.service_details=coalesce(new.service_details,'{}');new.service_fields=coalesce(new.service_fields,'[]');return new;
end $$;
create trigger category_seed_proposal before insert on public.quotes for each row execute function public.decpro_seed_proposal_service();
revoke all on function decpro_private.category_original_snapshot(uuid),public.decpro_validate_category_details(text,jsonb),public.decpro_category_request_guard(),public.decpro_save_category_proposal(uuid,uuid,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.decpro_save_category_proposal(uuid,uuid,integer,jsonb) to authenticated;
-- Reuse the same notification inbox and its existing conversation/quote guards.
create function public.decpro_workflow_notice() returns trigger language plpgsql security definer set search_path='' as $$ declare conversation uuid;uid uuid;begin
 if tg_table_name='supplier_requests' then
  if new.client_user_id is null then return null;end if;
  select conversation_id into conversation from public.commercial_leads where id=new.lead_id and organization_id=new.organization_id;
  if conversation is not null then perform public.decpro_notify(new.organization_id,new.client_user_id,'request-sent:'||new.id,'Solicitação de orçamento enviada','commercial','message',conversation,'/cliente/conversas/'||conversation);end if;
 elsif tg_table_name='quotes' then
  if new.proposal_state in ('revision_requested','rejected') and new.proposal_state is distinct from old.proposal_state then perform public.decpro_notify_provider(new.provider_id,new.organization_id,'response:'||new.id||':'||new.current_version||':'||new.proposal_state,case when new.proposal_state='revision_requested' then 'Cliente solicitou revisão' else 'Cliente respondeu à proposta' end,'commercial','proposal_received',new.id,'/comercial/propostas/'||new.id,'/comercial/propostas/'||new.id);end if;
 elsif tg_table_name='event_site_support' then
  for uid in select user_id from public.platform_admins where is_admin loop perform public.decpro_notify(null,uid,'site-opened:'||new.id,'Novo atendimento de site do evento','messages','event_site_support',new.id,'/sitedoamor/sites/'||new.id);end loop;
 end if;return null;
end $$;
create trigger workflow_request_notice after insert on public.supplier_requests for each row execute function public.decpro_workflow_notice();
create trigger workflow_response_notice after update of proposal_state on public.quotes for each row execute function public.decpro_workflow_notice();
create trigger workflow_support_notice after insert on public.event_site_support for each row execute function public.decpro_workflow_notice();
revoke all on function public.decpro_workflow_notice(),public.decpro_seed_proposal_service() from public,anon,authenticated,service_role;
notify pgrst,'reload schema';commit;
