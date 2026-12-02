-- Gift registry for event sites.
-- Hosts (site managers) add gifts with an optional photo, store link, price and
-- quantity. Only invited guests (valid individual invitation link) can reserve
-- a gift; a reserved unit becomes unavailable to everyone else. Reservations
-- live in decpro_private, readable by no client role: hosts see how many units
-- are taken, never who took them. No audit row is written for reservations so
-- timing cannot be correlated with a guest either.
begin;

alter table public.event_sites drop constraint if exists event_sites_sections_check;
alter table public.event_sites add constraint event_sites_sections_check
 check(sections<@array['story','countdown','venue','schedule','dress_code','gallery','rsvp','faq','gifts']);

create table public.event_gifts(
 id uuid primary key default gen_random_uuid(),
 site_id uuid not null references public.event_sites(id) on delete cascade,
 title text not null check(length(trim(title)) between 1 and 160),
 description text check(length(description)<=600),
 store_url text check(store_url is null or (store_url~'^https://[^[:space:]<>"]+$' and length(store_url)<=600)),
 image_path text check(image_path is null or image_path~'^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.optimized\.webp$'),
 price numeric(12,2) check(price is null or price between 0 and 1000000),
 quantity integer not null default 1 check(quantity between 1 and 50),
 position integer not null default 0 check(position between 0 and 10000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index event_gifts_site_order on public.event_gifts(site_id,position,created_at);
alter table public.event_gifts enable row level security;
revoke all on public.event_gifts from public,anon,authenticated;
grant select on public.event_gifts to authenticated;
create policy gift_manager_read on public.event_gifts for select to authenticated
 using(exists(select 1 from public.event_sites s where s.id=site_id and public.decpro_planning_event_access(s.event_id,true)));
create trigger gift_quota before insert or update or delete on public.event_gifts for each statement execute function public.decpro_limit_write();

create table decpro_private.event_gift_reservations(
 gift_id uuid not null references public.event_gifts(id) on delete cascade,
 guest_id uuid not null references public.event_guests(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(gift_id,guest_id)
);
alter table decpro_private.event_gift_reservations enable row level security;
revoke all on decpro_private.event_gift_reservations from public,anon,authenticated,service_role;

-- Host view: items with the number of reserved units, never the guests.
create function public.decpro_event_gifts_manage(p_event uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare result jsonb;begin
 if not public.decpro_planning_event_access(p_event,true) then raise exception 'Site manager required' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'title',g.title,'description',g.description,'store_url',g.store_url,'image',split_part(g.image_path,'/',3),'image_path',g.image_path,'price',g.price,'quantity',g.quantity,'position',g.position,
  'reserved',(select count(*) from decpro_private.event_gift_reservations r where r.gift_id=g.id)) order by g.position,g.created_at),'[]') into result
 from public.event_gifts g join public.event_sites s on s.id=g.site_id where s.event_id=p_event;
 return result;
end $$;

-- Creates (p_id null) or updates a gift. p_data.image_path replaces the photo;
-- p_data.remove_image removes it. Returns the id and any replaced image path so
-- the caller can delete the storage objects.
create function public.decpro_save_event_gift(p_event uuid,p_id uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$ declare s public.event_sites;old_image text;new_image text;result uuid;begin
 if not public.decpro_planning_event_access(p_event,true) then raise exception 'Site manager required' using errcode='42501';end if;
 select * into s from public.event_sites where event_id=p_event for update;
 if s.id is null then raise exception 'Site required' using errcode='23514';end if;
 if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>4000 then raise exception 'Invalid gift' using errcode='23514';end if;
 new_image=nullif(p_data->>'image_path','');
 if new_image is not null and new_image not like s.organization_id::text||'/'||s.id::text||'/%' then raise exception 'Foreign image' using errcode='42501';end if;
 if p_id is null then
  if (select count(*) from public.event_gifts where site_id=s.id)>=200 then raise exception 'Gift limit reached' using errcode='23514';end if;
  insert into public.event_gifts(site_id,title,description,store_url,image_path,price,quantity,position)
  values(s.id,trim(p_data->>'title'),nullif(trim(p_data->>'description'),''),nullif(trim(p_data->>'store_url'),''),new_image,nullif(p_data->>'price','')::numeric,coalesce(nullif(p_data->>'quantity','')::integer,1),coalesce(nullif(p_data->>'position','')::integer,0))
  returning id into result;
 else
  select image_path into old_image from public.event_gifts where id=p_id and site_id=s.id for update;
  if not found then raise exception 'Foreign gift' using errcode='42501';end if;
  -- Quantity never drops below the units guests already reserved.
  if coalesce(nullif(p_data->>'quantity','')::integer,1)<(select count(*) from decpro_private.event_gift_reservations where gift_id=p_id) then raise exception 'Quantity below reservations' using errcode='23514';end if;
  update public.event_gifts set title=trim(p_data->>'title'),description=nullif(trim(p_data->>'description'),''),store_url=nullif(trim(p_data->>'store_url'),''),
   image_path=case when new_image is not null then new_image when coalesce((p_data->>'remove_image')::boolean,false) then null else image_path end,
   price=nullif(p_data->>'price','')::numeric,quantity=coalesce(nullif(p_data->>'quantity','')::integer,1),position=coalesce(nullif(p_data->>'position','')::integer,position),updated_at=now()
  where id=p_id returning id into result;
  if not (new_image is not null or coalesce((p_data->>'remove_image')::boolean,false)) then old_image=null;end if;
 end if;
 perform public.decpro_planning_audit(p_event,'gift_saved');
 return jsonb_build_object('id',result,'removed_image',old_image);
end $$;

create function public.decpro_delete_event_gift(p_event uuid,p_id uuid) returns text language plpgsql security definer set search_path='' as $$ declare removed text;begin
 if not public.decpro_planning_event_access(p_event,true) then raise exception 'Site manager required' using errcode='42501';end if;
 delete from public.event_gifts g using public.event_sites s where g.id=p_id and s.id=g.site_id and s.event_id=p_event returning g.image_path into removed;
 if not found then raise exception 'Foreign gift' using errcode='42501';end if;
 perform public.decpro_planning_audit(p_event,'gift_deleted');
 return removed;
end $$;

create function public.decpro_site_guest(p_event uuid,p_token text) returns uuid language sql stable security definer set search_path='' as $$
 select id from public.event_guests where p_token~'^[0-9a-f]{64}$' and event_id=p_event and invitation_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and invitation_expires_at>now();
$$;

-- Guest view: availability and the caller's own reservations only.
create function public.decpro_public_gifts(p_slug text,p_token text default null) returns jsonb language plpgsql volatile security definer set search_path='' as $$ declare s public.event_sites;guest uuid;result jsonb;begin
 if length(coalesce(p_slug,''))>80 or not public.decpro_public_attempt('read_site',left(coalesce(p_slug,''),80)) then return null;end if;
 select * into s from public.event_sites where slug=p_slug;
 if s.id is null or not ('gifts'=any(s.sections)) or not public.decpro_site_access(p_slug,p_token) then return null;end if;
 guest=public.decpro_site_guest(s.event_id,coalesce(p_token,''));
 select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'title',g.title,'description',g.description,'store_url',g.store_url,'image',split_part(g.image_path,'/',3),'price',g.price,'quantity',g.quantity,
  'available',greatest(0,g.quantity-(select count(*) from decpro_private.event_gift_reservations r where r.gift_id=g.id)),
  'mine',guest is not null and exists(select 1 from decpro_private.event_gift_reservations r where r.gift_id=g.id and r.guest_id=guest)) order by g.position,g.created_at),'[]') into result
 from public.event_gifts g where g.site_id=s.id;
 return jsonb_build_object('invited',guest is not null,'items',result);
end $$;

create function public.decpro_public_reserve_gift(p_slug text,p_token text,p_gift uuid,p_reserve boolean) returns jsonb language plpgsql security definer set search_path='' as $$ declare s public.event_sites;guest uuid;total integer;begin
 if not public.decpro_public_attempt('rsvp',left(coalesce(p_token,''),64)) then return jsonb_build_object('ok',false,'reason','limit');end if;
 select * into s from public.event_sites where slug=p_slug;
 if s.id is null or p_reserve is null or not ('gifts'=any(s.sections)) or not public.decpro_site_access(p_slug,p_token) then return jsonb_build_object('ok',false,'reason','closed');end if;
 guest=public.decpro_site_guest(s.event_id,coalesce(p_token,''));
 if guest is null then return jsonb_build_object('ok',false,'reason','invitation');end if;
 select quantity into total from public.event_gifts where id=p_gift and site_id=s.id for update;
 if total is null then return jsonb_build_object('ok',false,'reason','closed');end if;
 if not p_reserve then
  delete from decpro_private.event_gift_reservations where gift_id=p_gift and guest_id=guest;
  return jsonb_build_object('ok',true);
 end if;
 if exists(select 1 from decpro_private.event_gift_reservations where gift_id=p_gift and guest_id=guest) then return jsonb_build_object('ok',true);end if;
 if (select count(*) from decpro_private.event_gift_reservations where gift_id=p_gift)>=total then return jsonb_build_object('ok',false,'reason','unavailable');end if;
 insert into decpro_private.event_gift_reservations(gift_id,guest_id) values(p_gift,guest);
 return jsonb_build_object('ok',true);
end $$;

-- Gift photos share the site bucket and image route with cover and gallery.
create or replace function public.decpro_site_asset_read(p_path text) returns boolean language plpgsql stable security definer set search_path='' as $$ declare h jsonb;begin
 if public.decpro_site_asset_write(p_path) then return true;end if;
 h=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb;
 return exists(select 1 from public.event_sites s where (s.cover_path=p_path or p_path=any(s.gallery_paths) or replace(s.cover_path,'.optimized.webp','.thumb.webp')=p_path or replace(p_path,'.thumb.webp','.optimized.webp')=any(s.gallery_paths)
   or exists(select 1 from public.event_gifts g where g.site_id=s.id and 'gifts'=any(s.sections) and (g.image_path=p_path or replace(g.image_path,'.optimized.webp','.thumb.webp')=p_path)))
  and public.decpro_site_access(s.slug,h->>'x-decpro-invite') and (s.privacy='public' or s.slug=h->>'x-decpro-site'));
end $$;
create or replace function public.decpro_site_image_path(p_slug text,p_asset text,p_token text default null,p_preview boolean default false) returns text language sql stable security definer set search_path='' as $$
 select path from public.event_sites s cross join lateral unnest(array_prepend(s.cover_path,s.gallery_paths)||coalesce(array(select g.image_path from public.event_gifts g where g.site_id=s.id and g.image_path is not null and ('gifts'=any(s.sections) or p_preview)),'{}')) path
 where s.slug=p_slug and split_part(path,'/',3)=p_asset and (public.decpro_site_access(s.slug,p_token) or (p_preview and public.decpro_planning_event_access(s.event_id,true))) limit 1;
$$;

revoke all on function public.decpro_event_gifts_manage(uuid),public.decpro_save_event_gift(uuid,uuid,jsonb),public.decpro_delete_event_gift(uuid,uuid),public.decpro_site_guest(uuid,text),public.decpro_public_gifts(text,text),public.decpro_public_reserve_gift(text,text,uuid,boolean) from public,anon,authenticated;
grant execute on function public.decpro_event_gifts_manage(uuid),public.decpro_save_event_gift(uuid,uuid,jsonb),public.decpro_delete_event_gift(uuid,uuid) to authenticated;
grant execute on function public.decpro_public_gifts(text,text),public.decpro_public_reserve_gift(text,text,uuid,boolean) to anon,authenticated;
notify pgrst,'reload schema';
commit;
