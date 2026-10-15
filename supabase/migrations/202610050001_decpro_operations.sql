-- DecPro operational MVP. Existing auth/commercial tables and RPCs are preserved.
-- Deliberately fails if an operational table already exists: inspect its contract first.
begin;

create function public.decpro_can_operate(p_organization_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    where m.user_id = auth.uid() and m.organization_id = p_organization_id and o.status = 'active');
$$;
revoke all on function public.decpro_can_operate(uuid) from public, anon;
grant execute on function public.decpro_can_operate(uuid) to authenticated;

create function public.decpro_touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin
 if new.organization_id<>old.organization_id or new.id<>old.id then raise exception 'Tenant identity cannot change' using errcode='23514'; end if;
 new.updated_at = now(); return new;
end; $$;

create table public.clients (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 full_name text not null check(length(full_name) between 1 and 500), phone text not null, email text, document_number text, notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id)
);
create table public.events (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 client_id uuid not null, name text not null, principal_name text not null, event_type text not null,
 event_date date not null, event_time time, venue text not null, address text, guest_count integer check(guest_count>=0),
 expected_budget numeric(14,2) check(expected_budget>=0), theme text, notes text, cover_path text,
 status text not null default 'planejamento' check(status in ('planejamento','confirmado','em_producao','concluido','cancelado')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,client_id) references public.clients(organization_id,id) on delete restrict
);
create table public.inventory_items (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 name text not null, category text not null, description text, total_quantity integer not null check(total_quantity>=0),
 rental_price numeric(14,2) not null check(rental_price>=0), image_path text,
 status text not null default 'ativo' check(status in ('ativo','inativo')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id)
);
create table public.suppliers (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 name text not null, category text not null, description text, phone text, whatsapp text, email text, instagram text, website text,
 city text not null, state text not null, address text, notes text, cover_path text,
 status text not null default 'ativo' check(status in ('ativo','inativo')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id)
);
create table public.supplier_catalog_items (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 supplier_id uuid not null, name text not null, description text, price numeric(14,2) check(price>=0), unit text, image_path text,
 status text not null default 'ativo' check(status in ('ativo','inativo')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,supplier_id) references public.suppliers(organization_id,id) on delete cascade
);
create table public.event_suppliers (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 event_id uuid not null, supplier_id uuid not null, category text not null,
 status text not null default 'contato' check(status in ('contato','aguardando_orcamento','aprovado','recusado','confirmado')),
 quoted_value numeric(14,2) check(quoted_value>=0), notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id), unique(event_id,supplier_id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete cascade,
 foreign key(organization_id,supplier_id) references public.suppliers(organization_id,id) on delete restrict
);
create table public.supplier_requests (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 event_id uuid not null, supplier_id uuid not null, message text not null, received_value numeric(14,2) check(received_value>=0),
 status text not null default 'pendente' check(status in ('pendente','recebido','aprovado','recusado')), notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete cascade,
 foreign key(organization_id,supplier_id) references public.suppliers(organization_id,id) on delete restrict
);
create table public.event_tasks (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 event_id uuid not null, description text not null, status text not null default 'pendente' check(status in ('pendente','concluido')),
 due_date date, responsible text, sort_order integer not null default 0 check(sort_order>=0), notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete cascade
);
create table public.event_colors (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 event_id uuid not null, name text not null, hex text not null check(hex ~ '^#[0-9a-fA-F]{6}$'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete cascade
);
create table public.event_references (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 event_id uuid not null, name text not null, image_path text not null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete cascade
);
create table public.inventory_reservations (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 event_id uuid not null, inventory_item_id uuid not null, quantity integer not null check(quantity>0),
 start_date date not null, end_date date not null check(end_date>=start_date), notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete cascade,
 foreign key(organization_id,inventory_item_id) references public.inventory_items(organization_id,id) on delete restrict
);
create index decpro_reservation_period on public.inventory_reservations(organization_id,inventory_item_id,start_date,end_date);

-- A transaction advisory lock serializes all capacity-changing writes for the item.
-- A sweep line measures simultaneous usage, rather than summing unrelated dates.
create function public.decpro_reservation_peak(p_item uuid, p_except uuid default null, p_start date default null, p_end date default null)
returns integer language sql volatile security definer set search_path = '' as $$
 with points as (
  select greatest(start_date, coalesce(p_start,start_date)) d, quantity delta from public.inventory_reservations
   where inventory_item_id=p_item and id is distinct from p_except and (p_start is null or end_date>=p_start) and (p_end is null or start_date<=p_end)
  union all
  select least(end_date,coalesce(p_end,end_date))+1, -quantity from public.inventory_reservations
   where inventory_item_id=p_item and id is distinct from p_except and (p_start is null or end_date>=p_start) and (p_end is null or start_date<=p_end)
 ), grouped as (select d,sum(delta) delta from points group by d), running as (select sum(delta) over(order by d) used from grouped)
 select coalesce(max(used),0)::integer from running;
$$;
revoke all on function public.decpro_reservation_peak(uuid,uuid,date,date) from public,anon,authenticated;
create function public.decpro_check_reservation() returns trigger language plpgsql security definer set search_path = '' as $$
declare capacity integer; item_status text; candidate public.inventory_reservations;
begin
 if tg_op='DELETE' then candidate=old; else candidate=new; end if;
 if tg_op='UPDATE' and (new.organization_id<>old.organization_id or new.inventory_item_id<>old.inventory_item_id) then
   raise exception 'Reservation identity cannot change' using errcode='23514';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(candidate.inventory_item_id::text,0));
 if tg_op='DELETE' then return old; end if;
 select total_quantity,status into capacity,item_status from public.inventory_items where id=new.inventory_item_id and organization_id=new.organization_id;
 if capacity is null or item_status<>'ativo' then raise exception 'Item unavailable' using errcode='23514'; end if;
 if public.decpro_reservation_peak(new.inventory_item_id,new.id,new.start_date,new.end_date)+new.quantity>capacity then
   raise exception 'Insufficient inventory capacity' using errcode='P0001';
 end if;
 return new;
end; $$;
create trigger decpro_reservation_capacity before insert or update or delete on public.inventory_reservations for each row execute function public.decpro_check_reservation();
create function public.decpro_check_inventory_capacity() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(new.id::text,0));
 if new.total_quantity < public.decpro_reservation_peak(new.id) then raise exception 'Quantity below existing reservations' using errcode='P0001'; end if;
 return new;
end; $$;
create trigger decpro_inventory_capacity before update on public.inventory_items for each row execute function public.decpro_check_inventory_capacity();

create table public.quotes (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 event_id uuid not null, title text not null, status text not null default 'rascunho' check(status in ('rascunho','enviado','aprovado','recusado','expirado')),
 subtotal numeric(14,2) not null default 0, discount numeric(14,2) not null default 0 check(discount>=0), total numeric(14,2) not null default 0,
 notes text, expires_on date, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete restrict
);
create table public.quote_items (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 quote_id uuid not null, description text not null, item_type text not null check(item_type in ('acervo','fornecedor','servico','manual')),
 quantity numeric(14,2) not null check(quantity>0), unit_price numeric(14,2) not null check(unit_price>=0),
 total numeric(14,2) generated always as (round(quantity*unit_price,2)) stored,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,quote_id) references public.quotes(organization_id,id) on delete cascade
);
create function public.decpro_quote_totals() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 select coalesce(sum(i.total),0) into new.subtotal from public.quote_items i where i.quote_id=new.id;
 new.total=greatest(0,new.subtotal-new.discount);
 return new;
end; $$;
create trigger decpro_quote_totals before insert or update on public.quotes for each row execute function public.decpro_quote_totals();
create function public.decpro_quote_item_lock() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if tg_op='UPDATE' and (new.quote_id<>old.quote_id or new.organization_id<>old.organization_id) then raise exception 'Quote identity cannot change' using errcode='23514'; end if;
 -- Lock the parent row before changing items. Quote header updates lock this same
 -- row first, avoiding inverted advisory/row lock order and stale totals.
 if tg_op='DELETE' then perform 1 from public.quotes where id=old.quote_id for update; return old; end if;
 perform 1 from public.quotes where id=new.quote_id for update; return new;
end; $$;
create trigger decpro_quote_item_lock before insert or update or delete on public.quote_items for each row execute function public.decpro_quote_item_lock();
create function public.decpro_refresh_quote() returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if tg_op='DELETE' then update public.quotes set updated_at=now() where id=old.quote_id; return old; end if;
 update public.quotes set updated_at=now() where id=new.quote_id; return new;
end; $$;
create trigger decpro_refresh_quote after insert or update or delete on public.quote_items for each row execute function public.decpro_refresh_quote();

create table public.transactions (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 event_id uuid, kind text not null check(kind in ('receita','despesa')), description text not null,
 amount numeric(14,2) not null check(amount>=0), due_date date not null, paid_on date,
 status text not null check(status in ('pendente','pago','atrasado','cancelado')), category text not null, notes text,
 check((status='pago' and paid_on is not null) or (status<>'pago' and paid_on is null)),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete restrict
);
create table public.appointments (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 event_id uuid, title text not null, appointment_date date not null, appointment_time time, venue text, notes text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(organization_id,id),
 foreign key(organization_id,event_id) references public.events(organization_id,id) on delete restrict
);

do $$ declare t text; begin
 foreach t in array array['clients','events','inventory_items','suppliers','supplier_catalog_items','event_suppliers','supplier_requests','event_tasks','event_colors','event_references','inventory_reservations','quotes','quote_items','transactions','appointments'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy decpro_tenant_access on public.%I for all to authenticated using (public.decpro_can_operate(organization_id)) with check (public.decpro_can_operate(organization_id))',t);
  execute format('create index on public.%I (organization_id,created_at)',t);
  execute format('create trigger decpro_updated_at before update on public.%I for each row execute function public.decpro_touch_updated_at()',t);
 end loop;
end $$;
create index on public.events(organization_id,event_date);
create index on public.event_tasks(organization_id,event_id,due_date);
create index on public.event_colors(organization_id,event_id);
create index on public.event_references(organization_id,event_id);
create index on public.event_suppliers(organization_id,event_id,supplier_id);
create index on public.supplier_catalog_items(organization_id,supplier_id);
create index on public.supplier_requests(organization_id,event_id,supplier_id,status);
create index on public.quotes(organization_id,event_id);
create index on public.quote_items(organization_id,quote_id);
create index on public.transactions(organization_id,due_date,event_id,status);
create index on public.appointments(organization_id,appointment_date,event_id);

-- A narrowly scoped RPC changes only allowed company/profile fields. No status/payment writes.
create function public.decpro_update_settings(p_organization_id uuid,p_name text,p_phone text,p_document_number text,p_office_address text,p_full_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
 if not public.decpro_can_operate(p_organization_id) then raise exception 'Unauthorized' using errcode='42501'; end if;
 if p_name is null or p_full_name is null or p_phone is null or p_document_number is null or p_office_address is null
 or length(trim(p_name)) not between 2 and 150 or length(trim(p_full_name)) not between 2 and 150
 or length(p_phone)>30 or length(regexp_replace(p_phone,'[^0-9]','','g'))<10
 or p_phone !~ '^[+0-9()[:space:]-]+$' or length(p_document_number)>20
 or regexp_replace(p_document_number,'[./[:space:]-]','','g') !~ '^([0-9]{11}|[a-zA-Z0-9]{12}[0-9]{2})$'
 or length(trim(p_office_address)) not between 5 and 500 then
 raise exception 'Invalid settings' using errcode='23514'; end if;
 update public.organizations set name=trim(p_name),phone=p_phone,document_number=p_document_number,office_address=p_office_address where id=p_organization_id;
 update public.profiles set full_name=trim(p_full_name) where id=auth.uid();
 if not found then raise exception 'Profile unavailable' using errcode='23514'; end if;
end; $$;
revoke all on function public.decpro_update_settings(uuid,text,text,text,text,text) from public,anon;
grant execute on function public.decpro_update_settings(uuid,text,text,text,text,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('decpro-assets','decpro-assets',false,3145728,array['image/jpeg','image/png','image/webp']);
create function public.decpro_asset_access(p_name text) returns boolean language plpgsql stable set search_path = '' as $$
declare tenant text;
begin
 tenant=split_part(p_name,'/',1);
 if tenant !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then return false; end if;
 return public.decpro_can_operate(tenant::uuid);
end; $$;
revoke all on function public.decpro_asset_access(text) from public,anon;
grant execute on function public.decpro_asset_access(text) to authenticated;
create policy decpro_assets_read on storage.objects for select to authenticated using(bucket_id='decpro-assets' and public.decpro_asset_access(name));
create policy decpro_assets_insert on storage.objects for insert to authenticated with check(bucket_id='decpro-assets' and public.decpro_asset_access(name));
create policy decpro_assets_delete on storage.objects for delete to authenticated using(bucket_id='decpro-assets' and public.decpro_asset_access(name));
-- Protect this bucket even if the existing project has broad permissive Storage policies.
create policy decpro_assets_boundary on storage.objects as restrictive for all to public
 using(bucket_id<>'decpro-assets' or (auth.uid() is not null and public.decpro_asset_access(name)))
 with check(bucket_id<>'decpro-assets' or (auth.uid() is not null and public.decpro_asset_access(name)));

-- Tenant prefixes are enforced for asset references even for direct REST writes.
create function public.decpro_asset_reference() returns trigger language plpgsql set search_path = '' as $$
declare path text;
begin
 path=to_jsonb(new)->>tg_argv[0];
 if path is not null and (split_part(path,'/',1)<>new.organization_id::text or position('..' in path)>0) then raise exception 'Invalid asset tenant' using errcode='23514'; end if;
 return new;
end; $$;
create trigger decpro_cover before insert or update on public.events for each row execute function public.decpro_asset_reference('cover_path');
create trigger decpro_cover before insert or update on public.suppliers for each row execute function public.decpro_asset_reference('cover_path');
create trigger decpro_image before insert or update on public.inventory_items for each row execute function public.decpro_asset_reference('image_path');
create trigger decpro_image before insert or update on public.supplier_catalog_items for each row execute function public.decpro_asset_reference('image_path');
create trigger decpro_image before insert or update on public.event_references for each row execute function public.decpro_asset_reference('image_path');
commit;
