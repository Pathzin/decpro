-- Phase 1 / Part 2: preserve deployed intake, quotes and operational resources.
begin;
insert into public.event_intake_options(kind,id,label,position) values('stage','novo_lead','Novo lead',0) on conflict do nothing;
create table public.commercial_leads (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id),client_id uuid,
 event_id uuid,provider_id uuid references public.provider_profiles(id),conversation_id uuid references public.conversations(id),
 client_user_id uuid references public.client_profiles(user_id),title text not null check(length(trim(title)) between 1 and 500),
 source text,stage text not null default 'novo_lead',assigned_to uuid references auth.users(id),estimated_value numeric(14,2),
 event_date date,city text,notes text,next_contact timestamptz,priority text check(priority in ('baixa','normal','alta')),
 lost_reason text,closed_at timestamptz,received_at timestamptz,read_at timestamptz,request_key uuid,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(organization_id,id),
 foreign key(organization_id,client_id) references public.clients(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id),
 check(estimated_value is null or (estimated_value between 0 and 100000000 and estimated_value::text not in ('NaN','Infinity','-Infinity')))
);
create unique index commercial_lead_event on public.commercial_leads(organization_id,event_id) where event_id is not null;
create unique index commercial_lead_request on public.commercial_leads(organization_id,request_key) where request_key is not null;
create index commercial_lead_stage on public.commercial_leads(organization_id,stage,updated_at desc,id);
create index commercial_lead_followup on public.commercial_leads(organization_id,next_contact) where next_contact is not null;
create index commercial_lead_client on public.commercial_leads(organization_id,client_id);
create table public.commercial_activities (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,lead_id uuid not null,
 kind text not null,activity_type text,description text,occurred_at timestamptz not null default now(),
 responsible_id uuid references auth.users(id),actor_id uuid references auth.users(id),details jsonb not null default '{}',operation_key uuid,
 created_at timestamptz not null default now(),foreign key(organization_id,lead_id) references public.commercial_leads(organization_id,id)
);
create index commercial_activity_lead on public.commercial_activities(organization_id,lead_id,created_at desc,id);
create unique index commercial_activity_operation on public.commercial_activities(organization_id,kind,operation_key) where operation_key is not null;
alter table public.supplier_requests alter column event_id drop not null,alter column supplier_id drop not null;
alter table public.supplier_requests add column lead_id uuid,add column provider_id uuid references public.provider_profiles(id),
 add column client_user_id uuid references public.client_profiles(user_id),add column request_key uuid,add column request_data jsonb,
 add constraint commercial_request_lead foreign key(organization_id,lead_id) references public.commercial_leads(organization_id,id),
 add constraint commercial_request_kind check((supplier_id is not null and event_id is not null) or (provider_id is not null and client_user_id is not null and lead_id is not null));
create unique index commercial_request_identity on public.supplier_requests(client_user_id,provider_id,request_key) where request_key is not null;
create index commercial_request_lead on public.supplier_requests(organization_id,lead_id,created_at desc) where lead_id is not null;
alter table public.quotes alter column event_id drop not null;
alter table public.quotes add column is_commercial boolean not null default false,add column lead_id uuid,add column client_id uuid,
 add column recipient_user_id uuid references public.client_profiles(user_id),add column provider_id uuid references public.provider_profiles(id),
 add column proposal_state text not null default 'draft' check(proposal_state in ('draft','sent','viewed','revision_requested','accepted','rejected','expired','cancelled')),
 add column current_version integer not null default 1 check(current_version>0),add column description text,add column terms text,
 add column suggested_deposit numeric(14,2) not null default 0 check(suggested_deposit>=0),add column issued_at timestamptz,
 add column accepted_at timestamptz,add column accepted_by uuid references auth.users(id),add column accepted_version integer,
 add column external_response_at timestamptz,add column response_note text,add column response_reason text,add column creation_key uuid,
 add constraint commercial_quote_lead foreign key(organization_id,lead_id) references public.commercial_leads(organization_id,id),
 add constraint commercial_quote_client foreign key(organization_id,client_id) references public.clients(organization_id,id),
 add constraint commercial_quote_required check((not is_commercial and event_id is not null) or (is_commercial and client_id is not null and lead_id is not null)),
 add constraint commercial_quote_deposit check(suggested_deposit::text not in ('NaN','Infinity','-Infinity'));
create unique index commercial_quote_creation on public.quotes(organization_id,creation_key) where creation_key is not null;
create index commercial_quote_lead_state on public.quotes(organization_id,lead_id,proposal_state,updated_at desc);
create index commercial_quote_recipient on public.quotes(recipient_user_id,issued_at desc,id) where is_commercial;
alter table public.quote_items add column discount numeric(14,2) not null default 0 check(discount>=0 and discount::text not in ('NaN','Infinity','-Infinity'));
create table public.quote_versions (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,quote_id uuid not null,version integer not null,
 snapshot jsonb not null,total numeric(14,2) not null,created_by uuid not null references auth.users(id),sent_at timestamptz not null default now(),
 unique(quote_id,version),foreign key(organization_id,quote_id) references public.quotes(organization_id,id)
);

create function public.decpro_commercial_quote_reader(p_quote uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.quotes q where q.id=p_quote and q.is_commercial and
 (public.decpro_can_operate(q.organization_id) or (public.decpro_is_client() and q.recipient_user_id=auth.uid() and exists(select 1 from public.quote_versions v where v.quote_id=q.id))));
$$;
revoke all on function public.decpro_commercial_quote_reader(uuid) from public,anon;
grant execute on function public.decpro_commercial_quote_reader(uuid) to authenticated;
do $$ declare t text;begin
 foreach t in array array['commercial_leads','commercial_activities','quote_versions'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create trigger commercial_quota before insert or update or delete on public.%I for each statement execute function public.decpro_limit_write()',t);
 end loop;
end $$;
create policy commercial_lead_read on public.commercial_leads for select to authenticated using(public.decpro_can_operate(organization_id));
create policy commercial_activity_read on public.commercial_activities for select to authenticated using(public.decpro_can_operate(organization_id));
-- Snapshots are delivered by a narrow RPC; tenant users may also read their own.
create policy commercial_version_read on public.quote_versions for select to authenticated using(public.decpro_can_operate(organization_id));
create policy commercial_request_client on public.supplier_requests for select to authenticated using(client_user_id=auth.uid() and public.decpro_is_client());

create function public.decpro_commercial_audit(p_lead uuid,p_kind text,p_description text default null,p_details jsonb default '{}',p_operation uuid default null) returns void
language sql security definer set search_path='' as $$
 insert into public.commercial_activities(organization_id,lead_id,kind,description,actor_id,details,operation_key)
 select organization_id,id,p_kind,left(p_description,4000),auth.uid(),p_details,p_operation from public.commercial_leads where id=p_lead;
$$;
revoke all on function public.decpro_commercial_audit(uuid,text,text,jsonb,uuid) from public,anon,authenticated;

create function public.decpro_commercial_lead_guard() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if not exists(select 1 from public.event_intake_options where kind='stage' and id=new.stage) then raise exception 'Invalid commercial stage' using errcode='23514';end if;
 if new.source is not null and not exists(select 1 from public.event_intake_options where kind='source' and id=new.source) then raise exception 'Invalid lead source' using errcode='23514';end if;
 if new.assigned_to is not null and not exists(select 1 from public.organization_members where organization_id=new.organization_id and user_id=new.assigned_to) then raise exception 'Invalid responsible member' using errcode='42501';end if;
 if new.provider_id is not null and not exists(select 1 from public.provider_profiles where id=new.provider_id and organization_id=new.organization_id) then raise exception 'Provider tenant mismatch' using errcode='42501';end if;
 if new.conversation_id is not null and not exists(select 1 from public.conversations c join public.provider_profiles p on p.id=c.provider_id where c.id=new.conversation_id and p.organization_id=new.organization_id and c.client_id=new.client_user_id) then raise exception 'Conversation tenant mismatch' using errcode='42501';end if;
 if tg_op='UPDATE' and new.organization_id<>old.organization_id then raise exception 'Lead identity cannot change' using errcode='23514';end if;
 if new.stage='perdido' and nullif(trim(new.lost_reason),'') is null then raise exception 'Lost reason required' using errcode='23514';end if;
 new.closed_at=case when new.stage in ('fechado','perdido') then coalesce(new.closed_at,now()) else null end;
 return new;
end $$;
create trigger commercial_lead_guard before insert or update on public.commercial_leads for each row execute function public.decpro_commercial_lead_guard();
create trigger commercial_lead_touch before update on public.commercial_leads for each row execute function public.decpro_touch_updated_at();
create function public.decpro_commercial_activity_touch() returns trigger language plpgsql security definer set search_path='' as $$ begin
 update public.commercial_leads set updated_at=now() where id=new.lead_id;return null;
end $$;
create trigger commercial_activity_touch after insert on public.commercial_activities for each row execute function public.decpro_commercial_activity_touch();
create function public.decpro_commercial_lead_history() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if tg_op='INSERT' then perform public.decpro_commercial_audit(new.id,'lead_created',case when new.received_at is not null then 'Novo lead recebido pelo DecPro' else 'Lead criado' end);
 elsif new.stage is distinct from old.stage then
  perform public.decpro_commercial_audit(new.id,case when new.stage='perdido' then 'lead_lost' when old.stage in ('perdido','fechado') and new.stage not in ('perdido','fechado') then 'lead_reopened' else 'stage_changed' end,new.lost_reason,jsonb_build_object('from',old.stage,'to',new.stage));
 end if;
 if tg_op='UPDATE' and new.event_id is not null and new.event_id is distinct from old.event_id then
  update public.quotes set event_id=new.event_id where is_commercial and lead_id=new.id and event_id is null;
  perform public.decpro_commercial_audit(new.id,'event_linked','Evento vinculado ao atendimento',jsonb_build_object('event_id',new.event_id));
 end if;
 if new.event_id is not null then update public.events set commercial_stage=new.stage where id=new.event_id and organization_id=new.organization_id and commercial_stage is distinct from new.stage;end if;
 return null;
end $$;
create trigger commercial_lead_history after insert or update on public.commercial_leads for each row execute function public.decpro_commercial_lead_history();
create function public.decpro_event_commercial_lead() returns trigger language plpgsql security definer set search_path='' as $$ declare existing_id uuid;requested uuid;begin
 if new.is_draft then return null;end if;
 select id into existing_id from public.commercial_leads where organization_id=new.organization_id and event_id=new.id;
 if existing_id is not null then
  if new.commercial_stage is distinct from (select stage from public.commercial_leads where id=existing_id) and new.commercial_stage is not null then update public.commercial_leads set stage=new.commercial_stage,lost_reason=case when new.commercial_stage='perdido' then 'Atendimento perdido no evento' else lost_reason end where id=existing_id;end if;
  return null;
 end if;
 requested=nullif(current_setting('decpro.intake_lead',true),'')::uuid;
 if requested is not null then
  perform 1 from public.commercial_leads where id=requested and organization_id=new.organization_id and (client_id is null or client_id=new.client_id) and event_id is null for update;
  if not found then raise exception 'Lead event mismatch' using errcode='42501';end if;
  update public.commercial_leads set event_id=new.id,client_id=new.client_id,stage=coalesce(new.commercial_stage,stage) where id=requested;
 else
  insert into public.commercial_leads(organization_id,client_id,event_id,title,source,stage,estimated_value,event_date,city,lost_reason)
  values(new.organization_id,new.client_id,new.id,coalesce(new.name,'Evento'),new.client_source,coalesce(new.commercial_stage,'primeiro_contato'),new.expected_budget,new.event_date,new.city,case when new.commercial_stage='perdido' then 'Atendimento perdido no evento' end)
  on conflict(organization_id,event_id) where event_id is not null do nothing;
 end if;return null;
end $$;
create trigger commercial_event_lead after insert or update of is_draft,commercial_stage on public.events for each row execute function public.decpro_event_commercial_lead();
create function public.decpro_save_commercial_event(p_organization uuid,p_event uuid,p_data jsonb,p_finalize boolean,p_lead uuid) returns uuid
language plpgsql security definer set search_path='' as $$ declare result uuid;begin
 if not public.decpro_can_operate(p_organization) or not exists(select 1 from public.commercial_leads where id=p_lead and organization_id=p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 perform set_config('decpro.intake_lead',p_lead::text,true);
 result=public.decpro_save_event_intake(p_organization,p_event,p_data,p_finalize);
 perform set_config('decpro.intake_lead','',true);return result;
end $$;

create function public.decpro_save_lead(p_organization uuid,p_data jsonb,p_lead uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$ declare cid uuid;eid uuid;lid uuid;c jsonb;key uuid;assigned uuid;begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 if p_data is null or octet_length(p_data::text)>32768 or nullif(trim(p_data->>'title'),'') is null then raise exception 'Invalid lead' using errcode='23514';end if;
 key=nullif(p_data->>'request_id','')::uuid;
 if p_lead is null and key is not null then
  perform pg_advisory_xact_lock(hashtextextended(p_organization::text||key::text,1));
  select id into lid from public.commercial_leads where organization_id=p_organization and request_key=key;if lid is not null then return lid;end if;
 end if;
 if p_lead is not null then perform 1 from public.commercial_leads where id=p_lead and organization_id=p_organization for update;if not found then raise exception 'Lead access denied' using errcode='42501';end if;end if;
 c=coalesce(p_data->'client','{}');cid=nullif(c->>'id','')::uuid;eid=nullif(p_data->>'event_id','')::uuid;
 if cid is not null and not exists(select 1 from public.clients where id=cid and organization_id=p_organization) then raise exception 'Client access denied' using errcode='42501';end if;
 if eid is not null and not exists(select 1 from public.events where id=eid and organization_id=p_organization and (cid is null or client_id=cid)) then raise exception 'Event access denied' using errcode='42501';end if;
 if cid is null and eid is not null then select client_id into cid from public.events where id=eid;end if;
 if cid is null then
  if nullif(trim(c->>'full_name'),'') is null then raise exception 'Client name required' using errcode='23514';end if;
  insert into public.clients(organization_id,full_name,phone,whatsapp,email,document_number,city,state,address,notes)
  values(p_organization,trim(c->>'full_name'),nullif(c->>'phone',''),nullif(c->>'whatsapp',''),nullif(c->>'email',''),public.decpro_normalize_cpf(c->>'document_number'),nullif(c->>'city',''),nullif(upper(c->>'state'),''),nullif(c->>'address',''),nullif(c->>'notes','')) returning id into cid;
 end if;
 if coalesce((c->>'link_account')::boolean,false) then perform public.decpro_link_external_client(p_organization,cid,c->>'email',true);end if;
 assigned=nullif(p_data->>'assigned_to','')::uuid;
 if p_lead is null then
  if eid is not null then select id into lid from public.commercial_leads where organization_id=p_organization and event_id=eid; if lid is not null then return lid;end if;end if;
  insert into public.commercial_leads(organization_id,client_id,event_id,title,source,stage,assigned_to,estimated_value,event_date,city,notes,next_contact,priority,lost_reason,request_key)
  values(p_organization,cid,eid,trim(p_data->>'title'),nullif(p_data->>'source',''),coalesce(nullif(p_data->>'stage',''),'novo_lead'),assigned,nullif(p_data->>'estimated_value','')::numeric,nullif(p_data->>'event_date','')::date,nullif(p_data->>'city',''),nullif(p_data->>'notes',''),nullif(p_data->>'next_contact','')::timestamptz,nullif(p_data->>'priority',''),nullif(p_data->>'lost_reason',''),key) returning id into lid;
 else
  update public.commercial_leads set client_id=cid,event_id=eid,title=trim(p_data->>'title'),source=nullif(p_data->>'source',''),stage=coalesce(nullif(p_data->>'stage',''),'novo_lead'),assigned_to=assigned,estimated_value=nullif(p_data->>'estimated_value','')::numeric,event_date=nullif(p_data->>'event_date','')::date,city=nullif(p_data->>'city',''),notes=nullif(p_data->>'notes',''),next_contact=nullif(p_data->>'next_contact','')::timestamptz,priority=nullif(p_data->>'priority',''),lost_reason=nullif(p_data->>'lost_reason','') where id=p_lead;lid=p_lead;
  perform public.decpro_commercial_audit(lid,'lead_updated','Atendimento atualizado');
 end if;return lid;
end $$;
create function public.decpro_move_lead(p_organization uuid,p_lead uuid,p_stage text,p_reason text default null) returns void
language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 update public.commercial_leads set stage=p_stage,lost_reason=case when p_stage='perdido' then p_reason else lost_reason end where id=p_lead and organization_id=p_organization;
 if not found then raise exception 'Lead access denied' using errcode='42501';end if;
end $$;
create function public.decpro_read_commercial_lead(p_organization uuid,p_lead uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 update public.commercial_leads set read_at=now() where organization_id=p_organization and id=p_lead and read_at is null;
end $$;
create function public.decpro_add_commercial_activity(p_organization uuid,p_lead uuid,p_type text,p_description text,p_when timestamptz,p_responsible uuid default null,p_next timestamptz default null,p_key uuid default null) returns void
language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_can_operate(p_organization) or not exists(select 1 from public.commercial_leads where id=p_lead and organization_id=p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 if p_type not in ('ligacao','whatsapp','reuniao','visita','observacao','follow_up','outro') or nullif(trim(p_description),'') is null or length(p_description)>4000 or p_when is null then raise exception 'Invalid activity' using errcode='23514';end if;
 if p_responsible is not null and not exists(select 1 from public.organization_members where user_id=p_responsible and organization_id=p_organization) then raise exception 'Invalid responsible member' using errcode='42501';end if;
 insert into public.commercial_activities(organization_id,lead_id,kind,activity_type,description,occurred_at,responsible_id,actor_id,operation_key)
 values(p_organization,p_lead,case when p_type='reuniao' then 'meeting_scheduled' when p_type='observacao' then 'note_added' else 'activity' end,p_type,trim(p_description),p_when,p_responsible,auth.uid(),p_key) on conflict(organization_id,kind,operation_key) where operation_key is not null do nothing;
 update public.commercial_leads set next_contact=coalesce(p_next,next_contact),read_at=coalesce(read_at,now()) where id=p_lead;
end $$;

create function public.decpro_request_commercial_quote(p_provider uuid,p_data jsonb,p_key uuid) returns uuid
language plpgsql security definer set search_path='' as $$ declare p public.provider_profiles;cp public.client_profiles;rid uuid;lid uuid;cid uuid;conv uuid;budget numeric;begin
 if not public.decpro_is_client() or p_key is null then raise exception 'Client access denied' using errcode='42501';end if;
 select * into p from public.provider_profiles where id=p_provider and organization_id is not null and public.decpro_visible_provider(id);
 if p.id is null then raise exception 'Provider unavailable' using errcode='42501';end if;
 select * into cp from public.client_profiles where user_id=auth.uid();
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_provider::text||p_key::text,2));
 select id into rid from public.supplier_requests where provider_id=p.id and client_user_id=auth.uid() and request_key=p_key;if rid is not null then return rid;end if;
 if p_data is null or octet_length(p_data::text)>16384 or nullif(trim(p_data->>'service'),'') is null or nullif(trim(p_data->>'event_type'),'') is null or nullif(trim(p_data->>'city'),'') is null or coalesce(p_data->>'state','') !~ '^[A-Z]{2}$' then raise exception 'Invalid quote request' using errcode='23514';end if;
 if nullif(p_data->>'guests','') is not null and ((p_data->>'guests') !~ '^\d{1,7}$' or (p_data->>'guests')::integer>1000000) then raise exception 'Invalid request guest count' using errcode='23514';end if;
 p_data=jsonb_build_object('service',left(p_data->>'service',500),'event_type',left(p_data->>'event_type',100),'event_date',nullif(p_data->>'event_date','')::date,'city',left(p_data->>'city',100),'state',p_data->>'state','guests',nullif(p_data->>'guests','')::integer,'budget',p_data->>'budget','notes',left(p_data->>'notes',4000));
 budget=nullif(p_data->>'budget','')::numeric;if budget is not null and (budget<0 or budget>100000000 or budget::text in ('NaN','Infinity','-Infinity')) then raise exception 'Invalid request budget' using errcode='23514';end if;
 select id into cid from public.clients where organization_id=p.organization_id and linked_user_id=auth.uid() order by created_at,id limit 1;
 if cid is null then
  select c.id into cid from public.clients c join auth.users u on lower(trim(u.email))=lower(trim(c.email)) where c.organization_id=p.organization_id and c.linked_user_id is null and u.id=auth.uid() order by c.created_at,c.id limit 1;
 end if;
 if cid is null then insert into public.clients(organization_id,full_name,phone,email,city,state,linked_user_id) select p.organization_id,cp.full_name,cp.phone,u.email,cp.city,cp.state,auth.uid() from auth.users u where u.id=auth.uid() returning id into cid;end if;
 conv=public.decpro_start_conversation(p.id);
 insert into public.commercial_leads(organization_id,client_id,provider_id,conversation_id,client_user_id,title,source,estimated_value,event_date,city,notes,received_at)
 values(p.organization_id,cid,p.id,conv,auth.uid(),left(p_data->>'service',500),'DecPro',budget,nullif(p_data->>'event_date','')::date,p_data->>'city',left(p_data->>'notes',4000),now()) returning id into lid;
 insert into public.supplier_requests(organization_id,provider_id,client_user_id,lead_id,request_key,request_data,message)
 values(p.organization_id,p.id,auth.uid(),lid,p_key,p_data,left(p_data->>'service',500)) returning id into rid;
 perform public.decpro_commercial_audit(lid,'quote_requested','Solicitação de orçamento recebida');return rid;
end $$;

-- Common tenant/recipient boundaries. Legacy budgets remain unchanged.
create function public.decpro_commercial_quote_guard() returns trigger language plpgsql set search_path='' as $$ declare q public.quotes;begin
 if tg_table_name='quote_items' then
  select * into q from public.quotes where id=case when tg_op='DELETE' then old.quote_id else new.quote_id end;
  if q.is_commercial and (q.proposal_state<>'draft' or current_user<>pg_get_userbyid((select relowner from pg_class where oid='public.quotes'::regclass))) then raise exception 'Sent proposal is immutable' using errcode='42501';end if;
  if tg_op<>'DELETE' and new.discount>round(new.quantity*new.unit_price,2) then raise exception 'Item discount exceeds subtotal' using errcode='23514';end if;
 else
  if (tg_op<>'DELETE' and new.is_commercial) or (tg_op<>'INSERT' and old.is_commercial) then
   if current_user<>pg_get_userbyid((select relowner from pg_class where oid='public.quotes'::regclass)) then raise exception 'Use commercial proposal actions' using errcode='42501';end if;
   if tg_op='DELETE' then raise exception 'Proposal history cannot be deleted' using errcode='42501';end if;
   if tg_op='UPDATE' and (new.organization_id<>old.organization_id or new.client_id<>old.client_id or new.lead_id<>old.lead_id or new.recipient_user_id is distinct from old.recipient_user_id or not new.is_commercial) then raise exception 'Proposal identity cannot change' using errcode='23514';end if;
   if new.recipient_user_id is not null and not exists(select 1 from public.clients c where c.id=new.client_id and c.organization_id=new.organization_id and c.linked_user_id=new.recipient_user_id union all select 1 from public.commercial_leads l where l.id=new.lead_id and l.organization_id=new.organization_id and l.client_user_id=new.recipient_user_id) then raise exception 'Invalid proposal recipient' using errcode='42501';end if;
   new.status=case new.proposal_state when 'accepted' then 'aprovado' when 'rejected' then 'recusado' when 'expired' then 'expirado' when 'draft' then 'rascunho' else 'enviado' end;
  end if;
 end if;if tg_op='DELETE' then return old;end if;return new;
end $$;
create trigger commercial_quote_guard before insert or update or delete on public.quotes for each row execute function public.decpro_commercial_quote_guard();
create trigger commercial_quote_item_guard before insert or update or delete on public.quote_items for each row execute function public.decpro_commercial_quote_guard();
create function public.decpro_commercial_request_guard() returns trigger language plpgsql set search_path='' as $$ begin
 if ((tg_op<>'DELETE' and new.lead_id is not null) or (tg_op<>'INSERT' and old.lead_id is not null)) and current_user<>pg_get_userbyid((select relowner from pg_class where oid='public.supplier_requests'::regclass)) then raise exception 'Use commercial request actions' using errcode='42501';end if;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
create trigger commercial_request_guard before insert or update or delete on public.supplier_requests for each row execute function public.decpro_commercial_request_guard();
create or replace function public.decpro_quote_totals() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if auth.uid() is not null and not public.decpro_can_operate(new.organization_id) and not (new.is_commercial and new.recipient_user_id=auth.uid() and public.decpro_is_client()) then raise exception 'Tenant access denied' using errcode='42501';end if;
 select coalesce(sum(i.total-case when new.is_commercial then i.discount else 0 end),0) into new.subtotal from public.quote_items i where i.quote_id=new.id;
 if new.is_commercial and (new.discount>new.subtotal or new.suggested_deposit>new.subtotal-new.discount) then raise exception 'Discount or deposit exceeds proposal total' using errcode='23514';end if;
 new.total=greatest(0,new.subtotal-new.discount);return new;
end $$;

create function public.decpro_proposal_status(p_state text,p_expiry date) returns text language sql stable set search_path='' as $$
 select case when p_state in ('sent','viewed','revision_requested') and p_expiry<(now() at time zone 'America/Sao_Paulo')::date then 'expired' else p_state end;
$$;
create function public.decpro_create_proposal(p_organization uuid,p_lead uuid,p_key uuid) returns uuid language plpgsql security definer set search_path='' as $$ declare l public.commercial_leads;qid uuid;begin
 if not public.decpro_can_operate(p_organization) or p_key is null then raise exception 'Tenant access denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_organization::text||p_key::text,3));
 select id into qid from public.quotes where organization_id=p_organization and creation_key=p_key;if qid is not null then return qid;end if;
 select * into l from public.commercial_leads where id=p_lead and organization_id=p_organization for update;
 if l.id is null or l.client_id is null then raise exception 'Lead client required' using errcode='23514';end if;
 insert into public.quotes(organization_id,event_id,title,is_commercial,lead_id,client_id,recipient_user_id,provider_id,creation_key)
 values(p_organization,l.event_id,l.title,true,l.id,l.client_id,coalesce(l.client_user_id,(select linked_user_id from public.clients where id=l.client_id)),l.provider_id,p_key) returning id into qid;
 perform public.decpro_commercial_audit(l.id,'proposal_created','Proposta criada',jsonb_build_object('quote_id',qid,'version',1));return qid;
end $$;
create function public.decpro_save_proposal(p_organization uuid,p_quote uuid,p_version integer,p_data jsonb) returns void language plpgsql security definer set search_path='' as $$ declare q public.quotes;i jsonb;qty numeric;price numeric;disc numeric;begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 select * into q from public.quotes where id=p_quote and organization_id=p_organization and is_commercial for update;
 if q.id is null or q.proposal_state<>'draft' or q.current_version<>p_version then raise exception 'Draft version required' using errcode='42501';end if;
 if p_data is null or octet_length(p_data::text)>65536 or jsonb_typeof(p_data->'items')<>'array' or jsonb_array_length(p_data->'items')>100 or nullif(trim(p_data->>'title'),'') is null then raise exception 'Invalid proposal data' using errcode='23514';end if;
 -- Zero draft-wide amounts before replacing items so temporary totals stay valid.
 update public.quotes set discount=0,suggested_deposit=0 where id=q.id;
 delete from public.quote_items where quote_id=q.id;
 for i in select value from jsonb_array_elements(p_data->'items') loop
  qty=(i->>'quantity')::numeric;price=(i->>'unit_price')::numeric;disc=coalesce(nullif(i->>'discount','')::numeric,0);
  if qty is null or price is null or qty<=0 or qty>1000000 or price<0 or price>100000000 or qty::text in ('NaN','Infinity','-Infinity') or price::text in ('NaN','Infinity','-Infinity') or disc::text in ('NaN','Infinity','-Infinity') or disc<0 or disc>round(qty*price,2) or nullif(trim(i->>'description'),'') is null or length(i->>'description')>500 then raise exception 'Invalid proposal item' using errcode='23514';end if;
  insert into public.quote_items(organization_id,quote_id,description,item_type,quantity,unit_price,discount) values(p_organization,q.id,trim(i->>'description'),'manual',qty,price,disc);
 end loop;
 update public.quotes set title=left(trim(p_data->>'title'),500),description=left(p_data->>'description',4000),terms=left(p_data->>'terms',4000),notes=left(p_data->>'notes',4000),expires_on=nullif(p_data->>'expires_on','')::date,discount=coalesce(nullif(p_data->>'discount','')::numeric,0),suggested_deposit=coalesce(nullif(p_data->>'suggested_deposit','')::numeric,0) where id=q.id;
 perform public.decpro_commercial_audit(q.lead_id,'proposal_updated','Rascunho atualizado',jsonb_build_object('quote_id',q.id,'version',q.current_version));
end $$;
create function public.decpro_proposal_snapshot(p_quote uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('quote_id',q.id,'version',q.current_version,'title',q.title,'description',q.description,'terms',q.terms,'notes',q.notes,'expires_on',q.expires_on,'subtotal',q.subtotal,'discount',q.discount,'total',q.total,'suggested_deposit',q.suggested_deposit,
 'company',o.name,'professional',coalesce(p.professional_name,(select full_name from public.profiles where id=auth.uid())),'client',c.full_name,'event',e.name,
 'items',coalesce((select jsonb_agg(jsonb_build_object('description',i.description,'quantity',i.quantity,'unit_price',i.unit_price,'discount',i.discount,'subtotal',i.total-i.discount) order by i.created_at,i.id) from public.quote_items i where i.quote_id=q.id),'[]'::jsonb))
 from public.quotes q join public.organizations o on o.id=q.organization_id join public.clients c on c.id=q.client_id left join public.events e on e.id=q.event_id left join public.provider_profiles p on p.id=q.provider_id where q.id=p_quote;
$$;
revoke all on function public.decpro_proposal_snapshot(uuid) from public,anon,authenticated;
create function public.decpro_send_proposal(p_organization uuid,p_quote uuid,p_version integer) returns void language plpgsql security definer set search_path='' as $$ declare q public.quotes;begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 select * into q from public.quotes where id=p_quote and organization_id=p_organization and is_commercial for update;
 if q.id is null or q.current_version<>p_version then raise exception 'Proposal version mismatch' using errcode='42501';end if;
 if exists(select 1 from public.quote_versions where quote_id=q.id and version=p_version) then return;end if;
 if q.proposal_state<>'draft' or q.total<0 or q.expires_on is null or q.expires_on<(now() at time zone 'America/Sao_Paulo')::date or not exists(select 1 from public.quote_items where quote_id=q.id) then raise exception 'Complete a valid proposal first' using errcode='23514';end if;
 insert into public.quote_versions(organization_id,quote_id,version,snapshot,total,created_by) values(p_organization,q.id,p_version,public.decpro_proposal_snapshot(q.id),q.total,auth.uid());
 update public.quotes set proposal_state='sent',issued_at=now() where id=q.id;
 update public.commercial_leads set stage='proposta' where id=q.lead_id;
 perform public.decpro_commercial_audit(q.lead_id,'proposal_sent',case when q.recipient_user_id is null then 'Enviada externamente' else 'Disponibilizada no portal da cliente' end,jsonb_build_object('quote_id',q.id,'version',p_version));
end $$;
create function public.decpro_revise_proposal(p_organization uuid,p_quote uuid,p_key uuid) returns integer language plpgsql security definer set search_path='' as $$ declare q public.quotes;seen integer;begin
 if not public.decpro_can_operate(p_organization) or p_key is null then raise exception 'Tenant access denied' using errcode='42501';end if;
 select * into q from public.quotes where id=p_quote and organization_id=p_organization and is_commercial for update;if q.id is null then raise exception 'Proposal denied' using errcode='42501';end if;
 select (details->>'version')::integer into seen from public.commercial_activities where organization_id=p_organization and kind='proposal_revision' and operation_key=p_key and details->>'quote_id'=q.id::text;if seen is not null then return seen;end if;
 if q.proposal_state in ('accepted','cancelled','draft') or not exists(select 1 from public.quote_versions where quote_id=q.id and version=q.current_version) then raise exception 'Published proposal required' using errcode='23514';end if;
 update public.quotes set current_version=current_version+1,proposal_state='draft',response_note=null,response_reason=null where id=q.id returning * into q;
 perform public.decpro_commercial_audit(q.lead_id,'proposal_revision','Nova revisão iniciada',jsonb_build_object('quote_id',q.id,'version',q.current_version),p_key);return q.current_version;
end $$;
create function public.decpro_respond_proposal(p_quote uuid,p_version integer,p_response text,p_note text default null,p_reason text default null,p_external boolean default false,p_when timestamptz default null) returns void language plpgsql security definer set search_path='' as $$ declare q public.quotes;state text;begin
 select * into q from public.quotes where id=p_quote and is_commercial for update;
 if q.id is null or (p_external and (not public.decpro_can_operate(q.organization_id) or q.recipient_user_id is not null)) or (not p_external and (not public.decpro_is_client() or q.recipient_user_id is distinct from auth.uid())) then raise exception 'Proposal access denied' using errcode='42501';end if;
 if p_response not in ('viewed','revision_requested','accepted','rejected') or (p_external and p_response='viewed') then raise exception 'Invalid proposal response' using errcode='23514';end if;
 if q.current_version<>p_version or not exists(select 1 from public.quote_versions where quote_id=q.id and version=p_version) then raise exception 'Proposal version mismatch' using errcode='42501';end if;
 if q.proposal_state=p_response then return;end if;
 state=public.decpro_proposal_status(q.proposal_state,q.expires_on);
 if state not in ('sent','viewed') then raise exception 'Proposal cannot receive this response' using errcode='23514';end if;
 if p_response='revision_requested' and nullif(trim(p_note),'') is null then raise exception 'Revision description required' using errcode='23514';end if;
 if p_external and (p_when is null or nullif(trim(p_note),'') is null) then raise exception 'External response date and note required' using errcode='23514';end if;
 if p_reason is not null and p_reason not in ('preco','prazo','outro_fornecedor','evento_cancelado','sem_retorno','outro') then raise exception 'Invalid refusal reason' using errcode='23514';end if;
 update public.quotes set proposal_state=p_response,response_note=left(p_note,4000),response_reason=p_reason,accepted_at=case when p_response='accepted' then coalesce(p_when,now()) else accepted_at end,accepted_by=case when p_response='accepted' then auth.uid() else accepted_by end,accepted_version=case when p_response='accepted' then p_version else accepted_version end,external_response_at=case when p_external then p_when else external_response_at end where id=q.id;
 if p_response='accepted' then update public.commercial_leads set stage='fechado' where id=q.lead_id;end if;
 perform public.decpro_commercial_audit(q.lead_id,'proposal_'||p_response,p_note,jsonb_build_object('quote_id',q.id,'version',p_version,'external',p_external,'reason',p_reason));
end $$;
create function public.decpro_cancel_proposal(p_organization uuid,p_quote uuid) returns void language plpgsql security definer set search_path='' as $$ declare q public.quotes;begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 select * into q from public.quotes where organization_id=p_organization and id=p_quote and is_commercial for update;
 if q.id is null or q.proposal_state='accepted' then raise exception 'Proposal cannot be cancelled' using errcode='23514';end if;
 if q.proposal_state='cancelled' then return;end if;
 update public.quotes set proposal_state='cancelled' where id=q.id;perform public.decpro_commercial_audit(q.lead_id,'proposal_cancelled','Proposta cancelada',jsonb_build_object('quote_id',q.id));
end $$;

create function public.decpro_commercial_members(p_organization uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',m.user_id,'name',coalesce(p.full_name,'Membro da equipe')) order by m.user_id),'[]') into result from public.organization_members m left join public.profiles p on p.id=m.user_id where m.organization_id=p_organization;return result;
end $$;
create function public.decpro_commercial_leads_page(p_organization uuid,p_filters jsonb default '{}',p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 with filtered as(
 select l.id,l.organization_id,l.client_id,l.event_id,l.title,l.source,l.stage,l.assigned_to,l.estimated_value,l.event_date,l.city,l.next_contact,l.priority,l.updated_at,l.received_at,l.read_at,c.full_name as client_name,e.name as event_name,pr.full_name as assigned_name,
 (select max(created_at) from public.commercial_activities where lead_id=l.id) as last_activity_at,
 coalesce(e.event_type,(select request_data->>'event_type' from public.supplier_requests where lead_id=l.id order by created_at desc limit 1)) as event_type,
 coalesce(e.state,c.state,(select request_data->>'state' from public.supplier_requests where lead_id=l.id order by created_at desc limit 1)) as state
 from public.commercial_leads l left join public.clients c on c.id=l.client_id left join public.events e on e.id=l.event_id left join public.profiles pr on pr.id=l.assigned_to
 where l.organization_id=p_organization
 and (coalesce(p_filters->>'q','')='' or concat_ws(' ',l.title,c.full_name,c.phone,c.email,e.name) ilike '%'||left(p_filters->>'q',100)||'%')
 and (coalesce(p_filters->>'stage','')='' or l.stage=p_filters->>'stage') and (coalesce(p_filters->>'source','')='' or l.source=p_filters->>'source')
 and (coalesce(p_filters->>'assigned_to','')='' or l.assigned_to=nullif(p_filters->>'assigned_to','')::uuid)
 and (coalesce(p_filters->>'event_id','')='' or l.event_id=nullif(p_filters->>'event_id','')::uuid)
 and (coalesce(p_filters->>'from','')='' or l.created_at::date>=nullif(p_filters->>'from','')::date) and (coalesce(p_filters->>'until','')='' or l.created_at::date<=nullif(p_filters->>'until','')::date)
 and (coalesce(p_filters->>'status','')='' or (p_filters->>'status'='active' and l.stage not in ('fechado','perdido')) or (p_filters->>'status'='won' and l.stage='fechado') or (p_filters->>'status'='lost' and l.stage='perdido'))
 ),page as(select * from filtered order by updated_at desc,id limit 24 offset (greatest(1,least(coalesce(p_page,1),100000))-1)*24)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page order by updated_at desc,id) from page),'[]')) into result;return result;
end $$;
create function public.decpro_commercial_metrics(p_organization uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 with l as(select * from public.commercial_leads where organization_id=p_organization),q as(select *,public.decpro_proposal_status(proposal_state,expires_on) as effective from public.quotes where organization_id=p_organization and is_commercial)
 select jsonb_build_object('total',(select count(*) from l),'new',(select count(*) from l where stage='novo_lead'),'active',(select count(*) from l where stage not in ('fechado','perdido')),'meetings',(select count(*) from public.commercial_activities a where a.organization_id=p_organization and a.activity_type='reuniao' and a.occurred_at>now()),'open_proposals',(select count(*) from q where effective in ('sent','viewed','revision_requested')),'negotiating',(select coalesce(sum(estimated_value),0) from l where stage='negociacao'),'won',(select count(*) from l where stage='fechado'),'lost',(select count(*) from l where stage='perdido'),
 'won_value',(select coalesce(sum(total),0) from q where effective='accepted'),'sent',(select count(*) from q where issued_at is not null),'accepted',(select count(*) from q where effective='accepted'),'rejected',(select count(*) from q where effective='rejected'),'conversion',(select case when count(*)=0 then 0 else round(100.0*count(*) filter(where stage='fechado')/count(*),1) end from l),'average_ticket',(select coalesce(avg(total),0) from q where effective='accepted'),
 'unread',(select count(*) from l where received_at is not null and read_at is null),'followups',(select count(*) from l where (next_contact at time zone 'America/Sao_Paulo')::date=(now() at time zone 'America/Sao_Paulo')::date and stage not in ('fechado','perdido')),
 'by_source',(select coalesce(jsonb_agg(x),'[]') from (select coalesce(source,'Não informada') as label,count(*) as count from l group by source) x),'by_stage',(select coalesce(jsonb_agg(x),'[]') from (select stage as label,count(*) as count from l group by stage) x)) into result;return result;
end $$;
create function public.decpro_commercial_lead_detail(p_organization uuid,p_lead uuid,p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_can_operate(p_organization) or not exists(select 1 from public.commercial_leads where id=p_lead and organization_id=p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 select jsonb_build_object('lead',to_jsonb(l),'client',jsonb_build_object('id',c.id,'full_name',c.full_name,'phone',c.phone,'whatsapp',c.whatsapp,'email',c.email,'linked_user_id',c.linked_user_id),'history_total',(select count(*) from public.commercial_activities where lead_id=l.id),'history',coalesce((select jsonb_agg(h order by created_at desc,id) from(select * from public.commercial_activities where lead_id=l.id order by created_at desc,id limit 24 offset (greatest(1,least(coalesce(p_page,1),100000))-1)*24) h),'[]'),
 'proposals',coalesce((select jsonb_agg(p) from(select id,title,total,current_version,public.decpro_proposal_status(proposal_state,expires_on) as proposal_state from public.quotes where lead_id=l.id and is_commercial order by created_at desc limit 24) p),'[]'),
 'requests',coalesce((select jsonb_agg(r) from(select id,request_data,created_at from public.supplier_requests where lead_id=l.id order by created_at desc limit 24) r),'[]')) into result from public.commercial_leads l left join public.clients c on c.id=l.client_id where l.id=p_lead;return result;
end $$;
create function public.decpro_proposals_page(p_organization uuid default null,p_state text default '',p_page integer default 1,p_search text default '') returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if (p_organization is not null and not public.decpro_can_operate(p_organization)) or (p_organization is null and not public.decpro_is_client()) then raise exception 'Proposal access denied' using errcode='42501';end if;
 with filtered as(select q.id,case when p_organization is null then (select snapshot->>'title' from public.quote_versions where quote_id=q.id order by version desc limit 1) else q.title end as title,case when p_organization is null then (select total from public.quote_versions where quote_id=q.id order by version desc limit 1) else q.total end as total,q.current_version,q.client_id,c.full_name as client_name,q.lead_id,q.organization_id,o.name as company,public.decpro_proposal_status(q.proposal_state,q.expires_on) as proposal_state,q.updated_at,case when p_organization is null then (select (snapshot->>'expires_on')::date from public.quote_versions where quote_id=q.id order by version desc limit 1) else q.expires_on end as expires_on
 from public.quotes q join public.organizations o on o.id=q.organization_id join public.clients c on c.id=q.client_id where q.is_commercial
 and ((p_organization is not null and q.organization_id=p_organization) or (p_organization is null and q.recipient_user_id=auth.uid() and exists(select 1 from public.quote_versions where quote_id=q.id)))
 and (p_search='' or concat_ws(' ',case when p_organization is null then (select snapshot->>'title' from public.quote_versions where quote_id=q.id order by version desc limit 1) else q.title end,c.full_name) ilike '%'||left(p_search,100)||'%')
 and (p_state='' or public.decpro_proposal_status(q.proposal_state,q.expires_on)=p_state)),page as(select * from filtered order by updated_at desc,id limit 24 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*24)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page order by updated_at desc,id) from page),'[]')) into result;return result;
end $$;
create function public.decpro_proposal_detail(p_quote uuid,p_version integer default null) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare q public.quotes;v public.quote_versions;result jsonb;tenant boolean;begin
 select * into q from public.quotes where id=p_quote and is_commercial;
 if q.id is null then raise exception 'Proposal access denied' using errcode='42501';end if;
 tenant=public.decpro_can_operate(q.organization_id);
 if not tenant and (not public.decpro_is_client() or q.recipient_user_id is distinct from auth.uid()) then raise exception 'Proposal access denied' using errcode='42501';end if;
 if tenant and p_version is null and q.proposal_state='draft' then result=public.decpro_proposal_snapshot(q.id);
 else
  select * into v from public.quote_versions where quote_id=q.id and (p_version is null or version=p_version) order by version desc limit 1;
  if v.id is null then raise exception 'Published proposal unavailable' using errcode='42501';end if;result=v.snapshot;
 end if;
 return jsonb_build_object('proposal',result,'state',public.decpro_proposal_status(q.proposal_state,q.expires_on),'current_version',q.current_version,'lead_id',case when tenant then q.lead_id end,'recipient',case when tenant then q.recipient_user_id end,'tenant',tenant,'accepted_at',q.accepted_at,'accepted_by',case when tenant then q.accepted_by end,'accepted_version',q.accepted_version,'response_note',q.response_note,'response_reason',q.response_reason,'versions',coalesce((select jsonb_agg(jsonb_build_object('version',version,'total',total,'sent_at',sent_at) order by version desc) from public.quote_versions where quote_id=q.id),'[]'));
end $$;

-- Public callable RPCs always assert tenant or explicit recipient authorization.
do $$ declare f record;begin
 for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('decpro_save_commercial_event','decpro_save_lead','decpro_move_lead','decpro_read_commercial_lead','decpro_add_commercial_activity','decpro_request_commercial_quote','decpro_create_proposal','decpro_save_proposal','decpro_send_proposal','decpro_revise_proposal','decpro_respond_proposal','decpro_cancel_proposal','decpro_commercial_members','decpro_commercial_leads_page','decpro_commercial_metrics','decpro_commercial_lead_detail','decpro_proposals_page','decpro_proposal_detail','decpro_proposal_status') loop
  execute format('revoke all on function %s from public,anon',f.signature);execute format('grant execute on function %s to authenticated',f.signature);
 end loop;
 for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('decpro_commercial_lead_guard','decpro_commercial_lead_history','decpro_commercial_activity_touch','decpro_event_commercial_lead','decpro_commercial_quote_guard','decpro_commercial_request_guard','decpro_quote_totals') loop execute format('revoke all on function %s from public,anon,authenticated',f.signature);end loop;
end $$;
-- Backfill finalized events without recreating intake or clients.
insert into public.commercial_leads(organization_id,client_id,event_id,title,source,stage,estimated_value,event_date,city,lost_reason)
select e.organization_id,e.client_id,e.id,e.name,
 case when exists(select 1 from public.event_intake_options where kind='source' and id=e.client_source) then e.client_source end,
 case when exists(select 1 from public.event_intake_options where kind='stage' and id=e.commercial_stage) then e.commercial_stage else 'primeiro_contato' end,
 e.expected_budget,e.event_date,e.city,case when e.commercial_stage='perdido' then 'Atendimento perdido no evento' end
from public.events e where not e.is_draft on conflict(organization_id,event_id) where event_id is not null do nothing;
commit;
