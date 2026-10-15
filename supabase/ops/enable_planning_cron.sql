-- MANUAL configuration, separate from migrations. Run only in the intended
-- staging/production database as its SQL owner after enabling Supabase Cron.
-- This repository does not enable the extension or run this SQL remotely.
begin;
do $$ begin
 if not exists(select 1 from pg_extension where extname='pg_cron') then raise exception 'Enable Supabase Cron in this project first';end if;
end $$;
-- Names are stable: schedule() updates the same named job, rather than cloning it.
select cron.schedule('decpro-planning-batch','*/2 * * * *',$job$
 begin;
 set local statement_timeout='45s';
 select public.decpro_planning_job_batch(25);
 commit;
$job$);
select cron.schedule('decpro-technical-retention','19 4 * * *',$job$
 begin;
 set local statement_timeout='45s';
 select public.decpro_technical_retention(1000);
 commit;
$job$);
commit;
