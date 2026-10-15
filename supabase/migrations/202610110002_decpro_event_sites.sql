-- 4B: one site per existing event; closed invitations update existing guests.
begin;
alter table public.event_day_schedule add column public_visible boolean not null default false;
alter table public.event_guests add column max_companions integer not null default 0 check(max_companions between 0 and 20),
 add column dietary_editable boolean not null default true,add column invitation_hash text,add column invitation_expires_at timestamptz,add column public_responded_at timestamptz;
update public.event_guests set max_companions=companions;
create unique index site_guest_invitation on public.event_guests(invitation_hash) where invitation_hash is not null;
create table public.event_sites (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,event_id uuid not null unique,
 slug text not null unique check(slug~'^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 80 and slug not in ('admin','sitedoamor','cliente','dashboard','comercial','api','auth','entrar','cadastro','eventos','novo','preview','convite','rsvp','acervo','offline','manifest','robots','sitemap')),
 status text not null default 'draft' check(status in ('draft','published','unpublished','archived')),
 privacy text not null default 'private' check(privacy in ('public','private')),allow_index boolean not null default false,
 template text not null default 'classic' check(template in ('classic','minimal','romantic','modern')),
 title text not null check(length(trim(title)) between 1 and 200),subtitle text check(length(subtitle)<=500),description text check(length(description)<=2000),
 story text check(length(story)<=6000),dress_code text check(length(dress_code)<=1000),faq jsonb not null default '[]' check(jsonb_typeof(faq)='array' and jsonb_array_length(faq)<=20 and octet_length(faq::text)<=12000),
 accent text not null default '#536349' check(accent~'^#[0-9a-fA-F]{6}$'),background text not null default '#fffdf8' check(background~'^#[0-9a-fA-F]{6}$'),
 sections text[] not null default array['story','countdown','venue','schedule','gallery','rsvp','faq'] check(sections<@array['story','countdown','venue','schedule','dress_code','gallery','rsvp','faq']),
 cover_path text,gallery_paths text[] not null default '{}' check(cardinality(gallery_paths)<=20),published_at timestamptz,updated_at timestamptz not null default now(),
 foreign key(organization_id,event_id) references public.events(organization_id,id)
);
alter table public.event_sites enable row level security;revoke all on public.event_sites from public,anon,authenticated;grant select on public.event_sites to authenticated;
create policy site_manager_read on public.event_sites for select to authenticated using(public.decpro_planning_event_access(event_id,true));
create trigger site_quota before insert or update or delete on public.event_sites for each statement execute function public.decpro_limit_write();
create table decpro_private.public_access_attempts(bucket text primary key,attempts integer not null,window_started_at timestamptz not null);
alter table decpro_private.public_access_attempts enable row level security;revoke all on decpro_private.public_access_attempts from public,anon,authenticated,service_role;
create function public.decpro_public_attempt(p_kind text,p_token text) returns boolean language plpgsql security definer set search_path='' as $$ declare accepted boolean;bucket_key text;begin
 -- Bounded 256 shards per kind; invalid tokens cannot grow a per-IP/token table.
 bucket_key=p_kind||':'||substr(encode(sha256(convert_to(coalesce(p_token,''),'UTF8')),'hex'),1,2);
 insert into decpro_private.public_access_attempts as a values(bucket_key,1,clock_timestamp()) on conflict(bucket) do update set attempts=case when a.window_started_at<=clock_timestamp()-interval '1 minute' then 1 else a.attempts+1 end,window_started_at=case when a.window_started_at<=clock_timestamp()-interval '1 minute' then clock_timestamp() else a.window_started_at end where a.attempts<case when p_kind like 'read_%' then 120 else 30 end or a.window_started_at<=clock_timestamp()-interval '1 minute' returning true into accepted;
 return coalesce(accepted,false);
end $$;
create function public.decpro_site_invited(p_event uuid,p_token text) returns boolean language sql stable security definer set search_path='' as $$
 select length(p_token)=64 and p_token~'^[0-9a-f]{64}$' and exists(select 1 from public.event_guests where event_id=p_event and invitation_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and invitation_expires_at>now());
$$;
create function public.decpro_site_access(p_slug text,p_token text default null) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.event_sites s join public.events e on e.id=s.event_id join public.organizations o on o.id=s.organization_id where s.slug=p_slug and s.status='published' and not e.is_draft and e.status<>'cancelado' and o.status='active' and (s.privacy='public' or public.decpro_site_invited(s.event_id,p_token)));
$$;
create function public.decpro_save_event_site(p_event uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$ declare org uuid;result uuid;begin
 if not public.decpro_planning_event_access(p_event,true) then raise exception 'Site manager required' using errcode='42501';end if;
 select organization_id into org from public.events where id=p_event and not is_draft;if org is null or p_data is null or octet_length(p_data::text)>24000 or jsonb_typeof(p_data)<>'object' then raise exception 'Invalid event site' using errcode='23514';end if;
 if exists(select 1 from jsonb_array_elements(coalesce(p_data->'faq','[]')) f where jsonb_typeof(f)<>'object' or nullif(trim(f->>'question'),'') is null or length(f->>'question')>200 or length(coalesce(f->>'answer',''))>1000) then raise exception 'Invalid FAQ' using errcode='23514';end if;
 insert into public.event_sites(organization_id,event_id,slug,title,subtitle,description,story,dress_code,faq,template,privacy,allow_index,accent,background,sections)
 values(org,p_event,p_data->>'slug',trim(p_data->>'title'),p_data->>'subtitle',p_data->>'description',p_data->>'story',p_data->>'dress_code',coalesce(p_data->'faq','[]'),coalesce(p_data->>'template','classic'),coalesce(p_data->>'privacy','private'),coalesce((p_data->>'allow_index')::boolean,false),coalesce(p_data->>'accent','#536349'),coalesce(p_data->>'background','#fffdf8'),coalesce(array(select jsonb_array_elements_text(p_data->'sections')),array['story','countdown','venue','schedule','gallery','rsvp','faq']))
 on conflict(event_id) do update set slug=excluded.slug,title=excluded.title,subtitle=excluded.subtitle,description=excluded.description,story=excluded.story,dress_code=excluded.dress_code,faq=excluded.faq,template=excluded.template,privacy=excluded.privacy,allow_index=excluded.allow_index,accent=excluded.accent,background=excluded.background,sections=excluded.sections,updated_at=now() returning id into result;
 perform public.decpro_planning_audit(p_event,'site_saved');return result;
end $$;
create function public.decpro_publish_event_site(p_event uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_planning_event_access(p_event,true) then raise exception 'Site manager required' using errcode='42501';end if;
 if p_status is null or p_status not in ('published','unpublished','archived') then raise exception 'Invalid publication state' using errcode='23514';end if;
 update public.event_sites set status=p_status,published_at=case when p_status='published' then now() else published_at end,updated_at=now() where event_id=p_event;
 if not found then raise exception 'Site required';end if;perform public.decpro_planning_audit(p_event,'site_'||p_status);
end $$;
create function public.decpro_set_public_schedule(p_event uuid,p_id uuid,p_visible boolean) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_planning_event_access(p_event,true) then raise exception 'Site manager required' using errcode='42501';end if;
 perform 1 from public.events where id=p_event for update;
 if p_visible and not exists(select 1 from public.event_day_schedule where id=p_id and event_id=p_event and public_visible) and (select count(*) from public.event_day_schedule where event_id=p_event and public_visible)>=100 then raise exception 'Public schedule limit reached' using errcode='23514';end if;
 update public.event_day_schedule set public_visible=p_visible where id=p_id and event_id=p_event;if not found then raise exception 'Foreign schedule' using errcode='42501';end if;
 perform public.decpro_planning_audit(p_event,'public_schedule_changed',null,jsonb_build_object('id',p_id,'visible',p_visible));
end $$;
create function public.decpro_create_guest_invitation(p_guest uuid,p_companions integer,p_dietary boolean,p_revoke boolean default false) returns text language plpgsql security definer set search_path='' as $$ declare g public.event_guests;token text;begin
 select * into g from public.event_guests where id=p_guest;if g.id is null or not public.decpro_planning_event_access(g.event_id,true) then raise exception 'Invitation manager required' using errcode='42501';end if;
 perform 1 from public.events where id=g.event_id for update;
 select * into g from public.event_guests where id=p_guest for update;
 if p_companions is null or p_companions not between 0 and 20 or p_companions<g.companions then raise exception 'Invalid companion limit' using errcode='23514';end if;
 token=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 update public.event_guests set max_companions=p_companions,dietary_editable=coalesce(p_dietary,false),invitation_hash=case when not p_revoke then encode(sha256(convert_to(token,'UTF8')),'hex') end,invitation_expires_at=case when not p_revoke then now()+interval '180 days' end where id=g.id;
 perform public.decpro_planning_audit(g.event_id,case when p_revoke then 'invitation_revoked' else 'invitation_created' end,null,jsonb_build_object('guest',g.id));return case when not p_revoke then token end;
end $$;
-- Dedicated DTO: no guest UUIDs, account identities, budgets or internal notes.
create function public.decpro_event_site_dto(p_slug text,p_token text default null,p_preview boolean default false) returns jsonb language plpgsql volatile security definer set search_path='' as $$ declare result jsonb;begin
 if not p_preview and not public.decpro_public_attempt('read_site',left(p_slug,80)) then return null;end if;
 if length(p_slug)>80 or (not p_preview and not public.decpro_site_access(p_slug,p_token)) then return null;end if;
 if p_preview and not exists(select 1 from public.event_sites where slug=p_slug and public.decpro_planning_event_access(event_id,true)) then return null;end if;
 select jsonb_build_object('slug',s.slug,'title',s.title,'subtitle',s.subtitle,'description',s.description,'story',s.story,'dress_code',s.dress_code,'faq',s.faq,'template',s.template,'accent',s.accent,'background',s.background,'sections',s.sections,'privacy',s.privacy,'indexable',s.privacy='public' and s.allow_index and s.status='published',
 'cover',case when s.cover_path is not null then split_part(s.cover_path,'/',3) end,'gallery',coalesce((select jsonb_agg(split_part(path,'/',3)) from unnest(s.gallery_paths) path),'[]'),
 'today',(now() at time zone 'America/Sao_Paulo')::date,'date',e.event_date,'time',e.event_time,'venue',e.venue,'address',e.address,'city',e.city,'state',e.state,
 'schedule',coalesce((select jsonb_agg(jsonb_build_object('activity',activity,'time',start_time,'day_offset',day_offset,'venue',venue) order by day_offset,start_time,id) from public.event_day_schedule where event_id=e.id and public_visible and status<>'ignorado'),'[]')) into result from public.event_sites s join public.events e on e.id=s.event_id where s.slug=p_slug;return result;
end $$;
create function public.decpro_guest_invitation_dto(p_slug text,p_token text) returns jsonb language plpgsql security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_public_attempt('invite',left(coalesce(p_token,''),64)) then return null;end if;
 if not public.decpro_site_access(p_slug,p_token) then return null;end if;
 select jsonb_build_object('name',g.full_name,'rsvp',g.rsvp,'companions',g.companions,'max_companions',g.max_companions,'dietary_editable',g.dietary_editable,'dietary',case when g.dietary_editable then g.dietary end)
 into result from public.event_guests g join public.event_sites s on s.event_id=g.event_id where s.slug=p_slug and public.decpro_site_invited(g.event_id,p_token) and g.invitation_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex');return result;
end $$;
create function public.decpro_public_rsvp(p_slug text,p_token text,p_response text,p_companions integer,p_dietary text default null) returns jsonb language plpgsql security definer set search_path='' as $$ declare g public.event_guests;eid uuid;begin
 if not public.decpro_public_attempt('rsvp',left(coalesce(p_token,''),64)) or not public.decpro_site_access(p_slug,p_token) then return jsonb_build_object('ok',false);end if;
 select event_id into eid from public.event_sites where slug=p_slug;perform 1 from public.events where id=eid for update;
 select * into g from public.event_guests where event_id=eid and invitation_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and invitation_expires_at>now() for update;
 if g.id is null or p_response is null or p_response not in ('confirmed','declined') or p_companions is null or p_companions<0 or p_companions>g.max_companions or length(coalesce(p_dietary,''))>1000 or (not g.dietary_editable and p_dietary is not null) then return jsonb_build_object('ok',false);end if;
 if g.rsvp=p_response and g.companions=(case when p_response='declined' then 0 else p_companions end) and (p_dietary is null or g.dietary is not distinct from p_dietary) then return jsonb_build_object('ok',true);end if;
 -- Free a seat assignment if an authorized increase exceeds its capacity;
 -- the public RSVP never reserves seats or exposes the private seating plan.
 update public.event_guests set rsvp=p_response,companions=case when p_response='declined' then 0 else p_companions end,dietary=case when g.dietary_editable and p_dietary is not null then p_dietary else dietary end,
 table_id=case when table_id is not null and (select coalesce(sum(1+companions),0) from public.event_guests where table_id=g.table_id and id<>g.id and rsvp<>'declined')+1+p_companions>(select capacity from public.event_tables where id=g.table_id) then null else table_id end,public_responded_at=now(),updated_at=now() where id=g.id;
 perform public.decpro_planning_audit(eid,'public_rsvp_received',null,jsonb_build_object('response',p_response));return jsonb_build_object('ok',true);
end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('decpro-event-sites','decpro-event-sites',false,3145728,array['image/webp']);
create function public.decpro_site_asset_write(p_path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.event_sites where p_path like organization_id::text||'/'||id::text||'/%' and public.decpro_planning_event_access(event_id,true)) and p_path~'^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(optimized|thumb)\.webp$';
$$;
create function public.decpro_attach_site_image(p_event uuid,p_path text,p_cover boolean) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_planning_event_access(p_event,true) or not public.decpro_site_asset_write(p_path) or p_path !~ '\.optimized\.webp$' or not exists(select 1 from public.event_sites where event_id=p_event and p_path like organization_id::text||'/'||id::text||'/%') or not exists(select 1 from storage.objects where bucket_id='decpro-event-sites' and name=p_path) then raise exception 'Site image access denied' using errcode='42501';end if;
 if p_cover then update public.event_sites set cover_path=p_path where event_id=p_event;else update public.event_sites set gallery_paths=array_append(gallery_paths,p_path) where event_id=p_event and not p_path=any(gallery_paths);end if;
end $$;
create function public.decpro_remove_site_image(p_event uuid,p_path text) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_planning_event_access(p_event,true) then raise exception 'Site image manager required' using errcode='42501';end if;
 update public.event_sites set cover_path=case when cover_path=p_path then null else cover_path end,gallery_paths=array_remove(gallery_paths,p_path),updated_at=now() where event_id=p_event;
 perform public.decpro_planning_audit(p_event,'site_image_removed');
end $$;
revoke all on function public.decpro_remove_site_image(uuid,text) from public,anon;
grant execute on function public.decpro_remove_site_image(uuid,text) to authenticated;
create function public.decpro_site_asset_read(p_path text) returns boolean language plpgsql stable security definer set search_path='' as $$ declare h jsonb;begin
 if public.decpro_site_asset_write(p_path) then return true;end if;
 h=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
 return exists(select 1 from public.event_sites s where (s.cover_path=p_path or p_path=any(s.gallery_paths) or replace(s.cover_path,'.optimized.webp','.thumb.webp')=p_path or replace(p_path,'.thumb.webp','.optimized.webp')=any(s.gallery_paths)) and public.decpro_site_access(s.slug,h->>'x-decpro-invite') and (s.privacy='public' or s.slug=h->>'x-decpro-site'));
end $$;
create function public.decpro_site_image_path(p_slug text,p_asset text,p_token text default null,p_preview boolean default false) returns text language sql stable security definer set search_path='' as $$
 select path from public.event_sites s cross join lateral unnest(array_prepend(s.cover_path,s.gallery_paths)) path where s.slug=p_slug and split_part(path,'/',3)=p_asset and (public.decpro_site_access(s.slug,p_token) or (p_preview and public.decpro_planning_event_access(s.event_id,true))) limit 1;
$$;
create policy site_image_read on storage.objects for select to anon,authenticated using(bucket_id='decpro-event-sites' and public.decpro_site_asset_read(name));
create policy site_image_insert on storage.objects for insert to authenticated with check(bucket_id='decpro-event-sites' and public.decpro_site_asset_write(name));
create policy site_image_delete on storage.objects for delete to authenticated using(bucket_id='decpro-event-sites' and public.decpro_site_asset_write(name) and not exists(select 1 from public.event_sites where cover_path=name or name=any(gallery_paths)));
create policy site_image_boundary on storage.objects as restrictive for all to public using(bucket_id<>'decpro-event-sites' or public.decpro_site_asset_read(name)) with check(bucket_id<>'decpro-event-sites' or public.decpro_site_asset_write(name));
create policy site_image_no_overwrite on storage.objects as restrictive for update to public using(bucket_id<>'decpro-event-sites') with check(bucket_id<>'decpro-event-sites');
create policy site_image_delete_boundary on storage.objects as restrictive for delete to public using(bucket_id<>'decpro-event-sites' or (public.decpro_site_asset_write(name) and not exists(select 1 from public.event_sites where cover_path=name or name=any(gallery_paths))));
do $$ declare f record;begin
 for f in select p.oid::regprocedure signature,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('decpro_public_attempt','decpro_site_invited','decpro_site_access','decpro_save_event_site','decpro_publish_event_site','decpro_set_public_schedule','decpro_create_guest_invitation','decpro_event_site_dto','decpro_guest_invitation_dto','decpro_public_rsvp','decpro_site_asset_write','decpro_attach_site_image','decpro_site_asset_read','decpro_site_image_path') loop
 execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 if f.proname not in ('decpro_public_attempt','decpro_site_invited','decpro_site_access') then execute format('grant execute on function %s to authenticated',f.signature);end if;
 if f.proname in ('decpro_event_site_dto','decpro_guest_invitation_dto','decpro_public_rsvp','decpro_site_asset_read','decpro_site_image_path') then execute format('grant execute on function %s to anon',f.signature);end if;
 end loop;
end $$;
create function public.decpro_take_site_upload(p_event uuid) returns boolean language plpgsql security definer set search_path='' as $$ declare accepted boolean;begin
 if not public.decpro_planning_event_access(p_event,true) then return false;end if;
 insert into public.decpro_operation_attempts as a values(auth.uid(),'upload',1,clock_timestamp()) on conflict(user_id,action) do update set attempts=case when a.window_started_at<=clock_timestamp()-interval '10 minutes' then 1 else a.attempts+1 end,window_started_at=case when a.window_started_at<=clock_timestamp()-interval '10 minutes' then clock_timestamp() else a.window_started_at end where a.attempts<60 or a.window_started_at<=clock_timestamp()-interval '10 minutes' returning true into accepted;return coalesce(accepted,false);
end $$;
revoke all on function public.decpro_take_site_upload(uuid) from public,anon;grant execute on function public.decpro_take_site_upload(uuid) to authenticated;
grant select on storage.objects to anon;
-- PostgreSQL may initialize functions from PUBLIC restrictive policies even
-- for another bucket. These read-only helpers explicitly deny a null identity;
-- granting their booleans does not grant any private object or table access.
grant execute on function public.decpro_asset_access(text),public.decpro_contract_asset_read(text),public.decpro_provider_storage_access(text,boolean),public.decpro_verification_asset_access(text,boolean),public.decpro_planning_asset_access(text,boolean) to anon;
notify pgrst,'reload schema';commit;
