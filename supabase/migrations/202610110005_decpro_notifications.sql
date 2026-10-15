-- 5C: reuse planning_reminders as the inbox. Delivery adapters remain inactive.
begin;
-- A customer's accepted proposal changes only the mirrored commercial stage.
-- The existing booking guard still checks all capacity and foreign-tenant writes.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_availability_lock()'::regprocedure;
 body=replace(original,'   if not public.decpro_can_operate(case when tg_op=''DELETE'' then old.organization_id else new.organization_id end) then',
 '   if not public.decpro_can_operate(case when tg_op=''DELETE'' then old.organization_id else new.organization_id end) and not (tg_op=''UPDATE'' and new.organization_id=old.organization_id and new.event_date is not distinct from old.event_date and new.status=old.status and new.is_draft=old.is_draft and new.commercial_stage=''fechado'' and exists(select 1 from public.quotes q where q.event_id=new.id and q.proposal_state=''accepted'' and q.recipient_user_id=auth.uid() and public.decpro_is_client())) then');
 if body=original then raise exception 'Accepted proposal calendar guard extension failed';end if;
 execute format('create or replace function public.decpro_availability_lock() returns trigger language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
alter table public.planning_reminders alter column organization_id drop not null;
alter table public.planning_reminders add column recipient_user_id uuid references auth.users(id),
 add column category text not null default 'planning' check(category in ('messages','commercial','planning','finance','rsvp','reviews')),
 add column source_kind text,add column source_record_id uuid,add column link text,
 add constraint notice_identity check(organization_id is not null or recipient_user_id is not null);
create unique index notice_recipient_key on public.planning_reminders(recipient_user_id,identity_key) where recipient_user_id is not null;
create index notice_recipient_queue on public.planning_reminders(recipient_user_id,due_at desc,id) where resolved_at is null;
create table public.notification_preferences (
 user_id uuid primary key references auth.users(id),messages boolean not null default true,commercial boolean not null default true,planning boolean not null default true,
 finance boolean not null default true,rsvp boolean not null default true,reviews boolean not null default true,updated_at timestamptz not null default now()
); 
create table public.notification_receipts (
 user_id uuid not null references auth.users(id),reminder_id uuid not null references public.planning_reminders(id) on delete cascade,read_at timestamptz,dismissed_at timestamptz,primary key(user_id,reminder_id)
);
create function public.decpro_notice_access(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.planning_reminders r where r.id=p_id and
 case when r.recipient_user_id is null then public.decpro_can_operate(r.organization_id) or (r.visibility='client' and public.decpro_planning_client(r.event_id) and (r.task_id is null or public.decpro_planning_task_access(r.task_id)))
 else r.recipient_user_id=auth.uid() and case
 when r.source_kind='message' then public.decpro_conversation_member(r.source_record_id)
 when r.source_kind='lead' then public.decpro_can_operate(r.organization_id)
 when r.source_kind in ('proposal_received','proposal_accepted') then exists(select 1 from public.quotes where id=r.source_record_id and (public.decpro_can_operate(organization_id) or (recipient_user_id=auth.uid() and public.decpro_is_client())))
 when r.source_kind='payment' then exists(select 1 from public.contract_payments where id=r.source_record_id and public.decpro_contract_member(contract_id))
 when r.source_kind='rsvp' then public.decpro_planning_event_access(r.source_record_id,true)
 when r.source_kind='review' then exists(select 1 from public.provider_reviews where id=r.source_record_id and public.decpro_manage_provider(provider_id))
 else false end end);
$$;
create policy notice_recipient_read on public.planning_reminders for select to authenticated using(public.decpro_notice_access(id));
create policy notice_recipient_boundary on public.planning_reminders as restrictive for select to authenticated using(recipient_user_id is null or public.decpro_notice_access(id));
create function public.decpro_notify(p_org uuid,p_user uuid,p_key text,p_title text,p_category text,p_source text,p_record uuid,p_link text) returns void language sql security definer set search_path='' as $$
 insert into public.planning_reminders(organization_id,recipient_user_id,identity_key,title,due_at,category,source_kind,source_record_id,link)
 values(p_org,p_user,'notice:'||p_key||':'||p_user,p_title,now(),p_category,p_source,p_record,p_link)
 on conflict(recipient_user_id,identity_key) where recipient_user_id is not null do nothing;
$$;
create function public.decpro_notify_provider(p_provider uuid,p_org uuid,p_key text,p_title text,p_category text,p_source text,p_record uuid,p_staff_link text,p_owner_link text) returns void language plpgsql security definer set search_path='' as $$ declare u record;begin
 for u in select m.user_id,false as owner from public.organization_members m where m.organization_id=p_org
 union select owner_user_id,true from public.provider_profiles p where p.id=p_provider and p.owner_user_id is not null and not exists(select 1 from public.organization_members where organization_id=p_org and user_id=p.owner_user_id) loop
 perform public.decpro_notify(p_org,u.user_id,p_key,p_title,p_category,p_source,p_record,case when u.owner then p_owner_link else p_staff_link end);
 end loop;
end $$;
create function public.decpro_notification_trigger() returns trigger language plpgsql security definer set search_path='' as $$
declare c public.conversations;p public.provider_profiles;k public.client_contracts;org uuid;uid uuid;begin
 if tg_table_name='messages' then
 select * into c from public.conversations where id=new.conversation_id;select * into p from public.provider_profiles where id=c.provider_id;
 if new.sender_user_id<>c.client_id then perform public.decpro_notify(p.organization_id,c.client_id,'message:'||new.id,'Nova mensagem','messages','message',c.id,'/cliente/conversas/'||c.id);
 else perform public.decpro_notify_provider(p.id,p.organization_id,'message:'||new.id,'Nova mensagem','messages','message',c.id,'/conversas/'||c.id,'/profissional/conversas/'||c.id);end if;
 elsif tg_table_name='commercial_leads' then
 perform public.decpro_notify_provider(new.provider_id,new.organization_id,'lead:'||new.id,'Novo lead','commercial','lead',new.id,'/comercial/leads/'||new.id,'/comercial/leads/'||new.id);
 elsif tg_table_name='quotes' then
 if not new.is_commercial then return null;end if;
 if new.proposal_state='sent' and (tg_op='INSERT' or old.proposal_state is distinct from new.proposal_state) and new.recipient_user_id is not null then perform public.decpro_notify(new.organization_id,new.recipient_user_id,'proposal:'||new.id||':'||new.current_version,'Proposta recebida','commercial','proposal_received',new.id,'/cliente/propostas/'||new.id);
 elsif new.proposal_state='accepted' and tg_op='UPDATE' and old.proposal_state is distinct from new.proposal_state then perform public.decpro_notify_provider(new.provider_id,new.organization_id,'accepted:'||new.id||':'||new.accepted_version,'Proposta aceita','commercial','proposal_accepted',new.id,'/comercial/propostas/'||new.id,'/comercial/propostas/'||new.id);end if;
 elsif tg_table_name='contract_payments' then
 if new.status<>'reported' then return null;end if;
 select * into k from public.client_contracts where id=new.contract_id;perform public.decpro_notify_provider(k.provider_id,k.organization_id,'payment:'||new.id,'Pagamento informado para conferência','finance','payment',new.id,'/contratos/'||k.id,'/profissional/contratos/'||k.id);
 elsif tg_table_name='event_guests' then
 if new.public_responded_at is not distinct from old.public_responded_at then return null;end if;
 select e.organization_id,cl.linked_user_id into org,uid from public.events e join public.clients cl on cl.id=e.client_id where e.id=new.event_id;
 perform public.decpro_notify_provider(null,org,'rsvp:'||new.id||':'||new.public_responded_at,'Nova resposta RSVP','rsvp','rsvp',new.event_id,'/eventos/'||new.event_id||'/site?tab=convites','');
 if uid is not null then perform public.decpro_notify(org,uid,'rsvp:'||new.id||':'||new.public_responded_at,'Nova resposta RSVP','rsvp','rsvp',new.event_id,'/cliente/sites/'||new.event_id||'?tab=convites');end if;
 elsif tg_table_name='provider_reviews' then select * into p from public.provider_profiles where id=new.provider_id;perform public.decpro_notify_provider(p.id,p.organization_id,'review:'||new.id,'Avaliação recebida','reviews','review',new.id,'/perfil-publico','/profissional/perfil');
 end if;return null;
end $$;
create trigger notice_message after insert on public.messages for each row execute function public.decpro_notification_trigger();
create trigger notice_lead after insert on public.commercial_leads for each row execute function public.decpro_notification_trigger();
create trigger notice_proposal after insert or update of proposal_state on public.quotes for each row execute function public.decpro_notification_trigger();
create trigger notice_payment after insert on public.contract_payments for each row execute function public.decpro_notification_trigger();
create trigger notice_rsvp after update of public_responded_at on public.event_guests for each row execute function public.decpro_notification_trigger();
create trigger notice_review after insert on public.provider_reviews for each row execute function public.decpro_notification_trigger();
-- Legacy planning jobs maintain their derived reminders, not personal notices.
do $$ declare body text;original text;begin
 select prosrc into original from pg_proc where oid='public.decpro_run_planning_internal(uuid)'::regprocedure;
 body=replace(original,'where organization_id=p_org and resolved_at is null;','where organization_id=p_org and recipient_user_id is null and resolved_at is null;');
 if body=original then raise exception 'Planning notification boundary extension failed';end if;
 execute format('create or replace function public.decpro_run_planning_internal(p_org uuid) returns jsonb language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
 select prosrc into original from pg_proc where oid='public.decpro_planning_reminders_page(uuid,integer)'::regprocedure;
 body=replace(original,'where resolved_at is null and dismissed_at is null and due_at<=now() and','where recipient_user_id is null and resolved_at is null and dismissed_at is null and due_at<=now() and');
 if body=original then raise exception 'Planning inbox boundary extension failed';end if;
 execute format('create or replace function public.decpro_planning_reminders_page(p_org uuid default null,p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
create function public.decpro_notification_preferences() returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;
 select to_jsonb(p)-'user_id'-'updated_at' into result from public.notification_preferences p where user_id=auth.uid();return coalesce(result,'{"messages":true,"commercial":true,"planning":true,"finance":true,"rsvp":true,"reviews":true}'::jsonb);
end $$;
create function public.decpro_save_notification_preferences(p_data jsonb) returns void language plpgsql security definer set search_path='' as $$ begin
 if auth.uid() is null or p_data is null or octet_length(p_data::text)>1024 or jsonb_typeof(p_data)<>'object' then raise exception 'Invalid notification preferences' using errcode='42501';end if;
 insert into public.notification_preferences(user_id,messages,commercial,planning,finance,rsvp,reviews) values(auth.uid(),coalesce((p_data->>'messages')::boolean,true),coalesce((p_data->>'commercial')::boolean,true),coalesce((p_data->>'planning')::boolean,true),coalesce((p_data->>'finance')::boolean,true),coalesce((p_data->>'rsvp')::boolean,true),coalesce((p_data->>'reviews')::boolean,true))
 on conflict(user_id) do update set messages=excluded.messages,commercial=excluded.commercial,planning=excluded.planning,finance=excluded.finance,rsvp=excluded.rsvp,reviews=excluded.reviews,updated_at=now();
end $$;
create function public.decpro_notifications_page(p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;prefs jsonb;begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;prefs=public.decpro_notification_preferences();
 with filtered as(select r.id,r.title,r.category,r.due_at,r.event_id,r.lead_id,r.task_id,r.quote_id,r.link,c.read_at from public.planning_reminders r left join public.notification_receipts c on c.reminder_id=r.id and c.user_id=auth.uid()
 where public.decpro_notice_access(r.id) and r.resolved_at is null and r.dismissed_at is null and c.dismissed_at is null and r.due_at<=now() and coalesce((prefs->>r.category)::boolean,true)),
 page as(select * from filtered order by due_at desc,id limit 24 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*24)
 select jsonb_build_object('total',(select count(*) from filtered),'unread',(select count(*) from filtered where read_at is null),'rows',coalesce((select jsonb_agg(page order by due_at desc,id) from page),'[]'),'preferences',prefs) into result;return result;
end $$;
create function public.decpro_read_notification(p_id uuid,p_dismiss boolean default false) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_notice_access(p_id) then raise exception 'Notification access denied' using errcode='42501';end if;
 insert into public.notification_receipts(user_id,reminder_id,read_at,dismissed_at) values(auth.uid(),p_id,now(),case when p_dismiss then now() end) on conflict(user_id,reminder_id) do update set read_at=coalesce(notification_receipts.read_at,now()),dismissed_at=case when p_dismiss then coalesce(notification_receipts.dismissed_at,now()) else notification_receipts.dismissed_at end;
end $$;
-- Preserve per-person dismissal for personal notices even through the legacy API.
create or replace function public.decpro_dismiss_planning_reminder(p_id uuid) returns void language plpgsql security definer set search_path='' as $$ declare r public.planning_reminders;begin
 select * into r from public.planning_reminders where id=p_id;
 if not public.decpro_notice_access(p_id) then raise exception 'Reminder access denied' using errcode='42501';end if;
 if r.recipient_user_id is not null then perform public.decpro_read_notification(p_id,true);
 else update public.planning_reminders set dismissed_at=now(),dismissed_by=auth.uid() where id=p_id and dismissed_at is null;end if;
end $$;
do $$ declare t text;f record;begin
 foreach t in array array['notification_preferences','notification_receipts'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from public,anon,authenticated',t);execute format('grant select on public.%I to authenticated',t);execute format('create policy notice_self_read on public.%I for select to authenticated using(user_id=auth.uid())',t);execute format('create trigger notice_quota before insert or update or delete on public.%I for each statement execute function public.decpro_limit_write()',t);end loop;
 for f in select p.oid::regprocedure signature,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('decpro_notice_access','decpro_notify','decpro_notify_provider','decpro_notification_trigger','decpro_notification_preferences','decpro_save_notification_preferences','decpro_notifications_page','decpro_read_notification') loop
 execute format('revoke all on function %s from public,anon,authenticated',f.signature);if f.proname not in ('decpro_notify','decpro_notify_provider','decpro_notification_trigger') then execute format('grant execute on function %s to authenticated',f.signature);end if;end loop;
end $$;
notify pgrst,'reload schema';commit;
