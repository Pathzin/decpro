-- 7: rights-request workflow; explicit projections and owner-only maintenance.
-- No account/business records deleted, no automatic erasure or scheduler enabled.
begin;
create table public.privacy_requests (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id),
 request_type text not null check(request_type in ('access','correction','export','deletion','revocation')),
 status text not null default 'pending' check(status in ('pending','in_review','fulfilled','rejected')),
 note text check(length(note)<=500),response text check(length(response)<=1000),created_at timestamptz not null default now(),
 reviewed_at timestamptz,reviewed_by uuid references auth.users(id)
);
create index privacy_requests_owner on public.privacy_requests(user_id,created_at desc,id);
create index privacy_requests_queue on public.privacy_requests(status,created_at,id);
alter table public.privacy_requests enable row level security;
revoke all on public.privacy_requests from public,anon,authenticated;
grant select on public.privacy_requests to authenticated;
create policy privacy_request_read on public.privacy_requests for select to authenticated using(user_id=auth.uid() or public.decpro_has_admin_challenge());
create trigger privacy_request_quota before insert or update or delete on public.privacy_requests for each statement execute function public.decpro_limit_write();
create function public.decpro_request_privacy(p_type text,p_note text default null) returns uuid language plpgsql security definer set search_path='' as $$ declare result uuid;begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('privacy:'||auth.uid(),0));
 if p_type is null or p_type not in ('access','correction','export','deletion','revocation') or length(coalesce(p_note,''))>500 then raise exception 'Invalid privacy request' using errcode='23514';end if;
 if (select count(*) from public.privacy_requests where user_id=auth.uid() and created_at>now()-interval '1 day')>=5 then raise exception 'Privacy request limit reached' using errcode='23514';end if;
 insert into public.privacy_requests(user_id,request_type,note) values(auth.uid(),p_type,p_note) returning id into result;return result;
end $$;
create function public.decpro_admin_resolve_privacy_request(p_id uuid,p_status text,p_response text) returns void language plpgsql security definer set search_path='' as $$ begin
 perform public.decpro_assert_platform_admin();
 if p_status is null or p_status not in ('in_review','fulfilled','rejected') or nullif(trim(p_response),'') is null or length(p_response)>1000 then raise exception 'Invalid privacy decision' using errcode='23514';end if;
 update public.privacy_requests set status=p_status,response=p_response,reviewed_at=now(),reviewed_by=auth.uid() where id=p_id;
 if not found then raise exception 'Privacy request missing' using errcode='42501';end if;
end $$;
create function public.decpro_privacy_export(p_kind text default 'account',p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;offset_rows integer=(greatest(1,least(coalesce(p_page,1),100000))-1)*50;begin
 if auth.uid() is null then raise exception 'Identity required' using errcode='42501';end if;
 if p_kind='account' then
 select jsonb_build_object('profile',(select jsonb_build_object('full_name',full_name) from public.profiles where id=auth.uid()),'account_type',(select account_type from public.decpro_accounts where user_id=auth.uid()),'client',(select jsonb_build_object('full_name',full_name,'phone',phone,'city',city,'state',state,'budget',budget,'event_date',event_date,'event_type',event_type,'guests',guests) from public.client_profiles where user_id=auth.uid()),'notification_preferences',public.decpro_notification_preferences()) into result;
 elsif p_kind='messages' then
 with data as(select id,content,created_at from public.messages where sender_user_id=auth.uid() and public.decpro_conversation_member(conversation_id)),page as(select * from data order by created_at,id limit 50 offset offset_rows)
 select jsonb_build_object('total',(select count(*) from data),'rows',coalesce((select jsonb_agg(page order by created_at,id) from page),'[]')) into result;
 elsif p_kind='contracts' then
 with data as(select id,title,description,total,deposit_amount,contract_date,final_due_date,status from public.client_contracts where client_id=auth.uid() and public.decpro_contract_member(id)),page as(select * from data order by contract_date,id limit 50 offset offset_rows)
 select jsonb_build_object('total',(select count(*) from data),'rows',coalesce((select jsonb_agg(page order by contract_date,id) from page),'[]')) into result;
 elsif p_kind='reviews' then
 with data as(select id,rating,service,quality,punctuality,value,comment,status,created_at from public.provider_reviews where client_id=auth.uid()),page as(select * from data order by created_at,id limit 50 offset offset_rows)
 select jsonb_build_object('total',(select count(*) from data),'rows',coalesce((select jsonb_agg(page order by created_at,id) from page),'[]')) into result;
 else raise exception 'Unknown export section' using errcode='23514';end if;
 return jsonb_build_object('section',p_kind,'page',greatest(1,coalesce(p_page,1)),'data',result,'scope','own personal records; additional organization/guest/document requests require reviewed export');
end $$;
create function public.decpro_technical_retention(p_limit integer default 1000) returns jsonb language plpgsql security definer set search_path='' as $$ declare removed integer;expired integer;bounded integer=greatest(1,least(coalesce(p_limit,1000),10000));begin
 with stale as(select scope,subject_id,day from decpro_private.assist_usage where day<(now() at time zone 'America/Sao_Paulo')::date-2 order by day limit bounded)
 delete from decpro_private.assist_usage u using stale s where u.scope=s.scope and u.subject_id=s.subject_id and u.day=s.day;get diagnostics removed=row_count;
 with stale as(select id from public.event_guests where invitation_hash is not null and invitation_expires_at<now() order by invitation_expires_at,id limit bounded for update skip locked)
 update public.event_guests g set invitation_hash=null,invitation_expires_at=null from stale s where g.id=s.id;get diagnostics expired=row_count;
 return jsonb_build_object('usage_removed',removed,'expired_invites_revoked',expired);
end $$;
-- Inbox authorization uses these relations on every page; measured query paths.
create index if not exists notice_source_lookup on public.planning_reminders(recipient_user_id,source_kind,source_record_id) where recipient_user_id is not null;
create index if not exists trust_first_message_sender on public.messages(conversation_id,sender_user_id,created_at,id);
do $$ declare f record;begin
 for f in select p.oid::regprocedure signature,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('decpro_request_privacy','decpro_admin_resolve_privacy_request','decpro_privacy_export','decpro_technical_retention') loop
 execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
 if f.proname<>'decpro_technical_retention' then execute format('grant execute on function %s to authenticated',f.signature);end if;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
