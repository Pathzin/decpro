-- Owner decision (03/12/2026): a team member with role 'member' does not see the
-- company's finances, company settings or team management. Owners and admins keep
-- everything. Enforced in the database; the panel hides the same entries.
begin;

-- Present in production with default 'member'; local test databases built only
-- from migrations lack it, and their single founding user is the owner.
alter table public.organization_members add column if not exists role text not null default 'owner';

-- Admin-created companies inserted their first user with the default role.
do $$ declare f record;body text;patched integer=0;begin
 -- The body may sit behind account wrappers (decpro_private.*); patch whichever holds it.
 for f in select p.oid,pg_get_functiondef(p.oid) def from pg_proc p where p.proname like '%decpro_admin_create_company'
  and position('organization_members(organization_id,user_id) values(org_id,p_user_id);' in pg_get_functiondef(p.oid))>0 loop
  body=replace(f.def,'insert into public.organization_members(organization_id,user_id) values(org_id,p_user_id);','insert into public.organization_members(organization_id,user_id,role) values(org_id,p_user_id,''owner'');');
  execute body;patched=patched+1;
 end loop;
 if patched=0 and not exists(select 1 from pg_proc where proname like '%decpro_admin_create_company' and position('''owner''' in prosrc)>0) then raise exception 'Admin company owner patch failed';end if;
end $$;
-- Companies left without any owner or admin: the oldest member becomes owner
-- (created_at exists in production; databases built from migrations lack it).
update public.organization_members m set role='owner'
where m.role='member' and not exists(select 1 from public.organization_members o where o.organization_id=m.organization_id and o.role<>'member')
 and m.user_id=(select x.user_id from public.organization_members x where x.organization_id=m.organization_id order by to_jsonb(x)->>'created_at' nulls last,x.user_id limit 1);

-- Operates the organization and is not a plain member.
create or replace function public.decpro_org_manager(p_org uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select public.decpro_can_operate(p_org) and not exists(select 1 from public.organization_members m where m.organization_id=p_org and m.user_id=auth.uid() and m.role='member');
$$;
-- A plain member of this organization (the only case the wrappers below refuse;
-- outsiders keep the original tenant error).
create or replace function decpro_private.plain_member(p_org uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organization_members m where m.organization_id=p_org and m.user_id=auth.uid() and m.role='member');
$$;
revoke all on function decpro_private.plain_member(uuid) from public,anon,authenticated,service_role;
revoke all on function public.decpro_org_manager(uuid) from public,anon;
grant execute on function public.decpro_org_manager(uuid) to authenticated;

-- Security-definer finance and settings RPCs: same function behind a plain-member
-- check. The original moves to decpro_private unchanged; its first argument is the
-- organization. decpro_financial_summary is security invoker and reads through the
-- RLS of transactions, so the restrictive policy below already returns zeros to a
-- member; wrapping it as definer would bypass tenant isolation.
do $$ declare f record;begin
 for f in select p.oid,p.proname,pg_get_function_arguments(p.oid) a,pg_get_function_identity_arguments(p.oid) ia,pg_get_function_result(p.oid) r,
  (select string_agg(quote_ident(n),',' order by i) from unnest(p.proargnames) with ordinality x(n,i)) names,p.proargnames[1] first
  from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('decpro_receivables_summary','decpro_update_settings') and p.prosecdef loop
  execute format('alter function public.%I(%s) set schema decpro_private',f.proname,f.ia);
  execute format('alter function decpro_private.%I(%s) rename to %I',f.proname,f.ia,'manager_only_'||f.proname);
  execute format('revoke all on function decpro_private.%I(%s) from public,anon,authenticated',('manager_only_'||f.proname),f.ia);
  execute format('create function public.%I(%s) returns %s language plpgsql security definer set search_path='''' as $fn$ begin
   if decpro_private.plain_member(%I) then raise exception ''Organization manager required'' using errcode=''42501'';end if;
   %s decpro_private.%I(%s);
  end $fn$',f.proname,f.a,f.r,f.first,case when f.r='void' then 'perform' else 'return' end,'manager_only_'||f.proname,f.names);
  execute format('revoke all on function public.%I(%s) from public,anon',f.proname,f.ia);
  execute format('grant execute on function public.%I(%s) to authenticated',f.proname,f.ia);
 end loop;
end $$;

-- Financial entries: plain members neither read nor write them.
drop policy if exists decpro_finance_managers on public.transactions;
create policy decpro_finance_managers on public.transactions as restrictive for all to authenticated
 using(public.decpro_org_manager(organization_id)) with check(public.decpro_org_manager(organization_id));

notify pgrst,'reload schema';
commit;
