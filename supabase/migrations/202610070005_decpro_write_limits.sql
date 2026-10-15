-- Bound expensive authenticated work across all Next.js instances.
begin;
create table public.decpro_operation_attempts (
 user_id uuid not null references auth.users(id) on delete cascade,
 action text not null check(action in ('upload','supplier_request')),
 attempts integer not null check(attempts>0),window_started_at timestamptz not null,
 primary key(user_id,action)
);
alter table public.decpro_operation_attempts enable row level security;
revoke all on public.decpro_operation_attempts from public,anon,authenticated;
create function public.decpro_take_operation_attempt(p_action text) returns boolean language plpgsql security definer set search_path='' as $$
declare accepted boolean; maximum integer; begin
 if p_action not in ('upload','supplier_request') then return false; end if;
 if auth.uid() is null or not exists(select 1 from public.organization_members m join public.organizations o on o.id=m.organization_id where m.user_id=auth.uid() and o.status='active') then return false; end if;
 maximum=case when p_action='upload' then 60 else 120 end;
 insert into public.decpro_operation_attempts as a values(auth.uid(),p_action,1,clock_timestamp())
 on conflict(user_id,action) do update set
 attempts=case when a.window_started_at<=clock_timestamp()-interval '10 minutes' then 1 else a.attempts+1 end,
 window_started_at=case when a.window_started_at<=clock_timestamp()-interval '10 minutes' then clock_timestamp() else a.window_started_at end
 where a.attempts<maximum or a.window_started_at<=clock_timestamp()-interval '10 minutes'
 returning true into accepted;
 return coalesce(accepted,false);
end $$;
revoke all on function public.decpro_take_operation_attempt(text) from public,anon;
grant execute on function public.decpro_take_operation_attempt(text) to authenticated;
commit;
