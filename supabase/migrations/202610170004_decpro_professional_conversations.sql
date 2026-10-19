-- Manual application AFTER 202610170003. Reuse conversations/messages/read
-- receipts/notifications; professional pairs never become client accounts.
begin;
alter table public.conversations alter column client_id drop not null,
 add column peer_provider_id uuid references public.provider_profiles(id),
 add constraint conversation_participants check((client_id is not null and peer_provider_id is null) or (client_id is null and peer_provider_id is not null and peer_provider_id<>provider_id));
create unique index professional_conversation_pair on public.conversations(least(provider_id,peer_provider_id),greatest(provider_id,peer_provider_id)) where peer_provider_id is not null;
create or replace function public.decpro_conversation_member(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.decpro_account_access() and exists(select 1 from public.conversations c where c.id=p_id and ((c.client_id=auth.uid() and public.decpro_is_client()) or public.decpro_manage_provider(c.provider_id) or (c.peer_provider_id is not null and public.decpro_manage_provider(c.peer_provider_id))));
$$;
create function public.decpro_start_provider_conversation(p_provider uuid,p_peer uuid) returns uuid language plpgsql security definer set search_path='' as $$ declare result uuid;begin
 if not public.decpro_manage_provider(p_provider) or public.decpro_manage_provider(p_peer) or not public.decpro_visible_provider(p_provider) or not public.decpro_visible_provider(p_peer) then raise exception 'Professional conversation denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(least(p_provider,p_peer)::text||greatest(p_provider,p_peer)::text,9));
 select id into result from public.conversations where peer_provider_id is not null and least(provider_id,peer_provider_id)=least(p_provider,p_peer) and greatest(provider_id,peer_provider_id)=greatest(p_provider,p_peer);
 if result is null then insert into public.conversations(provider_id,peer_provider_id) values(p_provider,p_peer) returning id into result;end if;return result;
end $$;
create or replace function public.decpro_conversation_detail(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_conversation_member(p_id) then raise exception 'Conversation access denied' using errcode='42501';end if;
 select jsonb_build_object('id',c.id,'peer_provider_id',c.peer_provider_id,'company_name',case when c.peer_provider_id is not null and public.decpro_manage_provider(p.id) then peer.company_name else p.company_name end,'full_name',coalesce(cp.full_name,case when public.decpro_manage_provider(p.id) then peer.company_name else p.company_name end)) into result from public.conversations c join public.provider_profiles p on p.id=c.provider_id left join public.provider_profiles peer on peer.id=c.peer_provider_id left join public.client_profiles cp on cp.user_id=c.client_id where c.id=p_id;return result;
end $$;
create or replace function public.decpro_conversation_list(p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_account_access() then raise exception 'Identity required' using errcode='42501';end if;
 with filtered as materialized(select c.id,c.client_id,c.provider_id,c.peer_provider_id,c.updated_at,case when c.peer_provider_id is not null and public.decpro_manage_provider(p.id) then peer.company_name else p.company_name end as company_name,coalesce(cp.full_name,case when public.decpro_manage_provider(p.id) then peer.company_name else p.company_name end) as full_name from public.conversations c join public.provider_profiles p on p.id=c.provider_id left join public.provider_profiles peer on peer.id=c.peer_provider_id left join public.client_profiles cp on cp.user_id=c.client_id where public.decpro_conversation_member(c.id)),
 page as(select * from filtered order by updated_at desc,id limit 20 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*20),
 enriched as(select page.*,(select content from public.messages where conversation_id=page.id order by created_at desc,id desc limit 1) as last_message,(select count(*) from public.messages where conversation_id=page.id and sender_user_id<>auth.uid() and read_at is null) as unread from page)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(enriched order by updated_at desc,id) from enriched),'[]')) into result;return result;
end $$;
do $$ declare body text;begin
 select prosrc into body from pg_proc where oid='public.decpro_notification_trigger()'::regprocedure;
 if position('if new.sender_user_id<>c.client_id then' in body)=0 then raise exception 'Professional notice extension mismatch';end if;
 body=replace(body,'if new.sender_user_id<>c.client_id then',
 'if c.peer_provider_id is not null then
  if not public.decpro_manage_provider(c.provider_id) then perform public.decpro_notify_provider(c.provider_id,p.organization_id,''message:''||new.id,''Nova mensagem profissional'',''messages'',''message'',c.id,''/conversas/''||c.id,''/profissional/conversas/''||c.id);end if;
  select * into p from public.provider_profiles where id=c.peer_provider_id;
  if not public.decpro_manage_provider(c.peer_provider_id) then perform public.decpro_notify_provider(c.peer_provider_id,p.organization_id,''message:''||new.id,''Nova mensagem profissional'',''messages'',''message'',c.id,''/conversas/''||c.id,''/profissional/conversas/''||c.id);end if;
  return null;end if;
 if new.sender_user_id<>c.client_id then');
 execute format('create or replace function public.decpro_notification_trigger() returns trigger language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
revoke all on function public.decpro_start_provider_conversation(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.decpro_start_provider_conversation(uuid,uuid) to authenticated;
notify pgrst,'reload schema';commit;
