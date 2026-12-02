begin;
-- Retain invite expiry cleanup and the existing owner-only execution ACL.
create or replace function public.decpro_technical_retention(p_limit integer default 1000) returns jsonb language plpgsql security definer set search_path='' as $$
declare expired integer;bounded integer=greatest(1,least(coalesce(p_limit,1000),10000));begin
 with stale as(select id from public.event_guests where invitation_hash is not null and invitation_expires_at<now() order by invitation_expires_at,id limit bounded for update skip locked)
 update public.event_guests g set invitation_hash=null,invitation_expires_at=null from stale s where g.id=s.id;get diagnostics expired=row_count;
 return jsonb_build_object('expired_invites_revoked',expired);
end $$;
do $$ declare f record;begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where (n.nspname='public' and (starts_with(p.proname,'decpro_assist_') or p.proname='decpro_take_assist_turn'))
 or (n.nspname='decpro_private' and (starts_with(p.proname,'enabled_original_decpro_assist_') or p.proname='enabled_original_decpro_take_assist_turn'))
 loop execute format('drop function %s',f.signature);end loop;
end $$;
drop table decpro_private.assist_usage;
notify pgrst,'reload schema';
commit;
