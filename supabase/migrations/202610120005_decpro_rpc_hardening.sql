-- Internal quota/relationship helpers must not become standalone REST tools.
-- Preserve existing guarded site/profile/RSVP and planning RPCs in place.
begin;
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_public_attempt(text,text)'::regprocedure;
 body=replace(original,' -- Bounded 256 shards per kind;',
 ' if p_kind is null or p_kind not in (''read_site'',''invite'',''rsvp'',''read_profile'',''read_region'') or length(coalesce(p_token,''''))>210 then return false;end if;
 -- Bounded 256 shards per kind;');
 if body=original then raise exception 'Public quota kind boundary extension failed';end if;
 execute format('create or replace function public.decpro_public_attempt(p_kind text,p_token text) returns boolean language plpgsql security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
revoke all on function public.decpro_public_attempt(text,text) from public,anon,authenticated,service_role;
revoke all on function public.decpro_planning_related(uuid,uuid) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
