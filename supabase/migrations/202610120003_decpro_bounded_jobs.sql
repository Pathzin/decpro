-- 7E: bounded, resumable owner-only job; schedule is configured separately.
begin;
create table decpro_private.planning_job_state (
 singleton boolean primary key default true check(singleton),after_id uuid,last_success_at timestamptz,
 processed integer not null default 0,cycles bigint not null default 0
);
alter table decpro_private.planning_job_state enable row level security;
revoke all on decpro_private.planning_job_state from public,anon,authenticated,service_role;
insert into decpro_private.planning_job_state(singleton) values(true);
create function public.decpro_planning_job_batch(p_limit integer default 25) returns jsonb language plpgsql security definer set search_path='' as $$
declare state decpro_private.planning_job_state;batch jsonb;cursor_id uuid;begin
 if not pg_try_advisory_xact_lock(hashtextextended('decpro-planning-scheduler',0)) then return jsonb_build_object('skipped',true);end if;
 select * into state from decpro_private.planning_job_state where singleton for update;
 batch=public.decpro_run_all_planning_automations(greatest(1,least(coalesce(p_limit,25),100)),state.after_id);
 cursor_id=nullif(batch->>'next_after','')::uuid;
 update decpro_private.planning_job_state set after_id=cursor_id,last_success_at=now(),processed=(batch->>'processed')::integer,cycles=cycles+case when cursor_id is null then 1 else 0 end where singleton;
 return batch;
end $$;
create function public.decpro_admin_job_health() returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
 perform public.decpro_assert_platform_admin();
 return (select jsonb_build_object('last_success_at',last_success_at,'processed',processed,'cycles',cycles,'continuation_pending',after_id is not null) from decpro_private.planning_job_state where singleton);
end $$;
revoke all on function public.decpro_planning_job_batch(integer) from public,anon,authenticated,service_role;
revoke all on function public.decpro_admin_job_health() from public,anon;
grant execute on function public.decpro_admin_job_health() to authenticated;
notify pgrst,'reload schema';
commit;
