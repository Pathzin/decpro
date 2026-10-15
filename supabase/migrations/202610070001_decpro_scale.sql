-- Additive production optimizations. Run during a maintenance window: index
-- creation holds write locks. No existing tables, data, policies or RPCs removed.
begin;
create extension if not exists pg_trgm with schema extensions;
create index if not exists decpro_members_user_org on public.organization_members(user_id,organization_id);
create index if not exists decpro_events_status_date on public.events(organization_id,status,event_date);
create index if not exists decpro_transactions_status on public.transactions(organization_id,status);
create index if not exists decpro_requests_status on public.supplier_requests(organization_id,status);
create index if not exists decpro_tasks_due on public.event_tasks(organization_id,due_date,id);
create index if not exists decpro_tasks_event_status on public.event_tasks(organization_id,event_id,status);
create index if not exists decpro_inventory_category on public.inventory_items(organization_id,category);
create index if not exists decpro_suppliers_category on public.suppliers(organization_id,category);
-- Every field below participates in an actual ILIKE search in catalog.ts.
do $$ declare r record; f text; extension_schema text; begin
 select n.nspname into extension_schema from pg_extension e join pg_namespace n on n.oid=e.extnamespace where e.extname='pg_trgm';
 for r in select * from (values
  ('clients',array['full_name','phone','email']),('events',array['name','principal_name','venue']),
  ('inventory_items',array['name','category']),('suppliers',array['name','category','city']),
  ('quotes',array['title']),('transactions',array['description','category']),
  ('event_tasks',array['description']),('appointments',array['title','venue']),
  ('supplier_requests',array['message']),('supplier_catalog_items',array['name']),
  ('event_suppliers',array['category']),('event_colors',array['name']),
  ('event_references',array['name']),('quote_items',array['description'])
 ) as x(t,fields) loop
  foreach f in array r.fields loop
   execute format('create index if not exists %I on public.%I using gin (%I %I.gin_trgm_ops)','decpro_search_'||r.t||'_'||f,r.t,f,extension_schema);
  end loop;
 end loop;
end $$;

create function public.decpro_financial_summary(p_organization_id uuid,p_event_id uuid default null)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'revenues',coalesce(sum(amount) filter(where kind='receita'),0),
 'expenses',coalesce(sum(amount) filter(where kind='despesa'),0),
 'received',coalesce(sum(amount) filter(where kind='receita' and status='pago'),0),
 'pending',coalesce(sum(amount) filter(where status<>'pago'),0))
 from public.transactions where organization_id=p_organization_id and status<>'cancelado'
 and (p_event_id is null or event_id=p_event_id);
$$;
create function public.decpro_inventory_reserved(p_organization_id uuid,p_item_ids uuid[],p_date date)
returns table(inventory_item_id uuid,reserved bigint) language sql stable security invoker set search_path='' as $$
 select r.inventory_item_id,sum(r.quantity) from public.inventory_reservations r
 where r.organization_id=p_organization_id and r.inventory_item_id=any(p_item_ids[1:24])
 and r.start_date<=p_date and r.end_date>=p_date group by r.inventory_item_id;
$$;
create function public.decpro_inventory_categories(p_organization_id uuid)
returns table(category text) language sql stable security invoker set search_path='' as $$
 select distinct category from public.inventory_items where organization_id=p_organization_id order by category limit 100;
$$;
create function public.decpro_calendar_page(p_organization_id uuid,p_from date,p_until date,p_page integer default 1)
returns jsonb language sql stable security invoker set search_path='' as $$
 with agenda as (
 select id,event_date as date,coalesce(event_time::text,'') as time,name as title,venue as subtitle,'Evento' as type,'/eventos/'||id as link
 from public.events where organization_id=p_organization_id and status<>'cancelado' and event_date between p_from and p_until
 union all
 select id,due_date,'',description,coalesce(responsible,''),'Prazo','/eventos/'||event_id||'?tab=checklist'
 from public.event_tasks where organization_id=p_organization_id and status<>'concluido' and due_date between p_from and p_until
 union all
 select id,appointment_date,coalesce(appointment_time::text,''),title,coalesce(venue,''),'Compromisso',case when event_id is null then '' else '/eventos/'||event_id end
 from public.appointments where organization_id=p_organization_id and appointment_date between p_from and p_until
 ), page as (select * from agenda order by date,time,id,type limit 30 offset (greatest(1,least(coalesce(p_page,1),100000))-1)*30)
 select jsonb_build_object('total',(select count(*) from agenda),'rows',coalesce((select jsonb_agg(page) from page),'[]'::jsonb));
$$;
revoke all on function public.decpro_financial_summary(uuid,uuid),public.decpro_inventory_reserved(uuid,uuid[],date),public.decpro_inventory_categories(uuid),public.decpro_calendar_page(uuid,date,date,integer) from public,anon;
grant execute on function public.decpro_financial_summary(uuid,uuid),public.decpro_inventory_reserved(uuid,uuid[],date),public.decpro_inventory_categories(uuid),public.decpro_calendar_page(uuid,date,date,integer) to authenticated;
commit;
