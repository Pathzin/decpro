-- Family invitations: guests in the same group (e.g. "Família Alexandre") share
-- one invitation. Any member's link shows the whole family and each person is
-- answered individually ("Luan não vai"). Companions are no longer offered:
-- extra people are added by the host.
-- Also resets personal (client) invitations to the standard layout, since
-- clients no longer customize the page (custom pages are a Romam team service).
begin;

-- Who is on the invitation opened with this token: the guest and, when grouped, the group.
create or replace function public.decpro_public_family(p_slug text,p_token text) returns jsonb language plpgsql volatile security definer set search_path='' as $$ declare g public.event_guests;eid uuid;begin
 if not public.decpro_public_attempt('read_site',left(coalesce(p_token,''),64)) or not public.decpro_site_access(p_slug,p_token) then return null;end if;
 select event_id into eid from public.event_sites where slug=p_slug;
 select * into g from public.event_guests where event_id=eid and invitation_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and invitation_expires_at>now();
 if g.id is null then return null;end if;
 return jsonb_build_object('group',(select name from public.event_guest_groups where id=g.group_id),
  'members',(select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'name',m.full_name,'rsvp',m.rsvp,'self',m.id=g.id) order by m.id<>g.id,m.created_at,m.full_name),'[]')
   from public.event_guests m where m.event_id=eid and not coalesce(m.join_request,false) and (m.id=g.id or (g.group_id is not null and m.group_id=g.group_id))));
end $$;

-- Answers for the family in one go: {"<guest id>":"confirmed"|"declined", ...}.
create or replace function public.decpro_public_rsvp_family(p_slug text,p_token text,p_answers jsonb) returns jsonb language plpgsql security definer set search_path='' as $$ declare g public.event_guests;m public.event_guests;eid uuid;k text;v text;n integer=0;begin
 if not public.decpro_public_attempt('rsvp',left(coalesce(p_token,''),64)) or not public.decpro_site_access(p_slug,p_token) then return jsonb_build_object('ok',false);end if;
 if p_answers is null or jsonb_typeof(p_answers)<>'object' or (select count(*) from jsonb_object_keys(p_answers)) not between 1 and 50 then return jsonb_build_object('ok',false);end if;
 select event_id into eid from public.event_sites where slug=p_slug;perform 1 from public.events where id=eid for update;
 select * into g from public.event_guests where event_id=eid and invitation_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and invitation_expires_at>now() for update;
 if g.id is null then return jsonb_build_object('ok',false);end if;
 for k,v in select key,value from jsonb_each_text(p_answers) loop
  if v not in ('confirmed','declined') or k!~'^[0-9a-f-]{36}$' then return jsonb_build_object('ok',false);end if;
  select * into m from public.event_guests where id=k::uuid and event_id=eid and not coalesce(join_request,false) and (id=g.id or (g.group_id is not null and group_id=g.group_id)) for update;
  if m.id is null then return jsonb_build_object('ok',false);end if;
  if m.rsvp=v and m.companions=0 then continue;end if;
  -- Same seat rule as the single RSVP: free the table when it no longer fits; never reserve seats.
  update public.event_guests set rsvp=v,companions=0,
   table_id=case when v='confirmed' and table_id is not null and (select coalesce(sum(1+companions),0) from public.event_guests where table_id=m.table_id and id<>m.id and rsvp<>'declined')+1>(select capacity from public.event_tables where id=m.table_id) then null else table_id end,
   public_responded_at=now(),updated_at=now() where id=m.id;
  n=n+1;
 end loop;
 if n>0 then perform public.decpro_planning_audit(eid,'public_rsvp_received',null,jsonb_build_object('family',true,'answers',n));end if;
 return jsonb_build_object('ok',true);
end $$;

revoke all on function public.decpro_public_family(text,text),public.decpro_public_rsvp_family(text,text,jsonb) from public;
grant execute on function public.decpro_public_family(text,text),public.decpro_public_rsvp_family(text,text,jsonb) to anon,authenticated;

-- Personal invitations go back to the standard page (texts stay stored, just not shown).
update public.event_sites s set sections=array['rsvp','countdown','venue','gifts'],template='classic',accent='#536349',background='#fffdf8',cover_path=null,updated_at=now()
 from public.events e where e.id=s.event_id and e.organization_id=public.decpro_personal_organization()
 and (s.sections<>array['rsvp','countdown','venue','gifts'] or s.template<>'classic' or s.accent<>'#536349' or s.background<>'#fffdf8' or s.cover_path is not null);

notify pgrst,'reload schema';
commit;
