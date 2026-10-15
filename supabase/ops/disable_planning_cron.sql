-- MANUAL: disables only the two named DecPro jobs; no business records removed.
select cron.unschedule(jobid) from cron.job where jobname in ('decpro-planning-batch','decpro-technical-retention');
