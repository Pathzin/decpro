-- Manual application AFTER 202610170002. Reuse the existing lightweight inbox
-- transport; no new browser polling loop and no external delivery service.
begin;
create or replace function public.decpro_message_inbox_state() returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;prefs jsonb;begin
 if not public.decpro_account_access() then raise exception 'Identity required' using errcode='42501';end if;
 prefs=public.decpro_notification_preferences();
 with mine as materialized(select id,updated_at from public.conversations where public.decpro_conversation_member(id)),
 support as materialized(select t.* from public.event_site_support t where public.decpro_site_support_member(t.id)),
 support_unread as(select count(*) as n from support t join public.event_site_support_messages m on m.thread_id=t.id where m.sender_user_id<>auth.uid() and m.created_at>coalesce(case when t.client_id=auth.uid() then t.client_read_at else t.admin_read_at end,'-infinity'))
 select jsonb_build_object('unread',(select count(*) from mine c join public.messages m on m.conversation_id=c.id where m.sender_user_id<>auth.uid() and m.read_at is null)+(select n from support_unread),
 'support',(select n from support_unread),
 'sound',coalesce((select message_sound from public.notification_preferences where user_id=auth.uid()),false),
 'revision',(select max(updated_at) from(select updated_at from mine union all select updated_at from support) revisions),
 'notifications',(select count(*) from public.planning_reminders r left join public.notification_receipts c on c.reminder_id=r.id and c.user_id=auth.uid()
 where r.resolved_at is null and r.dismissed_at is null and c.read_at is null and c.dismissed_at is null and r.due_at<=now() and coalesce((prefs->>r.category)::boolean,true) and public.decpro_notice_access(r.id)),
 'proposals',(select count(*) from public.commercial_leads where organization_id in (select public.decpro_active_organizations()) and received_at is not null and read_at is null),
 'contracts',(select count(*) from public.client_contracts where (client_id=auth.uid() and public.decpro_is_client() and signature_state='awaiting_signature') or (organization_id in (select public.decpro_active_organizations()) and signature_state='signed')),
 'latest',coalesce((select jsonb_agg(x order by created_at,id) from(select r.id,r.created_at from public.planning_reminders r where r.recipient_user_id=auth.uid() and r.source_kind in ('message','proposal_received','proposal_accepted','event_site_support','contract_signature') and coalesce((prefs->>r.category)::boolean,true) and public.decpro_notice_access(r.id) order by r.created_at desc,r.id desc limit 50) x),'[]')) into result;return result;
end $$;
revoke all on function public.decpro_message_inbox_state() from public,anon,authenticated,service_role;
grant execute on function public.decpro_message_inbox_state() to authenticated;
notify pgrst,'reload schema';
commit;
