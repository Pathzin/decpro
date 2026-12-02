-- One link per party. The host shares a single address (WhatsApp group, a
-- professional, one by one). A guest proves who they are with their name plus
-- the last 4 digits of the phone the host registered: when both match exactly
-- one approved guest, Romam issues that guest's personal invitation (the same
-- RSVP and gift-list access as an individual link). Any mismatch answers the
-- same "not found", so the page never reveals who is on the list. Guests
-- without a registered phone, or not on the list, send a join request the host
-- approves (merged into the matching guest when the name already exists) or
-- refuses. invitation_source shows the host how each invitation was opened.
begin;

alter table public.event_sites add column share_code text unique default substr(replace(gen_random_uuid()::text,'-',''),1,12) check(share_code ~ '^[0-9a-f]{12}$');
alter table public.event_guests add column join_request boolean not null default false,
 add column invitation_source text check(invitation_source in ('individual','party_link'));

-- Failed lookups per typed name: 5 misses lock that name for an hour on this link
-- (4 digits would otherwise be guessable within the general rate limit).
create table decpro_private.share_lookup_failures(site_id uuid not null references public.event_sites(id) on delete cascade,name_key text not null,failures integer not null default 0,window_started_at timestamptz not null default now(),primary key(site_id,name_key));
revoke all on decpro_private.share_lookup_failures from public,anon,authenticated;

create function decpro_private.name_tokens(p text) returns text[] language sql immutable set search_path='' as $$
 select coalesce(array_agg(t order by t),'{}') from unnest(regexp_split_to_array(trim(regexp_replace(lower(translate(coalesce(p,''),'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ','AAAAAEEEEIIIIOOOOOUUUUCNaaaaaeeeeiiiiooooouuuucn')),'[^a-z0-9]+',' ','g')),' ')) t where t<>'' and t not in ('de','da','do','das','dos','e');
$$;

-- Published invitation pages that accept answers.
create function decpro_private.shared_site(p_code text) returns public.event_sites language sql stable security definer set search_path='' as $$
 select s.* from public.event_sites s where p_code ~ '^[0-9a-f]{12}$' and s.share_code=p_code and s.status='published' and 'rsvp'=any(s.sections);
$$;

create function public.decpro_public_share_event(p_code text) returns jsonb language plpgsql stable security definer set search_path='' as $$ declare s public.event_sites;result jsonb;begin
 if not public.decpro_public_attempt('read_site',left(coalesce(p_code,''),12)) then return null;end if;
 s=decpro_private.shared_site(p_code);if s.id is null then return null;end if;
 select jsonb_build_object('slug',s.slug,'title',s.title,'accent',s.accent,'background',s.background,'date',e.event_date,'venue',nullif(e.venue,'A definir'),'city',e.city,'state',e.state) into result from public.events e where e.id=s.event_id;
 return result;
end $$;

create function public.decpro_public_share_lookup(p_code text,p_name text,p_digits text) returns jsonb language plpgsql security definer set search_path='' as $$ declare s public.event_sites;wanted text[];hits uuid[];g public.event_guests;token text;f decpro_private.share_lookup_failures;begin
 -- Spread per typed name so one busy party does not share a single bucket.
 if not public.decpro_public_attempt('rsvp',left(coalesce(p_code,''),12)||lower(left(coalesce(p_name,''),60))) then return jsonb_build_object('status','limited');end if;
 s=decpro_private.shared_site(p_code);if s.id is null then return jsonb_build_object('status','closed');end if;
 wanted=decpro_private.name_tokens(left(p_name,200));
 if cardinality(wanted)=0 or coalesce(p_digits,'')!~'^[0-9]{4}$' then return jsonb_build_object('status','not_found');end if;
 select * into f from decpro_private.share_lookup_failures where site_id=s.id and name_key=array_to_string(wanted,' ');
 if f.failures>=5 and f.window_started_at>now()-interval '1 hour' then return jsonb_build_object('status','locked');end if;
 -- Every typed word must be in the guest's name; one-word input only matches one-word names.
 select array_agg(x.id) into hits from public.event_guests x where x.event_id=s.event_id and not x.join_request
  and wanted<@decpro_private.name_tokens(x.full_name) and (cardinality(wanted)>=2 or cardinality(decpro_private.name_tokens(x.full_name))=1)
  and right(regexp_replace(coalesce(x.phone,''),'[^0-9]','','g'),4)=p_digits;
 if coalesce(cardinality(hits),0)=0 then
  insert into decpro_private.share_lookup_failures as x(site_id,name_key,failures) values(s.id,array_to_string(wanted,' '),1)
  on conflict(site_id,name_key) do update set failures=case when x.window_started_at<=now()-interval '1 hour' then 1 else x.failures+1 end,window_started_at=case when x.window_started_at<=now()-interval '1 hour' then now() else x.window_started_at end;
  return jsonb_build_object('status','not_found');
 end if;
 if cardinality(hits)>1 then return jsonb_build_object('status','ambiguous');end if;
 select * into g from public.event_guests where id=hits[1] for update;
 token=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 update public.event_guests set max_companions=greatest(max_companions,companions),dietary_editable=true,invitation_hash=encode(sha256(convert_to(token,'UTF8')),'hex'),invitation_expires_at=now()+interval '180 days',invitation_source='party_link' where id=g.id;
 delete from decpro_private.share_lookup_failures where site_id=s.id and name_key=array_to_string(wanted,' ');
 return jsonb_build_object('status','found','slug',s.slug,'token',token);
end $$;

create function public.decpro_public_share_join(p_code text,p_name text,p_phone text,p_companions integer,p_response text) returns jsonb language plpgsql security definer set search_path='' as $$ declare s public.event_sites;e public.events;name text=trim(regexp_replace(coalesce(p_name,''),'\s+',' ','g'));existing uuid;begin
 if not public.decpro_public_attempt('rsvp',left(coalesce(p_code,''),12)||lower(left(coalesce(p_name,''),60))) then return jsonb_build_object('ok',false,'reason','limited');end if;
 s=decpro_private.shared_site(p_code);if s.id is null then return jsonb_build_object('ok',false,'reason','closed');end if;
 if cardinality(decpro_private.name_tokens(name))<2 or length(name)>200 or coalesce(length(p_phone),0)>30 or p_companions is null or p_companions not between 0 and 10 or p_response not in ('confirmed','declined') then return jsonb_build_object('ok',false,'reason','invalid');end if;
 select * into e from public.events where id=s.event_id for update;
 select id into existing from public.event_guests where event_id=e.id and join_request and decpro_private.name_tokens(full_name)=decpro_private.name_tokens(name);
 if existing is not null then
  update public.event_guests set phone=nullif(trim(p_phone),''),companions=p_companions,rsvp=p_response where id=existing;
 else
  if (select count(*) from public.event_guests where event_id=e.id and join_request)>=100 then return jsonb_build_object('ok',false,'reason','full');end if;
  insert into public.event_guests(organization_id,event_id,full_name,phone,companions,rsvp,join_request,notes) values(e.organization_id,e.id,name,nullif(trim(p_phone),''),p_companions,p_response,true,'Pediu para entrar pelo link do convite');
 end if;
 return jsonb_build_object('ok',true);
end $$;

-- The host approves (the guest joins the list) or refuses (the request is removed).
create function public.decpro_guest_join_decision(p_guest uuid,p_approve boolean) returns void language plpgsql security definer set search_path='' as $$ declare g public.event_guests;existing uuid;begin
 select * into g from public.event_guests where id=p_guest for update;
 if g.id is null or not public.decpro_planning_event_access(g.event_id,true) then raise exception 'Guest manager required' using errcode='42501';end if;
 if not g.join_request then return;end if;
 if not p_approve then delete from public.event_guests where id=g.id;return;end if;
 -- Same name already on the list (typically registered without a phone): merge the answer into it.
 select id into existing from public.event_guests where event_id=g.event_id and not join_request and id<>g.id and decpro_private.name_tokens(full_name)=decpro_private.name_tokens(g.full_name) order by created_at limit 1;
 if existing is null then update public.event_guests set join_request=false where id=g.id;return;end if;
 update public.event_guests set rsvp=g.rsvp,companions=g.companions,phone=coalesce(phone,g.phone) where id=existing;
 delete from public.event_guests where id=g.id;
end $$;

-- Individual links record their origin too.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_create_guest_invitation(uuid,integer,boolean,boolean)'::regprocedure;
 body=regexp_replace(original,'invitation_expires_at\s*=\s*case\s+when\s+not\s+p_revoke\s+then\s+now\(\)\s*\+\s*interval\s+''180 days''\s+end\s+where\s+id\s*=\s*g\.id\s*;','invitation_expires_at=case when not p_revoke then now()+interval ''180 days'' end,invitation_source=case when not p_revoke then ''individual'' end where id=g.id;');
 if body=original then raise exception 'Invitation source patch failed';end if;
 execute format('create or replace function public.decpro_create_guest_invitation(p_guest uuid,p_companions integer,p_dietary boolean,p_revoke boolean default false) returns text language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;

revoke all on function decpro_private.name_tokens(text),decpro_private.shared_site(text) from public,anon,authenticated;
revoke all on function public.decpro_public_share_event(text),public.decpro_public_share_lookup(text,text,text),public.decpro_public_share_join(text,text,text,integer,text),public.decpro_guest_join_decision(uuid,boolean) from public,anon,authenticated;
grant execute on function public.decpro_public_share_event(text),public.decpro_public_share_lookup(text,text,text),public.decpro_public_share_join(text,text,text,integer,text) to anon,authenticated;
grant execute on function public.decpro_guest_join_decision(uuid,boolean) to authenticated;
notify pgrst,'reload schema';
commit;
