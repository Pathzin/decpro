-- Manual application after 202610120006. No remote application or data deletion.
-- Legacy published links remain accepted; reverse duplicates become historical
-- cancelled rows. A single active unordered pair represents both directions.
begin;
create function public.decpro_save_identity(p_full_name text) returns void language plpgsql security definer set search_path='' as $$ begin
 if auth.uid() is null or p_full_name is null or length(trim(p_full_name)) not between 2 and 150 or p_full_name !~ '^[[:alpha:]][[:alpha:][:space:]’''-]*$' then raise exception 'Invalid person name' using errcode='23514';end if;
 insert into public.profiles(id,full_name) values(auth.uid(),trim(p_full_name)) on conflict(id) do update set full_name=excluded.full_name;
end $$;
-- Repair only absent/e-mail-as-name profiles with a valid name on the SAME Auth
-- UUID. Never infer an owner from e-mail or change auth.users/email/membership.
insert into public.profiles(id,full_name)
select u.id,trim(u.raw_user_meta_data->>'full_name') from auth.users u left join public.profiles p on p.id=u.id
where (nullif(trim(p.full_name),'') is null or p.full_name=u.email)
and length(trim(u.raw_user_meta_data->>'full_name')) between 2 and 150
and u.raw_user_meta_data->>'full_name' ~ '^[[:alpha:]][[:alpha:][:space:]’''-]*$'
on conflict(id) do update set full_name=excluded.full_name;

alter table public.provider_profiles add column team_about text check(length(team_about)<=2000),
 add column commercial_email text check(length(commercial_email)<=254),add column public_email boolean not null default false,
 add column public_address text check(length(public_address)<=500),add column address_visible boolean not null default false,
 add column website text check(length(website)<=500 and (website is null or website ~ '^https://[^[:space:]]+$'));
-- Private contact columns remain excluded from generic SELECT grants.
grant select(team_about,website) on public.provider_profiles to authenticated;
alter table public.provider_portfolio add column position integer not null default 0;
with ordered as(select id,row_number() over(partition by provider_id order by created_at desc,id)::integer as n from public.provider_portfolio)
update public.provider_portfolio p set position=o.n from ordered o where o.id=p.id;
create index provider_portfolio_order on public.provider_portfolio(provider_id,position,id);
alter table public.provider_partnerships add column id uuid not null default gen_random_uuid(),
 add column status text not null default 'accepted' check(status in ('pending','accepted','declined','cancelled')),
 add column request_key uuid not null default gen_random_uuid(),add column requested_by uuid references auth.users(id),
 add column created_at timestamptz not null default now(),add column updated_at timestamptz not null default now();
create unique index provider_partnership_id on public.provider_partnerships(id);
update public.provider_partnerships r set status='cancelled' where r.provider_id>r.partner_id
 and exists(select 1 from public.provider_partnerships reverse where reverse.provider_id=r.partner_id and reverse.partner_id=r.provider_id);
create unique index provider_partnership_pair on public.provider_partnerships(least(provider_id,partner_id),greatest(provider_id,partner_id)) where status in ('pending','accepted');
create index provider_partnership_inbox on public.provider_partnerships(partner_id,status,updated_at desc,id);
create index provider_partnership_outbox on public.provider_partnerships(provider_id,status,updated_at desc,id);
create policy partnership_recipient_read on public.provider_partnerships for select to authenticated using(public.decpro_manage_provider(partner_id));
create policy partnership_consent_boundary on public.provider_partnerships as restrictive for select to authenticated using(
 public.decpro_manage_provider(provider_id) or public.decpro_manage_provider(partner_id) or public.decpro_has_admin_challenge()
 or (status='accepted' and public.decpro_is_client() and public.decpro_visible_provider(provider_id) and public.decpro_visible_provider(partner_id)));
create function public.decpro_partners(p_a uuid,p_b uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.provider_partnerships where status='accepted' and least(provider_id,partner_id)=least(p_a,p_b) and greatest(provider_id,partner_id)=greatest(p_a,p_b));
$$;
create function public.decpro_request_partnership(p_provider uuid,p_partner uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare r public.provider_partnerships;target public.provider_profiles;begin
 if not public.decpro_manage_provider(p_provider) or p_provider=p_partner or public.decpro_manage_provider(p_partner) or not public.decpro_visible_provider(p_provider) or not public.decpro_visible_provider(p_partner) then raise exception 'Partnership access denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(least(p_provider,p_partner)::text||greatest(p_provider,p_partner)::text,7));
 if exists(select 1 from public.provider_partnerships where least(provider_id,partner_id)=least(p_provider,p_partner) and greatest(provider_id,partner_id)=greatest(p_provider,p_partner) and status in ('pending','accepted')) then raise exception 'Partnership already exists' using errcode='23505';end if;
 perform 1 from public.provider_profiles where id=p_provider for update;
 if (select count(*) from public.provider_partnerships where (provider_id=p_provider or partner_id=p_provider) and status in ('pending','accepted'))>=100 then raise exception 'Partner limit' using errcode='23514';end if;
 insert into public.provider_partnerships(provider_id,partner_id,status,requested_by) values(p_provider,p_partner,'pending',auth.uid())
 on conflict(provider_id,partner_id) do update set status='pending',requested_by=auth.uid(),request_key=gen_random_uuid(),updated_at=now() returning * into r;
 select * into target from public.provider_profiles where id=p_partner;
 perform public.decpro_notify_provider(target.id,target.organization_id,'partnership:'||r.request_key,'Nova solicitação de parceria','commercial','partnership',r.id, '/profissional/parcerias','/profissional/parcerias');
 return r.id;
end $$;
create function public.decpro_respond_partnership(p_request uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare r public.provider_partnerships;sender public.provider_profiles;begin
 select * into r from public.provider_partnerships where id=p_request;
 if r.id is null or p_status is null or p_status not in ('accepted','declined','cancelled') or
 (p_status in ('accepted','declined') and not public.decpro_manage_provider(r.partner_id)) or
 (p_status='cancelled' and not (public.decpro_manage_provider(r.provider_id) or (r.status='accepted' and public.decpro_manage_provider(r.partner_id)))) then raise exception 'Partnership response denied' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(least(r.provider_id,r.partner_id)::text||greatest(r.provider_id,r.partner_id)::text,7));
 select * into r from public.provider_partnerships where id=p_request for update;
 if r.status=p_status then return;end if;
 if r.status<>'pending' and not (r.status='accepted' and p_status='cancelled') then raise exception 'Pending partnership required' using errcode='23514';end if;
 update public.provider_partnerships set status=p_status,updated_at=now() where id=r.id;
 if p_status in ('accepted','declined') then
 select * into sender from public.provider_profiles where id=r.provider_id;
 perform public.decpro_notify_provider(sender.id,sender.organization_id,'partnership:'||r.request_key||':'||p_status,case when p_status='accepted' then 'Sua parceria foi aceita' else 'Sua solicitação foi recusada' end,'commercial','partnership',r.id,'/profissional/parcerias','/profissional/parcerias');end if;
end $$;
-- Old callers can request/cancel, never publish unilaterally. No admin bypass.
create or replace function public.decpro_set_partner(p_provider uuid,p_partner uuid,p_remove boolean default false) returns void language plpgsql security definer set search_path='' as $$ declare rid uuid;begin
 if not public.decpro_manage_provider(p_provider) then raise exception 'Provider access denied' using errcode='42501';end if;
 if p_remove then select id into rid from public.provider_partnerships where (provider_id=p_provider and partner_id=p_partner or provider_id=p_partner and partner_id=p_provider) and status in ('pending','accepted');if rid is not null then perform public.decpro_respond_partnership(rid,'cancelled');end if;
 else perform public.decpro_request_partnership(p_provider,p_partner);end if;
end $$;
create function public.decpro_partnerships_page(p_provider uuid,p_bucket text default 'accepted',p_page integer default 1) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if auth.uid() is null or not (public.decpro_manage_provider(p_provider) or public.decpro_visible_provider(p_provider)) then raise exception 'Provider access denied' using errcode='42501';end if;
 if p_bucket not in ('accepted','received','sent') or (p_bucket<>'accepted' and not public.decpro_manage_provider(p_provider)) then raise exception 'Private partnership access denied' using errcode='42501';end if;
 with links as(select r.id,r.status,r.updated_at,case when r.provider_id=p_provider then r.partner_id else r.provider_id end as other from public.provider_partnerships r
 where case p_bucket when 'received' then r.partner_id=p_provider and r.status='pending' when 'sent' then r.provider_id=p_provider and r.status='pending' else (r.provider_id=p_provider or r.partner_id=p_provider) and r.status='accepted' end),
 filtered as(select l.*,p.professional_name,p.company_name,p.category_id,cat.display_name as category_name,p.city,p.state,p.avatar_path,p.public_slug from links l join public.provider_profiles p on p.id=l.other join public.provider_categories cat on cat.id=p.category_id where public.decpro_visible_provider(p.id)),
 page as(select * from filtered order by updated_at desc,id limit 12 offset(greatest(1,least(coalesce(p_page,1),100000))-1)*12)
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(to_jsonb(page)||jsonb_build_object('trust',public.decpro_provider_trust_internal(other)) order by updated_at desc,id) from page),'[]')) into result;return result;
end $$;
create function public.decpro_save_provider_presentation(p_provider uuid,p_data jsonb) returns void language plpgsql security definer set search_path='' as $$ begin
 if not public.decpro_manage_provider(p_provider) and not public.decpro_has_admin_challenge() then raise exception 'Provider access denied' using errcode='42501';end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>8192 or (nullif(trim(p_data->>'commercial_email'),'') is not null and p_data->>'commercial_email' !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then raise exception 'Invalid presentation' using errcode='23514';end if;
 update public.provider_profiles set team_about=nullif(trim(p_data->>'team_about'),''),commercial_email=nullif(trim(p_data->>'commercial_email'),''),public_email=coalesce((p_data->>'public_email')::boolean,false),public_address=nullif(trim(p_data->>'public_address'),''),address_visible=coalesce((p_data->>'address_visible')::boolean,false),website=nullif(trim(p_data->>'website'),'') where id=p_provider;
end $$;
create function public.decpro_provider_presentation(p_provider uuid,p_edit boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare p public.provider_profiles;begin
 select * into p from public.provider_profiles where id=p_provider;
 if auth.uid() is null or p.id is null or not(public.decpro_manage_provider(p.id) or public.decpro_has_admin_challenge() or public.decpro_visible_provider(p.id)) or (p_edit and not(public.decpro_manage_provider(p.id) or public.decpro_has_admin_challenge())) then raise exception 'Provider access denied' using errcode='42501';end if;
 return jsonb_build_object('team_about',p.team_about,'website',p.website,'commercial_email',case when p_edit or p.public_email then p.commercial_email end,'public_address',case when p_edit or p.address_visible then p.public_address end,'public_email',p.public_email,'address_visible',p.address_visible);
end $$;
create function public.decpro_edit_portfolio(p_image uuid,p_caption text,p_move integer default 0,p_cover boolean default false) returns void language plpgsql security definer set search_path='' as $$ declare p public.provider_portfolio;neighbor public.provider_portfolio;begin
 select * into p from public.provider_portfolio where id=p_image;
 if p.id is null or not(public.decpro_manage_provider(p.provider_id) or public.decpro_has_admin_challenge()) then raise exception 'Provider access denied' using errcode='42501';end if;
 if p_move not in (-1,0,1) or length(p_caption)>200 then raise exception 'Invalid portfolio change' using errcode='23514';end if;
 perform 1 from public.provider_profiles where id=p.provider_id for update;
 select * into p from public.provider_portfolio where id=p_image for update;
 if p_move<>0 then
 select * into neighbor from public.provider_portfolio where provider_id=p.provider_id and case when p_move=-1 then position<p.position else position>p.position end order by case when p_move=-1 then -position else position end,id limit 1;
 if neighbor.id is not null then update public.provider_portfolio set position=case when id=p.id then neighbor.position else p.position end where id in(p.id,neighbor.id);end if;end if;
 update public.provider_portfolio set caption=left(p_caption,200) where id=p.id;
 if p_cover then update public.provider_profiles set cover_path=p.image_path where id=p.provider_id;end if;
end $$;
create function public.decpro_portfolio_position() returns trigger language plpgsql security definer set search_path='' as $$ begin
 perform 1 from public.provider_profiles where id=new.provider_id for update;
 new.position=coalesce((select max(position)+1 from public.provider_portfolio where provider_id=new.provider_id),1);return new;
end $$;
create trigger provider_portfolio_position before insert on public.provider_portfolio for each row execute function public.decpro_portfolio_position();
create or replace function public.decpro_remove_provider_image(p_image uuid) returns text language plpgsql security definer set search_path='' as $$ declare p public.provider_portfolio;begin
 select * into p from public.provider_portfolio where id=p_image;
 if p.id is null or not(public.decpro_manage_provider(p.provider_id) or public.decpro_has_admin_challenge()) then raise exception 'Provider access denied' using errcode='42501';end if;
 perform 1 from public.provider_profiles where id=p.provider_id for update;
 update public.provider_profiles set cover_path=null where id=p.provider_id and cover_path=p.image_path;
 delete from public.provider_portfolio where id=p.id;return p.image_path;
end $$;

-- The existing ranking engine, permission-filtered contacts and image pipeline
-- are reused. Professional discovery gets no private provider/account fields.
create function public.decpro_browse_providers(p_provider uuid,p_category text default '',p_city text default '',p_state text default '',p_search text default '',p_page integer default 1) returns jsonb language plpgsql volatile security definer set search_path='' as $$ declare org uuid;result jsonb;begin
 if not public.decpro_manage_provider(p_provider) then raise exception 'Provider access denied' using errcode='42501';end if;
 select organization_id into org from public.provider_profiles where id=p_provider;
 result=public.decpro_rank_providers(p_category,p_city,p_state,p_search,null,null,false,org,null,null,'','recommended',p_page,false);
 return result;
end $$;
create policy provider_professional_read on public.provider_profiles for select to authenticated using(public.decpro_visible_provider(id) and exists(select 1 from public.provider_profiles own where public.decpro_manage_provider(own.id)));
-- Avoid recursive provider RLS in the policy above through a narrow helper.
create function public.decpro_is_professional() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.provider_profiles where public.decpro_manage_provider(id)); $$;
alter policy provider_professional_read on public.provider_profiles using(public.decpro_visible_provider(id) and (select public.decpro_is_professional()));
create policy area_professional_read on public.provider_service_areas for select to authenticated using(public.decpro_visible_provider(provider_id) and (select public.decpro_is_professional()));
create policy portfolio_professional_read on public.provider_portfolio for select to authenticated using(public.decpro_visible_provider(provider_id) and (select public.decpro_is_professional()));

create or replace function public.decpro_client_provider_partner(p_provider uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.decpro_is_client() and exists(select 1 from public.events e join public.provider_profiles own on own.organization_id=e.organization_id where not e.is_draft and e.status<>'cancelado' and public.decpro_planning_client(e.id) and public.decpro_partners(own.id,p_provider));
$$;
-- Rank/filter with only the necessary proof. Response history, performed-event
-- totals and the full public DTO are calculated for the bounded page afterwards.
create function public.decpro_provider_rank_trust(p_provider uuid) returns jsonb language sql stable security definer set search_path='' as $$
 with reviews as(select rating from public.provider_reviews where provider_id=p_provider and status='active' and public.decpro_review_valid(id)),
 verification as(select * from public.provider_verification_requests where provider_id=p_provider order by created_at desc,id desc limit 1)
 select jsonb_build_object('rating',(select round(avg(rating),2) from reviews),'review_count',(select count(*) from reviews),
 'reputation',(select (coalesce(sum(rating),0)+20.0)/(count(*)+5) from reviews),
 'verified',coalesce((select status='verified' and profile_checked and identity_snapshot=public.decpro_provider_identity_snapshot(p_provider) from verification),false));
$$;
revoke all on function public.decpro_provider_rank_trust(uuid) from public,anon,authenticated,service_role;
do $$ declare body text;begin
 select prosrc into body from pg_proc where oid='public.decpro_rank_catalog_providers(text,text,text,text,date,numeric,boolean,uuid,numeric,numeric,text,text,integer,boolean,numeric,boolean)'::regprocedure;
 body=replace(body,'where cat.active and public.decpro_visible_provider(p.id)','where cat.active and public.decpro_visible_provider(p.id) and not public.decpro_manage_provider(p.id)');
 body=replace(body,'exists(select 1 from public.provider_partnerships rel join public.provider_profiles own on own.id=rel.provider_id where own.organization_id=p_organization and rel.partner_id=p.id)','exists(select 1 from public.provider_profiles own where own.organization_id=p_organization and public.decpro_partners(own.id,p.id))');
 body=replace(body,'public.decpro_provider_trust_internal(p.id) as trust','public.decpro_provider_rank_trust(p.id) as trust');
 body=replace(body,'jsonb_agg(to_jsonb(page)-','jsonb_agg((to_jsonb(page)||jsonb_build_object(''trust'',public.decpro_provider_trust_internal(page.id)))-');
 if position('decpro_provider_rank_trust(p.id) as trust' in body)=0 or position('decpro_provider_trust_internal(page.id)' in body)=0 then raise exception 'Catalog proof pagination extension failed';end if;
 execute format('create or replace function public.decpro_rank_catalog_providers(p_category text,p_city text,p_state text,p_search text,p_date date,p_budget numeric,p_only_available boolean,p_organization uuid,p_min numeric,p_max numeric,p_type text,p_sort text,p_page integer,p_favorites boolean,p_rating numeric,p_verified boolean) returns jsonb language plpgsql volatile security definer set search_path='''' as $fn$%s$fn$',body);
 select prosrc into body from pg_proc where oid='public.decpro_notice_access(uuid)'::regprocedure;
 body=replace(body,'when r.source_kind=''message'' then','when r.source_kind=''partnership'' then exists(select 1 from public.provider_partnerships pair where pair.id=r.source_record_id and (public.decpro_manage_provider(pair.provider_id) or public.decpro_manage_provider(pair.partner_id))) when r.source_kind=''message'' then');
 execute format('create or replace function public.decpro_notice_access(p_id uuid) returns boolean language sql stable security definer set search_path='''' as $fn$%s$fn$',body);
 select prosrc into body from pg_proc where oid='public.decpro_provider_storage_access(text,boolean)'::regprocedure;
 body=replace(body,'public.decpro_is_client() and public.decpro_visible_provider(pid)','(public.decpro_is_client() or public.decpro_is_professional()) and public.decpro_visible_provider(pid)');
 execute format('create or replace function public.decpro_provider_storage_access(p_path text,p_write boolean default false) returns boolean language plpgsql stable security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
-- Public anonymous presentation also uses ordered portfolio and accepted partners.
do $$ declare body text;begin
 select prosrc into body from pg_proc where oid='public.decpro_public_profile(text,integer)'::regprocedure;
 body=replace(body,'order by created_at desc,id limit 12','order by position,id limit 12');
 -- Only portfolio uses position; reviews keep their original order.
 body=replace(body,'public.decpro_review_valid(id) order by position,id','public.decpro_review_valid(id) order by created_at desc,id');
 body=replace(body,$text$'areas',coalesce$text$, $text$'presentation',(select jsonb_build_object('team_about',p.team_about,'website',p.website,'commercial_email',case when p.public_email then p.commercial_email end,'public_address',case when p.address_visible then p.public_address end) from public.provider_profiles p where p.id=pid),'partners',coalesce((select jsonb_agg(x) from(select p.id,p.company_name,p.public_slug from public.provider_profiles p where p.public_discovery and public.decpro_visible_provider(p.id) and public.decpro_partners(pid,p.id) order by p.company_name,p.id limit 12) x),'[]'),'areas',coalesce$text$);
 execute format('create or replace function public.decpro_public_profile(p_slug text,p_page integer default 1) returns jsonb language plpgsql volatile security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
do $$ declare f record;begin
 for f in select p.oid::regprocedure signature,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('decpro_save_identity','decpro_partners','decpro_request_partnership','decpro_respond_partnership','decpro_partnerships_page','decpro_save_provider_presentation','decpro_provider_presentation','decpro_edit_portfolio','decpro_portfolio_position','decpro_browse_providers','decpro_is_professional') loop
 execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
 if f.proname not in ('decpro_partners','decpro_portfolio_position') then execute format('grant execute on function %s to authenticated',f.signature);end if;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
