-- Atomic cross-instance limiter for the existing administrative second factor.
begin;
create table public.decpro_admin_challenge_attempts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 attempts integer not null check(attempts between 1 and 5),
 window_started_at timestamptz not null
);
alter table public.decpro_admin_challenge_attempts enable row level security;
revoke all on public.decpro_admin_challenge_attempts from public,anon,authenticated;
create function public.decpro_take_admin_attempt() returns boolean language plpgsql security definer set search_path='' as $$
declare accepted boolean; begin
 if auth.uid() is null or not exists(select 1 from public.platform_admins where user_id=auth.uid()) then return false; end if;
 insert into public.decpro_admin_challenge_attempts as a values(auth.uid(),1,clock_timestamp())
 on conflict(user_id) do update set
 attempts=case when a.window_started_at <= clock_timestamp()-interval '15 minutes' then 1 else a.attempts+1 end,
 window_started_at=case when a.window_started_at <= clock_timestamp()-interval '15 minutes' then clock_timestamp() else a.window_started_at end
 where a.attempts<5 or a.window_started_at <= clock_timestamp()-interval '15 minutes'
 returning true into accepted;
 return coalesce(accepted,false);
end $$;
revoke all on function public.decpro_take_admin_attempt() from public,anon;
grant execute on function public.decpro_take_admin_attempt() to authenticated;
commit;
