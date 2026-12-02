begin;
-- Keep the sending side after staff leave or change organizations.
alter table public.messages add column sender_provider_id uuid references public.provider_profiles(id);
create function decpro_private.message_sender_provider(p_conversation uuid,p_sender uuid) returns uuid
language sql stable security definer set search_path='' as $$
 select case when count(*)=1 then min(p.id::text)::uuid end
 from public.conversations c join public.provider_profiles p on p.id in(c.provider_id,c.peer_provider_id)
 where c.id=p_conversation and p_sender is distinct from c.client_id and
 ((p.organization_id is null and p.owner_user_id=p_sender) or exists(
 select 1 from public.organization_members m where m.organization_id=p.organization_id and m.user_id=p_sender));
$$;
-- Historical professional membership cannot prove the original sending side.
update public.messages m set sender_provider_id=case
 when c.client_id is not null and m.sender_user_id<>c.client_id then c.provider_id
 else null end
from public.conversations c where c.id=m.conversation_id;
create function decpro_private.message_sender_side() returns trigger language plpgsql security definer set search_path='' as $$ begin
 new.sender_provider_id=decpro_private.message_sender_provider(new.conversation_id,new.sender_user_id);
 if new.sender_provider_id is null and exists(select 1 from public.conversations c where c.id=new.conversation_id and c.peer_provider_id is not null) then
  raise exception 'Ambiguous professional conversation side; send from an account belonging to one side only' using errcode='42501';
 end if;
 return new;
end $$;
create trigger message_sender_side before insert on public.messages for each row execute function decpro_private.message_sender_side();
create function decpro_private.message_recipient(p_conversation uuid,p_sender uuid,p_provider uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(public.decpro_conversation_member(c.id) and p_sender<>auth.uid() and case
 when c.client_id is not null then
  case when p_sender=c.client_id then public.decpro_manage_provider(c.provider_id)
  else c.client_id=auth.uid() and p_provider=c.provider_id end
 when p_provider=c.provider_id then public.decpro_manage_provider(c.peer_provider_id) and not public.decpro_manage_provider(c.provider_id)
 when p_provider=c.peer_provider_id then public.decpro_manage_provider(c.provider_id) and not public.decpro_manage_provider(c.peer_provider_id)
 else false end,false)
 from public.conversations c where c.id=p_conversation;
$$;
create or replace function public.decpro_read_messages(p_conversation uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_conversation_member(p_conversation) then raise exception 'Conversation access denied' using errcode='42501';end if;
 if exists(select 1 from public.messages m where m.conversation_id=p_conversation and m.read_at is null
 and decpro_private.message_recipient(m.conversation_id,m.sender_user_id,m.sender_provider_id)) then
  update public.messages m set read_at=now() where m.conversation_id=p_conversation and m.read_at is null
  and decpro_private.message_recipient(m.conversation_id,m.sender_user_id,m.sender_provider_id);
 end if;
 -- Another teammate may already have read the chat; personal notices remain individual.
 if exists(select 1 from public.planning_reminders r join public.messages m
 on r.identity_key='notice:message:'||m.id||':'||auth.uid()
 left join public.notification_receipts receipt on receipt.reminder_id=r.id and receipt.user_id=auth.uid()
 where r.recipient_user_id=auth.uid() and r.source_kind='message' and r.source_record_id=p_conversation
 and m.conversation_id=p_conversation and m.read_at is not null and receipt.read_at is null
 and decpro_private.message_recipient(m.conversation_id,m.sender_user_id,m.sender_provider_id)
 and public.decpro_notice_access(r.id)) then
  insert into public.notification_receipts(user_id,reminder_id,read_at)
  select auth.uid(),r.id,now() from public.planning_reminders r join public.messages m
  on r.identity_key='notice:message:'||m.id||':'||auth.uid()
  left join public.notification_receipts receipt on receipt.reminder_id=r.id and receipt.user_id=auth.uid()
  where r.recipient_user_id=auth.uid() and r.source_kind='message' and r.source_record_id=p_conversation
  and m.conversation_id=p_conversation and m.read_at is not null and receipt.read_at is null
  and decpro_private.message_recipient(m.conversation_id,m.sender_user_id,m.sender_provider_id)
  and public.decpro_notice_access(r.id)
  on conflict(user_id,reminder_id) do update set read_at=coalesce(notification_receipts.read_at,excluded.read_at)
  where notification_receipts.read_at is null;
 end if;
end $$;
-- Reuse the existing response shapes and all unrelated badge calculations.
do $$ declare name text;body text;original text;begin
 foreach name in array array['decpro_conversation_list(integer)','decpro_message_inbox_state()'] loop
  select prosrc into original from pg_proc where oid=('public.'||name)::regprocedure;
  body=replace(original,'sender_user_id<>auth.uid() and read_at is null','read_at is null and decpro_private.message_recipient(conversation_id,sender_user_id,sender_provider_id)');
  body=replace(body,'m.sender_user_id<>auth.uid() and m.read_at is null','m.read_at is null and decpro_private.message_recipient(m.conversation_id,m.sender_user_id,m.sender_provider_id)');
  if body=original then raise exception 'Message recipient extension mismatch: %',name;end if;
  if name='decpro_conversation_list(integer)' then
   execute format('create or replace function public.decpro_conversation_list(p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='''' as $fn$%s$fn$',body);
  else
   execute format('create or replace function public.decpro_message_inbox_state() returns jsonb language plpgsql stable security definer set search_path='''' as $fn$%s$fn$',body);
  end if;
 end loop;
end $$;
revoke all on function decpro_private.message_sender_provider(uuid,uuid),decpro_private.message_sender_side(),decpro_private.message_recipient(uuid,uuid,uuid) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
