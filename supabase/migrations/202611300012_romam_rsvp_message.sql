-- The guest can leave an optional message for the host (why they cannot come,
-- or a note). It replaces the dietary question on the invitation page; the
-- dietary column stays for hosts who already use it.
begin;

alter table public.event_guests add column if not exists guest_message text check(guest_message is null or length(guest_message)<=500);

create or replace function public.decpro_public_rsvp_message(p_slug text,p_token text,p_message text) returns jsonb language plpgsql security definer set search_path='' as $$ declare g public.event_guests;begin
 if not public.decpro_public_attempt('rsvp',left(coalesce(p_token,''),64)) or not public.decpro_site_access(p_slug,p_token) then return jsonb_build_object('ok',false);end if;
 if length(coalesce(p_message,''))>500 then return jsonb_build_object('ok',false);end if;
 select g2.* into g from public.event_guests g2 join public.event_sites s on s.event_id=g2.event_id where s.slug=p_slug and g2.invitation_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and g2.invitation_expires_at>now() for update of g2;
 if g.id is null then return jsonb_build_object('ok',false);end if;
 update public.event_guests set guest_message=nullif(trim(p_message),'') where id=g.id;
 return jsonb_build_object('ok',true);
end $$;

-- The invitation returns the guest's own message so the form shows it again.
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_guest_invitation_dto(text,text)'::regprocedure;
 if original ~ '''message''' then return;end if;
 body=regexp_replace(original,'''dietary''\s*,\s*case\s+when\s+g\.dietary_editable\s+then\s+g\.dietary\s+end\s*\)','''dietary'',case when g.dietary_editable then g.dietary end,''message'',g.guest_message)');
 if body=original then raise exception 'Invitation DTO patch failed';end if;
 execute format('create or replace function public.decpro_guest_invitation_dto(p_slug text,p_token text) returns jsonb language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;

revoke all on function public.decpro_public_rsvp_message(text,text,text) from public;
grant execute on function public.decpro_public_rsvp_message(text,text,text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
