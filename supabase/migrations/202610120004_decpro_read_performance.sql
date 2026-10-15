-- 7C: authorize the event once for staff/client aggregates; retain per-row
-- assignment checks for related providers. Never widen event membership.
begin;
do $$ declare original text;body text;begin
 select prosrc into original from pg_proc where oid='public.decpro_planning_summary(uuid)'::regprocedure;
 body=replace(original,'declare result jsonb;begin','declare result jsonb;staff boolean;client boolean;begin');
 if body=original then raise exception 'Planning summary declaration mismatch';end if;
 body=replace(body,'with t as(select','staff=public.decpro_planning_staff(p_event);client=public.decpro_planning_client(p_event); with t as(select');
 body=replace(body,'public.decpro_planning_task_access(id)','(staff or (client and visibility<>''internal'') or (not staff and not client and public.decpro_planning_task_access(id)))');
 execute format('create or replace function public.decpro_planning_summary(p_event uuid) returns jsonb language plpgsql stable security definer set search_path='''' as $fn$%s$fn$',body);
 select prosrc into original from pg_proc where oid='public.decpro_planning_page(uuid,text,integer,text,text)'::regprocedure;
 body=replace(original,'org uuid;begin','org uuid;staff boolean;client boolean;begin');
 if body=original then raise exception 'Planning page declaration mismatch';end if;
 body=replace(body,'if p_kind in (''checklist''','staff=public.decpro_planning_staff(p_event);client=public.decpro_planning_client(p_event); if p_kind in (''checklist''');
 body=replace(body,'public.decpro_planning_task_access(id)','(staff or (client and visibility<>''internal'') or (not staff and not client and public.decpro_planning_task_access(id)))');
 execute format('create or replace function public.decpro_planning_page(p_event uuid,p_kind text default ''checklist'',p_page integer default 1,p_search text default '''',p_status text default '''') returns jsonb language plpgsql stable security definer set search_path='''' as $fn$%s$fn$',body);
end $$;
notify pgrst,'reload schema';
commit;
