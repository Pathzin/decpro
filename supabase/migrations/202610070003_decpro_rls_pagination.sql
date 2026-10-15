begin;
-- Same membership and active-status predicates as decpro_can_operate. Evaluate
-- the active tenant set once per statement instead of a function for each row.
create function public.decpro_active_organizations() returns setof uuid
language sql stable security definer set search_path='' as $$
 select m.organization_id from public.organization_members m
 join public.organizations o on o.id=m.organization_id
 where m.user_id=(select auth.uid()) and o.status='active';
$$;
revoke all on function public.decpro_active_organizations() from public,anon;
grant execute on function public.decpro_active_organizations() to authenticated;
do $$ declare t text; begin
 foreach t in array array['clients','events','inventory_items','suppliers','supplier_catalog_items','event_suppliers','supplier_requests','event_tasks','event_colors','event_references','inventory_reservations','quotes','quote_items','transactions','appointments'] loop
  execute format('alter policy decpro_tenant_access on public.%I using (organization_id in (select public.decpro_active_organizations())) with check (organization_id in (select public.decpro_active_organizations()))',t);
  execute format('create index if not exists %I on public.%I (organization_id,created_at desc,id)','decpro_page_'||t,t);
 end loop;
end $$;
create index if not exists decpro_events_client on public.events(organization_id,client_id);
create index if not exists decpro_transactions_event on public.transactions(organization_id,event_id,created_at desc,id);
create index if not exists decpro_requests_supplier on public.supplier_requests(organization_id,supplier_id,created_at desc,id);
create index if not exists decpro_reservations_event on public.inventory_reservations(organization_id,event_id);
commit;
