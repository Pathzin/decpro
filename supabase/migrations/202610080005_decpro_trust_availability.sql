-- Phase 2: trust and date availability. Apply manually after Phase 1 / Part 3.
-- Existing events/contracts remain the calendar; no parallel booking ledger.
begin;
alter table public.provider_profiles add column schedule_enabled boolean not null default false,
 add column daily_capacity integer not null default 1 check(daily_capacity between 1 and 100),
 add column minimum_notice_days integer not null default 0 check(minimum_notice_days between 0 and 365),
 add column off_weekdays integer[] not null default '{}' check(off_weekdays <@ array[0,1,2,3,4,5,6]);
-- Contracts without an event need an explicit service date, not a due date.
alter table public.client_contracts add column service_date date,add column service_completed_at timestamptz;
update public.client_contracts c set service_date=cp.event_date from public.client_profiles cp
 where c.source_kind='portal' and c.event_id is null and c.client_id=cp.user_id;
-- Extend the existing creation RPC in place; preserve its accepted snapshot,
-- finance and identity guards and its signature. Event dates stay authoritative.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_create_managed_contract(uuid,jsonb,uuid,uuid)'::regprocedure;
 body=replace(original,'creation_key,source_kind,title,description','creation_key,source_kind,service_date,title,description');
 if body=original then raise exception 'Managed contract date extension failed';end if;
 original=body;
 body=replace(body,'p_key,''commercial'',left','p_key,''commercial'',case when eid is null then nullif(p_data->>''service_date'','''')::date end,left');
 if body=original then raise exception 'Managed contract date values extension failed';end if;
 execute format('create or replace function public.decpro_create_managed_contract(p_organization uuid,p_data jsonb,p_key uuid,p_quote uuid default null) returns uuid language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
create table public.provider_day_blocks (
 id uuid primary key default gen_random_uuid(),provider_id uuid not null references public.provider_profiles(id),
 block_date date not null,reason text not null check(reason in ('external_event','personal','vacation','maintenance','other')),
 note text check(length(note)<=1000),created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 unique(provider_id,block_date)
);
create table public.provider_reviews (
 id uuid primary key default gen_random_uuid(),contract_id uuid not null unique references public.client_contracts(id),
 provider_id uuid not null references public.provider_profiles(id),client_id uuid not null references public.client_profiles(user_id),
 rating integer not null check(rating between 1 and 5),service integer check(service between 1 and 5),
 quality integer check(quality between 1 and 5),punctuality integer check(punctuality between 1 and 5),value integer check(value between 1 and 5),
 comment text not null default '' check(length(comment)<=2000),status text not null default 'active' check(status in ('active','reported','hidden','removed')),
 reply text check(length(reply)<=2000),reply_hidden boolean not null default false,reply_at timestamptz,
 created_at timestamptz not null default now(),edited_at timestamptz
);
create table public.provider_review_reports (
 id uuid primary key default gen_random_uuid(),review_id uuid not null references public.provider_reviews(id),
 reporter_id uuid not null references auth.users(id),target text not null check(target in ('review','reply')),
 reason text not null check(reason in ('offensive','false_information','personal_data','spam','other')),
 note text check(length(note)<=1000),created_at timestamptz not null default now(),resolved_at timestamptz,
 unique(review_id,reporter_id,target)
);
create table public.provider_verification_requests (
 id uuid primary key default gen_random_uuid(),provider_id uuid not null references public.provider_profiles(id),
 submitted_by uuid not null references auth.users(id),document_path text,private_note text check(length(private_note)<=1000),
 identity_snapshot jsonb not null,status text not null default 'pending' check(status in ('pending','verified','rejected','unverified')),
 profile_checked boolean not null default false,document_checked boolean not null default false,
 created_at timestamptz not null default now(),reviewed_at timestamptz,reviewed_by uuid references auth.users(id),review_note text
);
create unique index trust_verification_pending on public.provider_verification_requests(provider_id) where status='pending';
create index trust_verification_queue on public.provider_verification_requests(status,created_at,id);
create index trust_verification_provider on public.provider_verification_requests(provider_id,created_at desc,id);
create table public.provider_trust_audit (
 id uuid primary key default gen_random_uuid(),provider_id uuid references public.provider_profiles(id),
 review_id uuid references public.provider_reviews(id),verification_id uuid references public.provider_verification_requests(id),
 actor_id uuid not null references auth.users(id),action text not null,details jsonb not null default '{}',created_at timestamptz not null default now()
);
create index trust_audit_provider on public.provider_trust_audit(provider_id,created_at desc,id);
create index trust_review_page on public.provider_reviews(provider_id,status,created_at desc,id);
create index trust_report_queue on public.provider_review_reports(resolved_at,created_at,id);
create index trust_contract_date on public.client_contracts(provider_id,service_date,status) where service_date is not null;
create index trust_contract_event on public.client_contracts(provider_id,event_id,status);
create index trust_event_date on public.events(organization_id,event_date,status) where not is_draft;
create index trust_provider_region on public.provider_profiles(category_id,lower(city),state,id) where active;

-- Internal helpers are not callable by REST. Public RPCs perform authorization.
create function public.decpro_provider_identity_snapshot(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',professional_name,'company',company_name,'owner',owner_user_id,'organization',organization_id,'phone',phone) from public.provider_profiles where id=p_id;
$$;
create function public.decpro_review_relation(p_contract uuid,p_client uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.client_contracts c left join public.events e on e.id=c.event_id
 join public.provider_profiles p on p.id=c.provider_id
 where c.id=p_contract and c.client_id=p_client and c.status in ('confirmed','completed','breached')
 and ((e.status='concluido' and not e.is_draft and e.event_date<=(now() at time zone 'America/Sao_Paulo')::date)
 or (c.event_id is null and c.service_completed_at is not null and c.service_date<=(now() at time zone 'America/Sao_Paulo')::date))
 and (c.source_kind<>'existing' or exists(select 1 from public.contract_payments pay where pay.contract_id=c.id and pay.status='confirmed'))
 and p.owner_user_id is distinct from p_client
 and not exists(select 1 from public.organization_members m where m.organization_id=p.organization_id and m.user_id=p_client));
$$;
create function public.decpro_review_valid(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.provider_reviews r join public.client_contracts c on c.id=r.contract_id
 where r.id=p_id and c.provider_id=r.provider_id and public.decpro_review_relation(c.id,r.client_id));
$$;
-- VOLATILE is intentional: guards need a fresh READ COMMITTED snapshot AFTER
-- obtaining the provider row lock, including a competing transaction's commit.
create function public.decpro_provider_occupied(p_provider uuid,p_date date) returns integer language sql volatile security definer set search_path='' as $$
 select count(*)::integer from (
 select 'event:'||e.id as key from public.events e join public.provider_profiles p on p.organization_id=e.organization_id
 where p.id=p_provider and e.event_date=p_date and not e.is_draft and e.status in ('confirmado','em_producao','concluido')
 union
 select case when c.event_id is not null then 'event:'||c.event_id else 'contract:'||c.id end
 from public.client_contracts c left join public.events e on e.id=c.event_id join public.provider_profiles p on p.id=p_provider
 where (c.provider_id=p.id or (c.provider_id is null and c.organization_id=p.organization_id)) and c.source_kind in ('portal','commercial') and c.status in ('confirmed','completed','breached')
 and coalesce(e.event_date,c.service_date)=p_date and (e.id is null or (not e.is_draft and e.status<>'cancelado'))
 ) booked;
$$;
create function public.decpro_provider_availability_internal(p_provider uuid,p_date date) returns text language plpgsql volatile security definer set search_path='' as $$
declare p public.provider_profiles;begin
 select * into p from public.provider_profiles where id=p_provider;
 if p.id is null or p_date is null then return 'unknown';end if;
 if p_date<(now() at time zone 'America/Sao_Paulo')::date+p.minimum_notice_days
 or extract(dow from p_date)::integer=any(p.off_weekdays)
 or exists(select 1 from public.provider_day_blocks where provider_id=p.id and block_date=p_date)
 or public.decpro_provider_occupied(p.id,p_date)>=p.daily_capacity then return 'unavailable';end if;
 if exists(select 1 from public.client_contracts c where (c.provider_id=p.id or (c.provider_id is null and c.organization_id=p.organization_id)) and c.event_id is null and c.service_date is null and c.source_kind in ('portal','commercial') and c.status in ('confirmed','completed','breached')) then return 'unknown';end if;
 return case when p.schedule_enabled then 'available' else 'unknown' end;
end $$;
create function public.decpro_assert_provider_capacity(p_provider uuid,p_date date) returns void language plpgsql volatile security definer set search_path='' as $$
declare p public.provider_profiles;begin
 if p_provider is null or p_date is null then return;end if;
 select * into p from public.provider_profiles where id=p_provider for update;
 if p.id is null then raise exception 'Provider unavailable' using errcode='42501';end if;
 if public.decpro_provider_occupied(p.id,p_date)>p.daily_capacity
 or exists(select 1 from public.provider_day_blocks where provider_id=p.id and block_date=p_date)
 or (p_date>=(now() at time zone 'America/Sao_Paulo')::date and
 (extract(dow from p_date)::integer=any(p.off_weekdays) or p_date<(now() at time zone 'America/Sao_Paulo')::date+p.minimum_notice_days)) then
 raise exception 'Provider date capacity exceeded' using errcode='23514';end if;
end $$;
-- BEFORE serializes even deactivation/release. AFTER sees the candidate row and
-- checks the UNION of sources, counting an event only once across its contracts.
create function public.decpro_availability_lock() returns trigger language plpgsql security definer set search_path='' as $$
declare pid uuid;begin
 -- BEFORE triggers run before RLS WITH CHECK. Reject foreign tenant identities
 -- before any privileged calendar lookup or provider row lock.
 if auth.uid() is not null then
  if tg_table_name='events' then
   if not public.decpro_can_operate(case when tg_op='DELETE' then old.organization_id else new.organization_id end) then raise exception 'Tenant access denied' using errcode='42501';end if;
  elsif (case when tg_op='DELETE' then old.source_kind else new.source_kind end)='portal' then
   if not public.decpro_manage_provider(case when tg_op='DELETE' then old.provider_id else new.provider_id end)
    and not (public.decpro_is_client() and (case when tg_op='DELETE' then old.client_id else new.client_id end)=auth.uid()) then raise exception 'Contract access denied' using errcode='42501';end if;
  elsif not public.decpro_can_operate(case when tg_op='DELETE' then old.organization_id else new.organization_id end) then raise exception 'Tenant access denied' using errcode='42501';end if;
 end if;
 if tg_table_name='events' then select id into pid from public.provider_profiles where organization_id=case when tg_op='DELETE' then old.organization_id else new.organization_id end;
 else pid=case when tg_op='DELETE' then old.provider_id else new.provider_id end;
  if pid is null then select id into pid from public.provider_profiles where organization_id=case when tg_op='DELETE' then old.organization_id else new.organization_id end;end if;
  if tg_op='INSERT' and new.source_kind='portal' and new.event_id is null then select event_date into new.service_date from public.client_profiles where user_id=new.client_id;end if;
 end if;
 perform 1 from public.provider_profiles where id=pid for update;
 if tg_op='DELETE' then return old;end if;return new;
end $$;
create function public.decpro_availability_check() returns trigger language plpgsql security definer set search_path='' as $$
declare pid uuid;d date;begin
 if tg_table_name='events' then
  if new.is_draft or new.status='cancelado' or (tg_op='UPDATE' and new.event_date is not distinct from old.event_date and new.status is not distinct from old.status and new.is_draft is not distinct from old.is_draft) then return null;end if;
  for pid in select p.id from public.provider_profiles p where p.organization_id=new.organization_id
   union select c.provider_id from public.client_contracts c where c.event_id=new.id and c.provider_id is not null and c.source_kind in ('portal','commercial') and c.status in ('confirmed','completed','breached') order by id loop
   if new.status in ('confirmado','em_producao','concluido') or exists(select 1 from public.client_contracts c where c.event_id=new.id and c.provider_id=pid and c.status in ('confirmed','completed','breached') and c.source_kind in ('portal','commercial')) then perform public.decpro_assert_provider_capacity(pid,new.event_date);end if;
  end loop;
 else
  if new.source_kind not in ('portal','commercial') or new.status not in ('confirmed','completed','breached') then return null;end if;
  if tg_op='UPDATE' and old.status in ('confirmed','completed','breached') and new.provider_id is not distinct from old.provider_id and new.event_id is not distinct from old.event_id and new.service_date is not distinct from old.service_date then return null;end if;
  select event_date into d from public.events where id=new.event_id and status<>'cancelado';
  if new.event_id is null then d=new.service_date;end if;
  pid=new.provider_id;if pid is null then select id into pid from public.provider_profiles where organization_id=new.organization_id;end if;
  perform public.decpro_assert_provider_capacity(pid,d);
 end if;return null;
end $$;
create trigger trust_event_lock before insert or update or delete on public.events for each row execute function public.decpro_availability_lock();
create trigger trust_contract_lock before insert or update or delete on public.client_contracts for each row execute function public.decpro_availability_lock();
create trigger trust_event_capacity after insert or update of event_date,status,is_draft on public.events for each row execute function public.decpro_availability_check();
create trigger trust_contract_capacity after insert or update of status,provider_id,event_id,service_date on public.client_contracts for each row execute function public.decpro_availability_check();

create function public.decpro_save_provider_schedule(p_provider uuid,p_enabled boolean,p_capacity integer,p_notice integer,p_off integer[]) returns void language plpgsql security definer set search_path='' as $$
declare d date;begin
 if not public.decpro_manage_provider(p_provider) then raise exception 'Provider access denied' using errcode='42501';end if;
 perform 1 from public.provider_profiles where id=p_provider for update;
 update public.provider_profiles set schedule_enabled=p_enabled,daily_capacity=p_capacity,minimum_notice_days=p_notice,off_weekdays=p_off where id=p_provider;
 for d in select event_date from public.events where organization_id=(select organization_id from public.provider_profiles where id=p_provider) and not is_draft and status<>'cancelado' and event_date>=(now() at time zone 'America/Sao_Paulo')::date
 union select coalesce(e.event_date,c.service_date) from public.client_contracts c left join public.events e on e.id=c.event_id where (c.provider_id=p_provider or (c.provider_id is null and c.organization_id=(select organization_id from public.provider_profiles where id=p_provider))) and c.source_kind in ('portal','commercial') and c.status in ('confirmed','completed','breached') and coalesce(e.event_date,c.service_date)>=(now() at time zone 'America/Sao_Paulo')::date loop
  if public.decpro_provider_occupied(p_provider,d)>p_capacity or (public.decpro_provider_occupied(p_provider,d)>0 and extract(dow from d)::integer=any(p_off)) then raise exception 'Schedule conflicts with existing bookings' using errcode='23514';end if;
 end loop;
end $$;
create function public.decpro_set_provider_block(p_provider uuid,p_date date,p_reason text default 'other',p_note text default null,p_remove boolean default false) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_manage_provider(p_provider) then raise exception 'Provider access denied' using errcode='42501';end if;
 perform 1 from public.provider_profiles where id=p_provider for update;
 if p_remove then delete from public.provider_day_blocks where provider_id=p_provider and block_date=p_date;return;end if;
 if public.decpro_provider_occupied(p_provider,p_date)>0 then raise exception 'Provider date capacity exceeded' using errcode='23514';end if;
 insert into public.provider_day_blocks(provider_id,block_date,reason,note,created_by) values(p_provider,p_date,p_reason,left(p_note,1000),auth.uid())
 on conflict(provider_id,block_date) do update set reason=excluded.reason,note=excluded.note;
end $$;
create function public.decpro_provider_schedule_page(p_provider uuid,p_from date,p_until date,p_page integer default 1) returns jsonb language plpgsql security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_manage_provider(p_provider) or p_from is null or p_until is null or p_until<p_from or p_until-p_from>366 then raise exception 'Provider calendar access denied' using errcode='42501';end if;
 with dates as(select d::date as date from generate_series(p_from::timestamp,p_until::timestamp,interval '1 day') d),page as(select date,public.decpro_provider_occupied(p_provider,date) as occupied,public.decpro_provider_availability_internal(p_provider,date) as availability,(select reason from public.provider_day_blocks where provider_id=p_provider and block_date=date) as reason,(select note from public.provider_day_blocks where provider_id=p_provider and block_date=date) as note from dates order by date limit 31 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*31)
 select jsonb_build_object('total',(select count(*) from dates),'rows',coalesce((select jsonb_agg(page order by date) from page),'[]')) into result;return result;
end $$;
create function public.decpro_set_contract_service_date(p_contract uuid,p_date date) returns void language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;begin
 select * into c from public.client_contracts where id=p_contract for update;
 if not public.decpro_contract_manager(c.id) or c.event_id is not null or c.source_kind not in ('portal','commercial') or c.status='cancelled' or c.service_completed_at is not null or p_date is null then raise exception 'Contract date access denied' using errcode='42501';end if;
 update public.client_contracts set service_date=p_date where id=c.id;
 perform public.decpro_contract_audit(c.id,'service_date_changed','Data do serviço definida',jsonb_build_object('old',c.service_date,'new',p_date));
end $$;
create function public.decpro_complete_contract_service(p_contract uuid) returns void language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;begin
 select * into c from public.client_contracts where id=p_contract for update;
 if not public.decpro_contract_manager(c.id) or c.source_kind not in ('portal','commercial') or c.event_id is not null or c.status not in ('confirmed','completed','breached') or c.service_date is null or c.service_date>(now() at time zone 'America/Sao_Paulo')::date then raise exception 'Performed service authorization denied' using errcode='42501';end if;
 if c.service_completed_at is not null then return;end if;
 update public.client_contracts set service_completed_at=now() where id=c.id;
 perform public.decpro_contract_audit(c.id,'service_completed','Realização do serviço registrada pelo responsável',jsonb_build_object('service_date',c.service_date));
end $$;

create function public.decpro_save_provider_review(p_contract uuid,p_rating integer,p_comment text default '',p_scores jsonb default '{}') returns uuid language plpgsql security definer set search_path='' as $$ declare c public.client_contracts;rid uuid;begin
 select * into c from public.client_contracts where id=p_contract for share;
 if not public.decpro_is_client() or not public.decpro_review_relation(c.id,auth.uid()) then raise exception 'Review eligibility denied' using errcode='42501';end if;
 if p_rating is null or p_rating not between 1 and 5 or p_comment is null or length(p_comment)>2000 or p_scores is null or octet_length(p_scores::text)>1000 then raise exception 'Invalid review' using errcode='23514';end if;
 insert into public.provider_reviews(contract_id,provider_id,client_id,rating,comment,service,quality,punctuality,value)
 values(c.id,c.provider_id,auth.uid(),p_rating,p_comment,(p_scores->>'service')::integer,(p_scores->>'quality')::integer,(p_scores->>'punctuality')::integer,(p_scores->>'value')::integer) returning id into rid;
 return rid;
end $$;
create function public.decpro_reply_provider_review(p_review uuid,p_reply text) returns void language plpgsql security definer set search_path='' as $$ declare r public.provider_reviews;begin
 select * into r from public.provider_reviews where id=p_review for update;
 if r.id is null or not public.decpro_manage_provider(r.provider_id) or r.status in ('hidden','removed') or r.reply_hidden or nullif(trim(p_reply),'') is null or length(p_reply)>2000 then raise exception 'Review reply denied' using errcode='42501';end if;
 update public.provider_reviews set reply=trim(p_reply),reply_at=now() where id=r.id;
 insert into public.provider_trust_audit(provider_id,review_id,actor_id,action) values(r.provider_id,r.id,auth.uid(),'reply_published');
end $$;
create function public.decpro_report_provider_review(p_review uuid,p_target text,p_reason text,p_note text default null) returns void language plpgsql security definer set search_path='' as $$ declare r public.provider_reviews;begin
 select * into r from public.provider_reviews where id=p_review for update;
 if auth.uid() is null or r.id is null or not public.decpro_visible_provider(r.provider_id) or (not public.decpro_is_client() and not exists(select 1 from public.provider_profiles p where public.decpro_manage_provider(p.id))) or (p_target='reply' and r.reply is null) then raise exception 'Review report denied' using errcode='42501';end if;
 insert into public.provider_review_reports(review_id,reporter_id,target,reason,note) values(r.id,auth.uid(),p_target,p_reason,left(p_note,1000)) on conflict do nothing;
 update public.provider_reviews set status='reported' where id=r.id and status='active';
end $$;
create function public.decpro_review_eligibility(p_contract uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
 if not public.decpro_is_client() or not exists(select 1 from public.client_contracts where id=p_contract and client_id=auth.uid()) then raise exception 'Contract access denied' using errcode='42501';end if;
 return jsonb_build_object('eligible',public.decpro_review_relation(p_contract,auth.uid()) and not exists(select 1 from public.provider_reviews where contract_id=p_contract),'reviewed',exists(select 1 from public.provider_reviews where contract_id=p_contract));
end $$;
create function public.decpro_provider_reviews_page(p_provider uuid,p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if auth.uid() is null or not(public.decpro_visible_provider(p_provider) or public.decpro_manage_provider(p_provider) or public.decpro_has_admin_challenge()) then raise exception 'Provider access denied' using errcode='42501';end if;
 with valid as(select r.id,r.rating,r.service,r.quality,r.punctuality,r.value,r.comment,r.created_at,r.edited_at,case when not r.reply_hidden then r.reply end as reply,case when not r.reply_hidden then r.reply_at end as reply_at,true as verified,'Cliente DecPro'::text as author
 from public.provider_reviews r where r.provider_id=p_provider and r.status='active' and public.decpro_review_valid(r.id)),page as(select * from valid order by created_at desc,id limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12)
 select jsonb_build_object('total',(select count(*) from valid),'rows',coalesce((select jsonb_agg(page order by created_at desc,id) from page),'[]')) into result;return result;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('decpro-verification','decpro-verification',false,3145728,array['image/webp'])
 on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create function public.decpro_verification_asset_access(p_path text,p_write boolean default false) returns boolean language plpgsql stable security definer set search_path='' as $$ declare pid uuid;begin
 if auth.uid() is null or p_path is null or p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.optimized\.webp$' then return false;end if;
 begin pid=split_part(p_path,'/',1)::uuid;exception when invalid_text_representation then return false;end;
 return public.decpro_manage_provider(pid) or (not p_write and public.decpro_has_admin_challenge());
end $$;
create policy trust_document_read on storage.objects for select to authenticated using(bucket_id='decpro-verification' and public.decpro_verification_asset_access(name));
create policy trust_document_write on storage.objects for insert to authenticated with check(bucket_id='decpro-verification' and public.decpro_verification_asset_access(name,true));
create policy trust_document_delete on storage.objects for delete to authenticated using(bucket_id='decpro-verification' and public.decpro_verification_asset_access(name,true) and not exists(select 1 from public.provider_verification_requests where document_path=name));
create policy trust_document_boundary on storage.objects as restrictive for all to public using(bucket_id<>'decpro-verification' or public.decpro_verification_asset_access(name)) with check(bucket_id<>'decpro-verification' or public.decpro_verification_asset_access(name,true));
create policy trust_document_no_overwrite on storage.objects as restrictive for update to public using(bucket_id<>'decpro-verification') with check(bucket_id<>'decpro-verification');
create policy trust_document_delete_boundary on storage.objects as restrictive for delete to public using(bucket_id<>'decpro-verification' or (public.decpro_verification_asset_access(name,true) and not exists(select 1 from public.provider_verification_requests where document_path=name)));
create function public.decpro_request_provider_verification(p_provider uuid,p_path text default null,p_note text default null) returns uuid language plpgsql security definer set search_path='' as $$ declare rid uuid;begin
 if not public.decpro_manage_provider(p_provider) then raise exception 'Provider access denied' using errcode='42501';end if;
 perform 1 from public.provider_profiles where id=p_provider for update;
 if p_path is not null and (not public.decpro_verification_asset_access(p_path,true) or split_part(p_path,'/',1)<>p_provider::text or not exists(select 1 from storage.objects where bucket_id='decpro-verification' and name=p_path)) then raise exception 'Private uploaded document required' using errcode='42501';end if;
 insert into public.provider_verification_requests(provider_id,submitted_by,document_path,private_note,identity_snapshot) values(p_provider,auth.uid(),p_path,left(p_note,1000),public.decpro_provider_identity_snapshot(p_provider)) returning id into rid;
 insert into public.provider_trust_audit(provider_id,verification_id,actor_id,action) values(p_provider,rid,auth.uid(),'verification_requested');return rid;
end $$;
create function public.decpro_admin_review_verification(p_request uuid,p_status text,p_profile boolean,p_document boolean,p_note text) returns void language plpgsql security definer set search_path='' as $$ declare r public.provider_verification_requests;begin
 perform public.decpro_assert_platform_admin();
 select * into r from public.provider_verification_requests where id=p_request for update;
 if r.id is null or r.status<>'pending' or p_status is null or p_status not in ('verified','rejected','unverified') or p_note is null or nullif(trim(p_note),'') is null or length(p_note)>2000 or (p_status='verified' and (p_profile is distinct from true or (p_document and r.document_path is null) or r.identity_snapshot is distinct from public.decpro_provider_identity_snapshot(r.provider_id))) then raise exception 'Invalid verification decision' using errcode='23514';end if;
 update public.provider_verification_requests set status=p_status,profile_checked=(p_status='verified' and p_profile),document_checked=(p_status='verified' and coalesce(p_document,false)),reviewed_at=now(),reviewed_by=auth.uid(),review_note=p_note where id=r.id;
 insert into public.provider_trust_audit(provider_id,verification_id,actor_id,action,details) values(r.provider_id,r.id,auth.uid(),'verification_'||p_status,jsonb_build_object('note',p_note,'profile',p_profile,'document',p_document));
end $$;
create function public.decpro_admin_moderate_review(p_review uuid,p_action text,p_target text,p_note text) returns void language plpgsql security definer set search_path='' as $$ declare r public.provider_reviews;begin
 perform public.decpro_assert_platform_admin();select * into r from public.provider_reviews where id=p_review for update;
 if r.id is null or p_action is null or p_action not in ('keep','hide','remove') or p_target is null or p_target not in ('review','reply') or p_note is null or nullif(trim(p_note),'') is null or length(p_note)>2000 then raise exception 'Invalid moderation' using errcode='23514';end if;
 if p_target='review' then update public.provider_reviews set status=case p_action when 'keep' then 'active' when 'hide' then 'hidden' else 'removed' end where id=r.id;
 else update public.provider_reviews set reply_hidden=(p_action<>'keep'),status=case when status='reported' then 'active' else status end where id=r.id;end if;
 update public.provider_review_reports set resolved_at=now() where review_id=r.id and target=p_target and resolved_at is null;
 insert into public.provider_trust_audit(provider_id,review_id,actor_id,action,details) values(r.provider_id,r.id,auth.uid(),'moderation_'||p_action,jsonb_build_object('target',p_target,'note',p_note));
end $$;
create function public.decpro_admin_trust_page(p_kind text default 'verification',p_page integer default 1,p_status text default 'pending') returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 perform public.decpro_assert_platform_admin();
 if p_kind='verification' then
 with filtered as(select r.*,p.professional_name,p.company_name,cat.name as category_name from public.provider_verification_requests r join public.provider_profiles p on p.id=r.provider_id join public.provider_categories cat on cat.id=p.category_id where p_status='' or r.status=p_status),page as(select * from filtered order by created_at,id limit 24 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*24)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page order by created_at,id) from page),'[]')) into result;
 else
 with filtered as(select report.*,r.provider_id,r.rating,r.comment,r.reply,r.status,p.company_name from public.provider_review_reports report join public.provider_reviews r on r.id=report.review_id join public.provider_profiles p on p.id=r.provider_id where report.resolved_at is null),page as(select * from filtered order by created_at,id limit 24 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*24)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(page order by created_at,id) from page),'[]')) into result;end if;return result;
end $$;

create function public.decpro_provider_trust_internal(p_provider uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 with reviews as(select rating from public.provider_reviews where provider_id=p_provider and status='active' and public.decpro_review_valid(id)),first_contact as(
 select v.id,v.client_id,least((select min(m.created_at) from public.messages m where m.conversation_id=v.id and m.sender_user_id=v.client_id),
 (select min(r.created_at) from public.supplier_requests r join public.commercial_leads l on l.id=r.lead_id where l.conversation_id=v.id and r.client_user_id=v.client_id)) as asked from public.conversations v where v.provider_id=p_provider),response as(
 select f.asked,(select min(m.created_at) from public.messages m where m.conversation_id=f.id and m.sender_user_id<>f.client_id and m.created_at>=f.asked and exists(select 1 from public.provider_profiles p where p.id=p_provider and (p.owner_user_id=m.sender_user_id or exists(select 1 from public.organization_members where organization_id=p.organization_id and user_id=m.sender_user_id)))) as answered from first_contact f where f.asked is not null),verification as(
 select * from public.provider_verification_requests where provider_id=p_provider order by created_at desc,id desc limit 1)
 select jsonb_build_object('rating',(select round(avg(rating),2) from reviews),'review_count',(select count(*) from reviews),'distribution',(select jsonb_object_agg(star,(select count(*) from reviews where rating=star)) from generate_series(1,5) star),
 'reputation',(select (coalesce(sum(rating),0)+20.0)/(count(*)+5) from reviews),
 'verified',coalesce((select status='verified' and profile_checked and identity_snapshot=public.decpro_provider_identity_snapshot(p_provider) from verification),false),
 'document_verified',coalesce((select status='verified' and document_checked and identity_snapshot=public.decpro_provider_identity_snapshot(p_provider) from verification),false),
 'verification_status',coalesce((select case when status='verified' and identity_snapshot<>public.decpro_provider_identity_snapshot(p_provider) then 'unverified' else status end from verification),'unverified'),
 'email_verified',exists(select 1 from auth.users u join public.provider_profiles p on p.owner_user_id=u.id where p.id=p_provider and (to_jsonb(u)->>'email_confirmed_at') is not null),
 'phone_verified',exists(select 1 from auth.users u join public.provider_profiles p on p.owner_user_id=u.id where p.id=p_provider and (to_jsonb(u)->>'phone_confirmed_at') is not null and regexp_replace(coalesce(to_jsonb(u)->>'phone',''),'\D','','g')=regexp_replace(coalesce(p.phone,''),'\D','','g') and nullif(p.phone,'') is not null),
 'completed_events',(select count(*) from (
 select 'event:'||e.id from public.events e where e.status='concluido' and not e.is_draft and e.event_date<=(now() at time zone 'America/Sao_Paulo')::date and (e.organization_id=(select organization_id from public.provider_profiles where id=p_provider) or exists(select 1 from public.client_contracts c where c.event_id=e.id and c.provider_id=p_provider and c.status in ('confirmed','completed','breached')))
 union select 'contract:'||c.id from public.client_contracts c where c.provider_id=p_provider and c.event_id is null and c.service_completed_at is not null and c.service_date<=(now() at time zone 'America/Sao_Paulo')::date and c.status in ('confirmed','completed','breached') and c.source_kind in ('portal','commercial')
 ) performed),
 'response_sample',(select count(*) from response),'response_rate',(select case when count(*)>=5 then round(100.0*count(answered)/count(*),1) end from response),
 'response_hours',(select case when count(answered)>=5 then round(avg(extract(epoch from answered-asked))/3600,1) end from response)) into result;return result;
end $$;
create function public.decpro_provider_trust(p_provider uuid,p_date date default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$ begin
 if auth.uid() is null or not(public.decpro_visible_provider(p_provider) or public.decpro_manage_provider(p_provider) or public.decpro_has_admin_challenge()) then raise exception 'Provider access denied' using errcode='42501';end if;
 return public.decpro_provider_trust_internal(p_provider)||jsonb_build_object('date',p_date,'availability',public.decpro_provider_availability_internal(p_provider,p_date));
end $$;

-- A single deterministic server-side engine is reused by marketplace and intake.
create function public.decpro_rank_providers(p_category text,p_city text,p_state text,p_search text,p_date date,p_budget numeric,p_only_available boolean,p_organization uuid,p_min numeric,p_max numeric,p_type text,p_sort text,p_page integer,p_favorites boolean) returns jsonb language plpgsql volatile security definer set search_path='' as $$ declare result jsonb;begin
 with eligible as materialized(
 select p.id,p.organization_id,p.professional_name,p.company_name,p.category_id,cat.name as category_name,p.description,p.city,p.state,p.starting_price,p.avatar_path,p.cover_path,p.whatsapp,p.created_at,
 public.decpro_provider_trust_internal(p.id) as trust,public.decpro_provider_availability_internal(p.id,p_date) as date_availability,p_date as search_date,
 case when lower(p.city)=lower(trim(p_city)) and (p_state='' or p.state=upper(p_state)) then 0 else 1 end as region_rank,
 exists(select 1 from public.provider_partnerships rel join public.provider_profiles own on own.id=rel.provider_id where own.organization_id=p_organization and rel.partner_id=p.id) as partner,
 ((p.avatar_path is not null)::integer+(p.cover_path is not null)::integer+(length(p.description)>=100)::integer+(p.opening_hours is not null)::integer+(p.starting_price is not null)::integer) as completeness
 from public.provider_profiles p join public.provider_categories cat on cat.id=p.category_id where public.decpro_visible_provider(p.id)
 and (p_organization is null or p.organization_id is null or p.organization_id<>p_organization)
 and (p_category='' or p.category_id=p_category) and (p_search='' or concat_ws(' ',p.professional_name,p.company_name) ilike '%'||left(p_search,100)||'%')
 and ((p_city='' and p_state='') or ((p_city='' or lower(p.city)=lower(trim(p_city))) and (p_state='' or p.state=upper(p_state))) or exists(select 1 from public.provider_service_areas a where a.provider_id=p.id and (p_city='' or lower(a.city)=lower(trim(p_city))) and (p_state='' or a.state=upper(p_state))))
 and (p_min is null or p.starting_price>=p_min) and (p_max is null or p.starting_price<=p_max)
 and (p_type='' or exists(select 1 from unnest(p.event_types) kind where lower(kind)=lower(trim(p_type))))
 and (not p_favorites or exists(select 1 from public.client_favorites where client_id=auth.uid() and provider_id=p.id))),
 filtered as(select * from eligible where (not p_only_available or p_date is null or date_availability='available') and (p_organization is not null or p_budget is null or starting_price is null or starting_price<=p_budget)),
 ordered as(select *,row_number() over(order by
 case when p_sort='recommended' then region_rank end,
 case when p_sort='recommended' then case date_availability when 'available' then 0 when 'unknown' then 1 else 2 end end,
 case when p_sort='recommended' and p_budget is not null then case when starting_price<=p_budget then 0 when starting_price is null then 1 else 2 end end,
 case when p_sort='recommended' and partner then 0 else 1 end,
 case when p_sort='recommended' then (trust->>'reputation')::numeric end desc,
 case when p_sort='recommended' then completeness end desc,
 case when p_sort='price' then starting_price end asc nulls last,
 case when p_sort='newest' then created_at end desc,professional_name,id) as position from filtered),
 page as(select * from ordered order by position limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12)
 select jsonb_build_object('total',(select count(*) from filtered),'date',p_date,'rows',coalesce((select jsonb_agg(to_jsonb(page)-'position'-'created_at'-'completeness'-'region_rank' order by position) from page),'[]')) into result;return result;
end $$;
create function public.decpro_discover_trusted_providers(p_category text default '',p_city text default '',p_state text default '',p_search text default '',p_budget boolean default true,p_min numeric default null,p_max numeric default null,p_event_type text default '',p_date date default null,p_only_available boolean default true,p_sort text default 'recommended',p_page integer default 1,p_favorites boolean default false) returns jsonb language plpgsql volatile security definer set search_path='' as $$ declare d date;budget numeric;begin
 if not public.decpro_is_client() then raise exception 'Client identity required' using errcode='42501';end if;
 select coalesce(p_date,event_date) into d from public.client_profiles where user_id=auth.uid();
 if p_budget then budget=greatest(0,(public.decpro_client_summary()->>'remaining')::numeric);end if;
 return public.decpro_rank_providers(p_category,p_city,p_state,p_search,d,budget,p_only_available,null,p_min,p_max,p_event_type,p_sort,p_page,p_favorites);
end $$;
create function public.decpro_event_trusted_recommendations(p_organization uuid,p_category text,p_city text default '',p_state text default '',p_budget numeric default null,p_page integer default 1,p_search text default '',p_date date default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$ begin
 if not public.decpro_can_operate(p_organization) then raise exception 'Tenant access denied' using errcode='42501';end if;
 return public.decpro_rank_providers(p_category,p_city,p_state,p_search,p_date,p_budget,false,p_organization,null,null,'','recommended',p_page,false);
end $$;

do $$ declare t text;begin
 foreach t in array array['provider_day_blocks','provider_reviews','provider_review_reports','provider_verification_requests','provider_trust_audit'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create trigger trust_quota before insert or update or delete on public.%I for each statement execute function public.decpro_limit_write()',t);
 end loop;
end $$;
-- Review tables are private raw records; public reviews use a narrow DTO RPC.
create policy trust_review_private on public.provider_reviews for select to authenticated using(client_id=auth.uid() or public.decpro_manage_provider(provider_id) or public.decpro_has_admin_challenge());
create policy trust_reports_private on public.provider_review_reports for select to authenticated using(reporter_id=auth.uid() or public.decpro_has_admin_challenge());
create policy trust_blocks_private on public.provider_day_blocks for select to authenticated using(public.decpro_manage_provider(provider_id));
create policy trust_verification_private on public.provider_verification_requests for select to authenticated using(public.decpro_manage_provider(provider_id) or public.decpro_has_admin_challenge());
create policy trust_audit_private on public.provider_trust_audit for select to authenticated using(public.decpro_manage_provider(provider_id) or public.decpro_has_admin_challenge());
do $$ declare f record;begin
 for f in select p.oid::regprocedure signature,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in (
 'decpro_provider_identity_snapshot','decpro_review_relation','decpro_review_valid','decpro_provider_occupied','decpro_provider_availability_internal','decpro_assert_provider_capacity','decpro_availability_lock','decpro_availability_check','decpro_rank_providers','decpro_provider_trust_internal',
 'decpro_save_provider_schedule','decpro_set_provider_block','decpro_provider_schedule_page','decpro_set_contract_service_date','decpro_complete_contract_service','decpro_save_provider_review','decpro_reply_provider_review','decpro_report_provider_review','decpro_review_eligibility','decpro_provider_reviews_page','decpro_verification_asset_access','decpro_request_provider_verification','decpro_admin_review_verification','decpro_admin_moderate_review','decpro_admin_trust_page','decpro_provider_trust','decpro_discover_trusted_providers','decpro_event_trusted_recommendations') loop
 execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 if f.proname not in ('decpro_provider_identity_snapshot','decpro_review_relation','decpro_review_valid','decpro_provider_occupied','decpro_provider_availability_internal','decpro_assert_provider_capacity','decpro_availability_lock','decpro_availability_check','decpro_rank_providers','decpro_provider_trust_internal') then execute format('grant execute on function %s to authenticated',f.signature);end if;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
