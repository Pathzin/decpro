import {readFileSync} from '../scripts/source-files.mjs';
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import {writeFileSync} from 'node:fs';
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { PGlite } from "@electric-sql/pglite";

// Real PostgreSQL engine, isolated in memory. These fixtures model only the
// existing Supabase auth/commercial contracts; nothing touches the remote DB.
const db = new PGlite({extensions:{pg_trgm}});
const a = "10000000-0000-4000-8000-000000000001", b = "10000000-0000-4000-8000-000000000002";
const ua = "20000000-0000-4000-8000-000000000001", ub = "20000000-0000-4000-8000-000000000002";
let clientA, clientB, eventA, eventB, item, supplier;
before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema storage; create schema extensions;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('session_id',current_setting('request.jwt.claim.session_id',true)) $$;
    grant usage on schema public,auth,storage to authenticated,anon;
    grant execute on function auth.uid() to authenticated,anon;
    create table public.organizations(id uuid primary key default gen_random_uuid(),name text,status text,phone text,document_number text,office_address text,created_at timestamptz default now());
    create table public.organization_members(organization_id uuid references organizations(id),user_id uuid);
    create table public.profiles(id uuid primary key,full_name text);
    create table auth.users(id uuid primary key,email text,encrypted_password text default 'fixture-not-a-password',created_at timestamptz default now(),raw_user_meta_data jsonb default '{}');
    create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id));
    insert into auth.users(id,email) values('${ua}','admin@example.test'),('${ub}','member@example.test');
    create table subscriptions(organization_id uuid primary key references organizations(id),plan text,payment_status text default 'awaiting_plan',approved_at timestamptz,approved_by uuid,whatsapp_started_at timestamptz);
    insert into auth.sessions values('${ua}','${ua}'),('${ub}','${ub}');
    create table public.platform_admins(user_id uuid primary key references auth.users(id),is_admin boolean not null default true);
    insert into platform_admins(user_id) values('${ua}');
    alter table platform_admins enable row level security;
    grant select on platform_admins to authenticated;
    create policy fixture_admin_self on platform_admins for select to authenticated using(user_id=auth.uid());
    create function public.admin_list_organizations() returns table(organization_id uuid,organization_name text,organization_created_at timestamptz,organization_status text) language sql security definer set search_path='' as $$ select id,name,'2026-10-07'::timestamptz,status from public.organizations where exists(select 1 from public.platform_admins where user_id=auth.uid()) $$;
    -- Local models of pre-existing remote commercial RPCs. Their actual remote
    -- definitions are not available to this audit and must be reviewed in staging.
    create function public.create_organization(p_name text,p_document_number text,p_phone text,p_office_address text) returns uuid language plpgsql security definer set search_path='' as $$ declare org uuid;begin
     if auth.uid() is null or exists(select 1 from public.organization_members where user_id=auth.uid()) then raise exception 'Organization creation denied';end if;
     insert into public.organizations(name,status,document_number,phone,office_address) values(p_name,'pending',p_document_number,p_phone,p_office_address) returning id into org;
     insert into public.subscriptions(organization_id) values(org);
     insert into public.organization_members values(org,auth.uid());return org;end $$;
    create function public.select_subscription_plan(p_plan text) returns void language plpgsql security definer set search_path='' as $$ declare org uuid;begin
     if p_plan not in ('monthly','quarterly','annual') then raise exception 'Invalid subscription plan';end if;
     select o.id into org from public.organizations o join public.organization_members m on m.organization_id=o.id where m.user_id=auth.uid() and o.status='pending' limit 1;
     if org is null then raise exception 'Pending organization required';end if;
     update public.subscriptions set plan=p_plan,payment_status='awaiting_payment' where organization_id=org;end $$;
    create function public.admin_set_organization_status(p_organization_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$ begin
     if not exists(select 1 from public.platform_admins where user_id=auth.uid() and is_admin=true) then raise exception 'Administrative access denied';end if;
     if p_status not in ('active','blocked') then raise exception 'Invalid status';end if;
     update public.organizations set status=p_status where id=p_organization_id;end $$;
    create function public.admin_confirm_payment(p_organization_id uuid) returns void language plpgsql security definer set search_path='' as $$ begin
     if not exists(select 1 from public.platform_admins where user_id=auth.uid() and is_admin=true) then raise exception 'Administrative access denied';end if;
     update public.subscriptions set payment_status='paid',approved_at=now(),approved_by=auth.uid() where organization_id=p_organization_id;end $$;
    revoke all on function public.create_organization(text,text,text,text),public.select_subscription_plan(text),public.admin_set_organization_status(uuid,text),public.admin_confirm_payment(uuid) from public,anon;
    grant execute on function public.create_organization(text,text,text,text),public.select_subscription_plan(text),public.admin_set_organization_status(uuid,text),public.admin_confirm_payment(uuid) to authenticated;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
    alter table storage.objects enable row level security;
    grant select,insert,update,delete on storage.objects to authenticated;
    insert into organizations(id,name,status,phone,document_number,office_address) values('${a}','Fixture A','active',null,null,null),('${b}','Fixture B','active',null,null,null);
    insert into organization_members values('${a}','${ua}'),('${b}','${ub}');
    insert into profiles values('${ua}','User A'),('${ub}','User B');
  `);
  await db.exec(readFileSync(new URL("../supabase/migrations/202610050001_decpro_operations.sql", import.meta.url), "utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/202610070001_decpro_scale.sql",import.meta.url),"utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/202610070003_decpro_rls_pagination.sql",import.meta.url),"utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/202610070002_decpro_admin_throttle.sql",import.meta.url),"utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/202610070004_decpro_admin_page.sql",import.meta.url),"utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/202610070005_decpro_write_limits.sql",import.meta.url),"utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/202610070006_decpro_admin_console.sql",import.meta.url),"utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/202610070007_decpro_marketplace.sql",import.meta.url),"utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/202610070008_decpro_provider_management.sql",import.meta.url),"utf8"));
  // Reproduce the original bypass safely: a platform admin without any second
  // verification could previously invoke the global RPC using just an Auth JWT.
  await asUser(ua, async () => assert.ok((await db.query('select decpro_admin_metrics() as result')).rows[0].result));
  // Prove numeric >= 0 accepted PostgreSQL NaN before the security migration.
  await asUser(ua, async () => {
    const id=(await db.query(`insert into inventory_items(organization_id,name,category,total_quantity,rental_price) values('${a}','Nonfinite fixture','Test',1,'NaN') returning id`)).rows[0].id;
    await db.query(`delete from inventory_items where id='${id}'`);
  });
  // A BEFORE ROW SECURITY DEFINER trigger previously queried a foreign item
  // before RLS WITH CHECK. Different errors revealed whether capacity sufficed.
  const foreignClient=(await db.query(`insert into clients(organization_id,full_name,phone) values('${b}','Trigger fixture','11999999999') returning id`)).rows[0].id;
  const foreignEvent=(await db.query(`insert into events(organization_id,client_id,name,principal_name,event_type,event_date,venue) values('${b}','${foreignClient}','Trigger fixture','Trigger fixture','Casamento','2029-01-01','Fixture') returning id`)).rows[0].id;
  const foreignItem=(await db.query(`insert into inventory_items(organization_id,name,category,total_quantity,rental_price) values('${b}','Trigger fixture','Test',1,1) returning id`)).rows[0].id;
  await asUser(ua,async()=>{
   const attempt=q=>db.query(`insert into inventory_reservations(organization_id,event_id,inventory_item_id,quantity,start_date,end_date) values('${b}','${foreignEvent}','${foreignItem}',${q},'2029-01-01','2029-01-01')`);
   await assert.rejects(attempt(2),/Insufficient inventory/);
   await assert.rejects(attempt(1),/row-level security/);
  });
  await db.exec(`delete from inventory_items where id='${foreignItem}'; delete from events where id='${foreignEvent}'; delete from clients where id='${foreignClient}'`);
  await db.exec(readFileSync(new URL("../supabase/migrations/202610070009_decpro_security.sql",import.meta.url),"utf8"));
  // Reapplying the corrective migration must preserve contracts without nested
  // wrappers, duplicate constraints/policies, or destructive data operations.
  await db.exec(readFileSync(new URL("../supabase/migrations/202610070009_decpro_security.sql",import.meta.url),"utf8"));
  await db.query(`select decpro_issue_admin_challenge('${ua}','${ua}',600)`);
  clientA = (await db.query(`insert into clients(organization_id,full_name,phone) values('${a}','Client A','11999999999') returning id`)).rows[0].id;
  clientB = (await db.query(`insert into clients(organization_id,full_name,phone) values('${b}','Client B','11999999999') returning id`)).rows[0].id;
  eventA = (await db.query(`insert into events(organization_id,client_id,name,principal_name,event_type,event_date,venue) values('${a}','${clientA}','Event A','Couple A','Casamento','2027-10-17','Venue A') returning id`)).rows[0].id;
  eventB = (await db.query(`insert into events(organization_id,client_id,name,principal_name,event_type,event_date,venue) values('${b}','${clientB}','Event B','Couple B','Casamento','2027-10-17','Venue B') returning id`)).rows[0].id;
  item = (await db.query(`insert into inventory_items(organization_id,name,category,total_quantity,rental_price) values('${a}','Vases','Decoracao',20,45) returning id`)).rows[0].id;
  supplier = (await db.query(`insert into suppliers(organization_id,name,category,city,state) values('${a}','Partner A','Flores','City','SP') returning id`)).rows[0].id;
});
after(async () => { await db.close(); });
async function asUser(user, callback, session = user) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${user || ""}',false); select set_config('request.jwt.claim.session_id','${session || ""}',false)`);
  try { return await callback(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub','',false); select set_config('request.jwt.claim.session_id','',false)"); }
}

test("migration enables RLS on every operational table", async () => {
  const { rows } = await db.query(`select relname,relrowsecurity from pg_class where relnamespace='public'::regnamespace and relname in ('clients','events','inventory_items','suppliers','supplier_catalog_items','event_suppliers','supplier_requests','event_tasks','event_colors','event_references','inventory_reservations','quotes','quote_items','transactions','appointments')`);
  assert.equal(rows.length, 15); assert.ok(rows.every(row => row.relrowsecurity));
});
test("anonymous and authenticated-without-identity cannot read operational records", async () => {
  await db.exec("set role anon");
  try { await assert.rejects(db.query("select * from clients"), /permission denied/); } finally { await db.exec("reset role"); }
  await asUser(null, async () => assert.equal((await db.query("select * from clients")).rows.length, 0));
});
test("active member client CRUD is tenant isolated including forged IDs", async () => {
  await asUser(ua, async () => {
    const { rows } = await db.query("select * from clients"); assert.equal(rows.length, 1); assert.equal(rows[0].organization_id,a);
    assert.equal((await db.query(`update clients set full_name='Attack' where id='${clientB}' returning id`)).rows.length,0);
    assert.equal((await db.query(`delete from clients where id='${clientB}' returning id`)).rows.length,0);
    await assert.rejects(db.query(`insert into clients(organization_id,full_name,phone) values('${b}','Attack','123')`), /row-level security/);
    const id = (await db.query(`insert into clients(organization_id,full_name,phone) values('${a}','New client','11988888888') returning id`)).rows[0].id;
    await db.query(`update clients set full_name='Updated client' where id='${id}'`);
    assert.equal((await db.query(`select full_name from clients where id='${id}'`)).rows[0].full_name,"Updated client");
    await db.query(`delete from clients where id='${id}'`);
    assert.equal((await db.query(`select * from clients where id='${id}'`)).rows.length,0);
  });
});
test("pending and blocked organizations cannot read or mutate modules", async () => {
  for (const status of ["pending","blocked"]) {
    await db.query(`update organizations set status='${status}' where id='${a}'`);
    await asUser(ua, async () => {
      assert.equal((await db.query("select * from events")).rows.length,0);
      await assert.rejects(db.query(`insert into clients(organization_id,full_name,phone) values('${a}','Forbidden','123')`), /row-level security/);
    });
  }
  await db.query(`update organizations set status='active' where id='${a}'`);
});
test("composite foreign keys reject cross-tenant event and supplier relationships", async () => {
  await asUser(ua, async () => {
    await assert.rejects(db.query(`insert into events(organization_id,client_id,name,principal_name,event_type,event_date,venue) values('${a}','${clientB}','Attack','Attack','Wedding','2027-01-01','Place')`), /foreign key/);
    await assert.rejects(db.query(`insert into event_suppliers(organization_id,event_id,supplier_id,category) values('${a}','${eventB}','${supplier}','Flores')`), /foreign key/);
    assert.equal((await db.query(`select * from events where id='${eventB}'`)).rows.length,0);
  });
});
test("inventory reservations reject overselling, intersect inclusive dates, and reduced capacity", async () => {
  await asUser(ua, async () => {
    const reserve = (quantity,start,end) => db.query(`insert into inventory_reservations(organization_id,event_id,inventory_item_id,quantity,start_date,end_date) values('${a}','${eventA}','${item}',${quantity},'${start}','${end}') returning id`);
    const first = (await reserve(8,"2027-10-17","2027-10-18")).rows[0].id;
    await assert.rejects(reserve(13,"2027-10-18","2027-10-19"), /Insufficient inventory/);
    const second = (await reserve(12,"2027-10-18","2027-10-18")).rows[0].id;
    await assert.rejects(db.query(`update inventory_items set total_quantity=19 where id='${item}'`), /below existing reservations/);
    const later = (await reserve(20,"2027-10-19","2027-10-20")).rows[0].id;
    await assert.rejects(db.query(`update inventory_reservations set quantity=21 where id='${later}'`), /Insufficient inventory/);
    await db.query(`delete from inventory_reservations where id in ('${first}','${second}','${later}')`);
  });
});
test("non-overlapping reservation windows use peak usage instead of summed usage", async () => {
  await asUser(ua, async () => {
    const insert = (q,start,end) => db.query(`insert into inventory_reservations(organization_id,event_id,inventory_item_id,quantity,start_date,end_date) values('${a}','${eventA}','${item}',${q},'${start}','${end}') returning id`);
    await insert(8,"2027-11-01","2027-11-02"); await insert(8,"2027-11-04","2027-11-05");
    await insert(12,"2027-11-01","2027-11-05");
    await db.query(`delete from inventory_reservations where inventory_item_id='${item}'`);
  });
});
test("supplier catalog and quote requests remain private and support received prices", async () => {
  await asUser(ua, async () => {
    const entry = (await db.query(`insert into supplier_catalog_items(organization_id,supplier_id,name,price) values('${a}','${supplier}','Bouquet',120) returning id`)).rows[0].id;
    const request = (await db.query(`insert into supplier_requests(organization_id,supplier_id,event_id,message) values('${a}','${supplier}','${eventA}','Quote flowers') returning id`)).rows[0].id;
    await db.query(`update supplier_requests set status='recebido',received_value=900 where id='${request}'`);
    assert.equal(Number((await db.query(`select received_value from supplier_requests where id='${request}'`)).rows[0].received_value),900);
    await db.query(`update supplier_catalog_items set price=125 where id='${entry}'`);
  });
  await asUser(ub, async () => {
    assert.equal((await db.query("select * from supplier_catalog_items")).rows.length,0);
    assert.equal((await db.query("select * from supplier_requests")).rows.length,0);
  });
});
test("quote totals are database calculated and cannot be forged via REST writes", async () => {
  await asUser(ua, async () => {
    const id=(await db.query(`insert into quotes(organization_id,event_id,title,discount,subtotal,total) values('${a}','${eventA}','Proposal',10,9999,9999) returning id`)).rows[0].id;
    const itemId=(await db.query(`insert into quote_items(organization_id,quote_id,description,item_type,quantity,unit_price) values('${a}','${id}','Service','servico',3,19.99) returning id`)).rows[0].id;
    let quote=(await db.query(`select * from quotes where id='${id}'`)).rows[0];
    assert.equal(Number(quote.subtotal),59.97); assert.equal(Number(quote.total),49.97);
    await db.query(`update quotes set subtotal=999999,total=999999 where id='${id}'`);
    assert.equal(Number((await db.query(`select total from quotes where id='${id}'`)).rows[0].total),49.97);
    await db.query(`update quote_items set quantity=2 where id='${itemId}'`);
    assert.equal(Number((await db.query(`select total from quotes where id='${id}'`)).rows[0].total),29.98);
    await db.query(`delete from quote_items where id='${itemId}'`);
    quote=(await db.query(`select * from quotes where id='${id}'`)).rows[0]; assert.equal(Number(quote.total),0);
  });
});
test("operational finances validate payments and reject another tenant's event", async () => {
  await asUser(ua, async () => {
    const insert = (event,status,paid) => db.query(`insert into transactions(organization_id,event_id,kind,description,amount,due_date,status,category,paid_on) values('${a}','${event}','receita','Deposit',500,'2027-10-01','${status}','Eventos',${paid}) returning id`);
    await assert.rejects(insert(eventB,"pendente","null"), /foreign key/);
    await assert.rejects(insert(eventA,"pago","null"), /check constraint/);
    const id=(await insert(eventA,"pendente","null")).rows[0].id;
    await db.query(`update transactions set status='pago',paid_on='2027-10-01' where id='${id}'`);
    assert.equal((await db.query(`select status from transactions where id='${id}'`)).rows[0].status,"pago");
  });
});
test("private Storage bucket policies reject cross-tenant paths and anonymous access", async () => {
  await db.exec("create policy fixture_broad_storage on storage.objects for all to authenticated using(true) with check(true)");
  assert.equal((await db.query("select public from storage.buckets where id='decpro-assets'")).rows[0].public,false);
  await asUser(ua, async () => {
    await db.query(`insert into storage.objects(bucket_id,name) values('decpro-assets','${a}/events/image.webp')`);
    await assert.rejects(db.query(`insert into storage.objects(bucket_id,name) values('decpro-assets','${b}/events/image.webp')`), /row-level security/);
    await assert.rejects(db.query(`update events set cover_path='${b}/events/image.webp' where id='${eventA}'`), /Invalid asset tenant/);
  });
  await asUser(ub, async () => assert.equal((await db.query("select * from storage.objects")).rows.length,0));
  await db.exec("drop policy fixture_broad_storage on storage.objects");
});
test("operational tenant identities cannot be moved even by a member of both companies", async () => {
  await db.query(`insert into organization_members values('${b}','${ua}')`);
  await asUser(ua, async () => {
    await assert.rejects(db.query(`update clients set organization_id='${b}' where id='${clientA}'`), /Tenant identity cannot change/);
  });
  await db.query(`delete from organization_members where organization_id='${b}' and user_id='${ua}'`);
});
test("settings RPC updates only the member's company and own name, never access/payment", async () => {
  await asUser(ua, async () => {
    await assert.rejects(db.query(`select decpro_update_settings('${b}','Attack','11999999999','12345678901','Address fixture','Name')`), /Unauthorized/);
    await db.query(`select decpro_update_settings('${a}','New company','11999999999','12345678901','Address fixture','New name')`);
  });
  assert.equal((await db.query(`select status from organizations where id='${a}'`)).rows[0].status,"active");
  assert.equal((await db.query(`select full_name from profiles where id='${ua}'`)).rows[0].full_name,"New name");
});

test("summary RPCs preserve tenant isolation and accurate totals", async () => {
  await asUser(ua,async () => {
    const own=await db.query(`select decpro_financial_summary('${a}') as totals`);
    assert.ok(Number.isFinite(Number(own.rows[0].totals.revenues)));
    const foreign=await db.query(`select decpro_financial_summary('${b}') as totals`);
    assert.equal(Number(foreign.rows[0].totals.revenues),0);
    assert.equal((await db.query(`select * from decpro_inventory_reserved('${b}',array['${item}']::uuid[],'2027-10-17')`)).rows.length,0);
    const calendar=await db.query(`select decpro_calendar_page('${b}','2027-01-01','2027-12-31',1) as result`);
    assert.deepEqual(calendar.rows[0].result.rows,[]);
  });
});

test("every operational table rejects another tenant read, update and delete",async () => {
  const tables=['clients','events','inventory_items','suppliers','supplier_catalog_items','event_suppliers','supplier_requests','event_tasks','event_colors','event_references','inventory_reservations','quotes','quote_items','transactions','appointments'];
  await asUser(ua,async () => {for(const table of tables){
    assert.equal((await db.query(`select id from ${table} where organization_id='${b}'`)).rows.length,0);
    assert.equal((await db.query(`update ${table} set updated_at=now() where organization_id='${b}' returning id`)).rows.length,0);
    assert.equal((await db.query(`delete from ${table} where organization_id='${b}' returning id`)).rows.length,0);
  }});
});

test("100000 local records retain bounded pagination, search, aggregates and tenant isolation",async t => {
  const start=performance.now();
  await db.exec(`insert into clients(organization_id,full_name,phone,email)
   select case when n%2=0 then '${a}'::uuid else '${b}'::uuid end,'Volume client '||n,'11999999999','fixture'||n||'@example.test' from generate_series(1,50000) n;
   insert into transactions(organization_id,kind,description,amount,due_date,status,category)
   select case when n%2=0 then '${a}'::uuid else '${b}'::uuid end,'receita','Volume transaction '||n,10,'2027-10-17','pendente','Volume' from generate_series(1,50000) n;
   analyze clients; analyze transactions;`);
  const seedMs=Math.round(performance.now()-start);
  await asUser(ua,async () => {
   const begin=performance.now();
   const page=await db.query(`select id,organization_id,full_name from clients where organization_id='${a}' order by created_at desc,id limit 24 offset 24`);
   assert.equal(page.rows.length,24); assert.ok(page.rows.every(row=>row.organization_id===a));
   const search=await db.query(`select id from clients where organization_id='${a}' and full_name ilike '%client 1234%' limit 24`);
   assert.ok(search.rows.length>0 && search.rows.length<=24);
   const totals=(await db.query(`select decpro_financial_summary('${a}') as totals`)).rows[0].totals;
   assert.ok(Number(totals.pending)>=250000);
   const plan=(await db.query(`explain (analyze,buffers,format json) select id from clients where organization_id='${a}' order by created_at desc,id limit 24`)).rows[0]['QUERY PLAN'];
   assert.match(JSON.stringify(plan),/decpro_page_clients/);
   t.diagnostic(JSON.stringify({records:100000,seedMs,pageSearchAggregateMs:Math.round(performance.now()-begin),pageRows:24,postgresExecutionMs:plan[0]['Execution Time']}));
  });
});

test("distributed administrative limiter accepts five atomic attempts and denies ordinary users",async () => {
  await asUser(ua,async () => {
    for(let i=0;i<5;i++) assert.equal((await db.query('select decpro_take_admin_attempt() as allowed')).rows[0].allowed,true);
    assert.equal((await db.query('select decpro_take_admin_attempt() as allowed')).rows[0].allowed,false);
    await assert.rejects(db.query('select * from decpro_admin_challenge_attempts'),/permission denied/);

  });
  await db.query("update decpro_admin_challenge_attempts set window_started_at=now()-interval '16 minutes'");
  await asUser(ua,async () => assert.equal((await db.query('select decpro_take_admin_attempt() as allowed')).rows[0].allowed,true));
  await asUser(ub,async () => assert.equal((await db.query('select decpro_take_admin_attempt() as allowed')).rows[0].allowed,false));
});

test("admin wrapper pages 5000 organizations through the existing RPC and denies common users",async () => {
  await db.query("insert into organizations(id,name,status) select gen_random_uuid(),'Volume organization '||n,'pending' from generate_series(1,5000) n");
  await asUser(ua,async () => {const result=(await db.query('select decpro_admin_organizations_page(2) as page')).rows[0].page;assert.equal(result.rows.length,50);assert.ok(result.total>=5000);});
  await asUser(ub,async () => await assert.rejects(db.query('select decpro_admin_organizations_page(1)'),/Unauthorized|Administrative access denied/));
});

test("upload limiter is atomic, scoped to the caller and inaccessible as a table",async () => {
  await asUser(ua,async () => {
    assert.equal((await db.query("select decpro_take_operation_attempt('invalid') as allowed")).rows[0].allowed,false);
    for(let n=0;n<60;n++) assert.equal((await db.query("select decpro_take_operation_attempt('upload') as allowed")).rows[0].allowed,true);
    assert.equal((await db.query("select decpro_take_operation_attempt('upload') as allowed")).rows[0].allowed,false);
    assert.equal((await db.query("select decpro_take_operation_attempt('supplier_request') as allowed")).rows[0].allowed,true);
    await assert.rejects(db.query('select * from decpro_operation_attempts'),/permission denied/);
  });
  await asUser(ub,async () => assert.equal((await db.query("select decpro_take_operation_attempt('upload') as allowed")).rows[0].allowed,true));
});

test("admin console denies common users and anonymous access to all global resources",async () => {
 const queries=["select decpro_admin_companies()","select decpro_admin_people('users')","select decpro_admin_people('clients')","select decpro_admin_metrics()",`select decpro_admin_company_detail('${a}')`,"select decpro_admin_payment_history()","select decpro_admin_invite_available('new@example.test')"];
 await asUser(ub,async()=>{for(const q of queries)await assert.rejects(db.query(q),/Administrative access denied/);});
 await asUser(null,async()=>{for(const q of queries)await assert.rejects(db.query(q),/Administrative access denied/);});
 await db.exec("set role anon");try{for(const q of queries)await assert.rejects(db.query(q),/permission denied/);}finally{await db.exec("reset role");}
 await asUser(ua,async()=>{await assert.rejects(db.query("select * from decpro_admin_companies_source"),/permission denied/);await assert.rejects(db.query("select * from decpro_admin_activity"),/permission denied/);});
});

test("new companies RPC pages 5000 rows and filters search, access, plans, payment and dates",async()=>{
 await db.query(`insert into subscriptions(organization_id,plan,payment_status,approved_at) values('${a}','monthly','paid','2026-10-07'),('${b}','annual','awaiting_payment',null)`);
 await asUser(ua,async()=>{
  const rpc=async(args="")=>(await db.query(`select decpro_admin_companies(${args}) as result`)).rows[0].result;
  const first=await rpc("p_search=>'Volume organization'"),second=await rpc("p_page=>2,p_search=>'Volume organization'");
  assert.equal(first.total,5000);assert.equal(first.rows.length,25);assert.equal(second.rows.length,25);assert.equal(new Set([...first.rows,...second.rows].map(r=>r.organization_id)).size,50);
  const owner=await rpc("p_search=>'member@example.test',p_status=>'active',p_payment=>'awaiting_payment',p_plan=>'annual'");assert.equal(owner.total,1);assert.equal(owner.rows[0].organization_id,b);assert.equal(owner.rows[0].owner_email,"member@example.test");
  assert.equal((await rpc("p_plan=>'quarterly'")).total,0);
  assert.equal((await rpc("p_from=>'2099-01-01'")).total,0);
  const queue=await rpc("p_queue=>'awaiting_plan'");assert.ok(queue.rows.every(r=>r.organization_status==='pending'&&r.payment_status==='awaiting_plan'&&r.subscription_plan===null));
 });
});

test("admin users and clients are global, paginated, filtered and expose only safe columns",async()=>{
 await asUser(ua,async()=>{
  const users=(await db.query("select decpro_admin_people('users',1,'member@example.test','active') as result")).rows[0].result;assert.equal(users.total,1);assert.equal(users.rows[0].email,"member@example.test");assert.equal(users.rows[0].company,"Fixture B");assert.ok(!JSON.stringify(users).match(/password|token|secret|raw_user_meta_data/));
  const clients=(await db.query("select decpro_admin_people('clients',2,'Volume client') as result")).rows[0].result;assert.equal(clients.total,50000);assert.equal(clients.rows.length,25);assert.ok(clients.rows.some(r=>r.company==='Fixture B'));
  assert.equal((await db.query("select decpro_admin_invite_available('ADMIN@example.test') as available")).rows[0].available,false);
 });
});

test("admin aggregates use paid subscriptions only and return zero plans for empty periods",async()=>{
 await asUser(ua,async()=>{
  const metrics=(await db.query("select decpro_admin_metrics() as result")).rows[0].result;assert.equal(metrics.companies,5002);assert.equal(metrics.users,2);assert.equal(metrics.paid,1);assert.equal(metrics.revenue,49.90);assert.equal(metrics.clients,50002);assert.equal(metrics.plans.find(p=>p.plan==='annual').count,1);
  const empty=(await db.query("select decpro_admin_metrics('2099-01-01','2099-03-01') as result")).rows[0].result;assert.equal(empty.companies,0);assert.equal(empty.revenue,0);assert.equal(empty.plans.length,3);assert.ok(empty.plans.every(p=>p.count===0));
  const bounded=(await db.query("select decpro_admin_metrics('1900-01-01','2100-01-01') as result")).rows[0].result;assert.equal(bounded.growth.length,24);
 });
});

test("manual company creation is atomic, links independent identity and leaves payment unconfirmed",async()=>{
 const invited='20000000-0000-4000-8000-000000000003';await db.query(`insert into auth.users(id,email) values('${invited}','invited@example.test')`);
 await asUser(ub,async()=>await assert.rejects(db.query(`select decpro_admin_create_company('${invited}','New company','Invited owner','11999999999','12345678901','Address fixture','quarterly','pending')`),/Administrative access denied/));
 const id=await asUser(ua,async()=>(await db.query(`select decpro_admin_create_company('${invited}','New company','Invited owner','11999999999','12345678901','Address fixture','quarterly','pending') as id`)).rows[0].id);
 assert.equal((await db.query(`select user_id from organization_members where organization_id='${id}'`)).rows[0].user_id,invited);
 assert.equal((await db.query(`select status from organizations where id='${id}'`)).rows[0].status,'pending');assert.equal((await db.query(`select payment_status from subscriptions where organization_id='${id}'`)).rows[0].payment_status,'awaiting_payment');
 await asUser(ua,async()=>await assert.rejects(db.query(`select decpro_admin_create_company('${ua}','Bad company','Admin owner','11999999999','12345678901','Address fixture',null,'active')`),/Identity already linked/));
 await db.query(`update subscriptions set payment_status='paid',approved_at=now() where organization_id='${id}'`);
 assert.equal((await db.query(`select status from organizations where id='${id}'`)).rows[0].status,'pending');
 await db.query(`update organizations set status='active' where id='${id}'`);await db.query(`update organizations set status='blocked' where id='${id}'`);
 await asUser(ua,async()=>{const detail=(await db.query(`select decpro_admin_company_detail('${id}') as result`)).rows[0].result;assert.equal(detail.company.organization_status,'blocked');assert.equal(detail.company.owner_email,'invited@example.test');assert.ok(detail.history.some(h=>h.action==='payment_confirmed'));assert.ok(detail.history.some(h=>h.action==='access_active'));assert.ok(detail.history.some(h=>h.action==='access_blocked'));assert.equal(detail.counts.clients,0);assert.ok(!JSON.stringify(detail.history).includes('12345678901'));const history=(await db.query("select decpro_admin_payment_history() as result")).rows[0].result;assert.ok(history.rows.some(h=>h.organization_id===id));});
});

const consumer='30000000-0000-4000-8000-000000000010',otherConsumer='30000000-0000-4000-8000-000000000011',photographer='30000000-0000-4000-8000-000000000012',globalAdmin='30000000-0000-4000-8000-000000000013';
let providerA,providerB,providerPhoto,conversationA,conversationB,marketContract;
test('marketplace migrations normalize identities and protect every new table',async()=>{
 await db.exec(`insert into auth.users(id,email) values('${consumer}','consumer@example.test'),('${otherConsumer}','other-consumer@example.test'),('${photographer}','photographer@example.test'),('${globalAdmin}','global@example.test');insert into platform_admins(user_id) values('${globalAdmin}');insert into auth.sessions values('${globalAdmin}','${globalAdmin}');select decpro_issue_admin_challenge('${globalAdmin}','${globalAdmin}',600);`);
 await asUser(consumer,async()=>{await db.query("select decpro_register_client_account()");await db.query("select decpro_save_client('Consumer fixture','11999999999','Assis','SP',1000,'2027-10-17','Casamento',100)");});
 await asUser(otherConsumer,async()=>await db.query("select decpro_save_client('Other consumer fixture','11999999999','Assis','SP',4000,'2027-10-17','Casamento',100)"));
 const names=['decpro_accounts','client_profiles','provider_categories','provider_profiles','provider_service_areas','provider_portfolio','provider_partnerships','client_favorites','conversations','messages','client_contracts','contract_installments','contract_payments','contract_history'];
 const {rows}=await db.query(`select relname,relrowsecurity from pg_class where relnamespace='public'::regnamespace and relname=any($1)`,[names]);assert.equal(rows.length,names.length);assert.ok(rows.every(r=>r.relrowsecurity));
 await asUser(consumer,async()=>{assert.equal((await db.query("select * from clients")).rows.length,0);assert.equal((await db.query("select * from events")).rows.length,0);await assert.rejects(db.query("update client_profiles set budget=1"),/permission denied/);assert.equal((await db.query('select * from client_profiles')).rows.length,1);});
 await assert.rejects(db.query(`insert into organization_members values('${a}','${consumer}')`),/cannot join a SaaS organization/);
 await asUser(ub,async()=>await assert.rejects(db.query("select decpro_register_client_account()"),/Client identity required/));
});
test('professionals reuse one entity, cannot edit another provider, and respect account ownership',async()=>{
 const data={professional_name:'Professional fixture',company_name:'Studio fixture',category_id:'decorator',city:'Assis',state:'SP',description:'Fixture portfolio presentation',starting_price:'100',availability:'available',event_types:['Casamento'],active:true,areas:[{city:'Palmital',state:'SP'}]};
 providerA=await asUser(ua,async()=>(await db.query('select decpro_save_provider($1,$2) as id',[data,a])).rows[0].id);
 providerB=await asUser(ub,async()=>(await db.query('select decpro_save_provider($1,$2) as id',[{...data,professional_name:'Other professional fixture',company_name:'Other studio fixture',city:'Palmital',starting_price:'900',areas:[{city:'Assis',state:'SP'}]},b])).rows[0].id);
 providerPhoto=await asUser(globalAdmin,async()=>(await db.query('select decpro_save_provider($1) as id',[{...data,category_id:'photographer',professional_name:'Photographer fixture',company_name:'Photo studio fixture',owner_user_id:photographer,starting_price:'2000',areas:[]}])).rows[0].id);
 await asUser(ub,async()=>await assert.rejects(db.query('select decpro_save_provider($1,null,$2)',[data,providerA]),/Foreign provider/));
 await asUser(consumer,async()=>await assert.rejects(db.query('select decpro_save_provider($1,null,$2)',[data,providerA]),/Foreign provider/));
 await asUser(globalAdmin,async()=>await assert.rejects(db.query('select decpro_save_provider($1)',[{...data,category_id:'photographer',owner_user_id:globalAdmin}]),/Independent provider owner/));
 await asUser(photographer,async()=>{assert.equal((await db.query('select decpro_manage_provider($1) as allowed',[providerPhoto])).rows[0].allowed,true);assert.equal((await db.query('select * from decpro_accounts')).rows[0].account_type,'provider');});
});
test('regional discovery uses declared service areas, real availability and budget toggle',async()=>{
 await asUser(consumer,async()=>{
  const query=async(args='')=>(await db.query(`select decpro_discover_providers(${args}) as result`)).rows[0].result;
  const local=await query("p_city=>'Assis',p_state=>'SP'");assert.equal(local.total,2);assert.ok(local.rows.some(p=>p.id===providerB));
  assert.equal((await query("p_city=>'Assis',p_state=>'SP',p_budget=>false")).total,3);
  assert.equal((await query("p_city=>'Unknown city',p_state=>'SP'")).total,0);
  assert.equal((await query("p_state=>'PR'")).total,0);
  assert.equal((await query("p_category=>'photographer',p_budget=>false")).total,1);
  assert.equal((await query("p_available=>'unavailable'")).total,0);
  assert.equal((await query("p_event_type=>'Corporate'")).total,0);
  assert.equal((await query("p_search=>'Photo studio',p_budget=>false")).rows[0].id,providerPhoto);
  assert.equal((await query("p_page=>2,p_budget=>false")).rows.length,0);
 });
 await asUser(ub,async()=>await assert.rejects(db.query('select decpro_discover_providers()'),/Client identity required/));
});
test('favorites, partnerships and protected portfolio assets preserve participant ownership',async()=>{
 await asUser(consumer,async()=>{assert.equal((await db.query('select decpro_toggle_favorite($1) as added',[providerA])).rows[0].added,true);assert.equal((await db.query('select decpro_discover_providers(p_favorites=>true) as result')).rows[0].result.total,1);});
 await asUser(otherConsumer,async()=>assert.equal((await db.query('select * from client_favorites')).rows.length,0));
 await asUser(ua,async()=>{await db.query('select decpro_set_partner($1,$2)',[providerA,providerB]);await db.query('select decpro_set_partner($1,$2)',[providerA,providerB]);assert.equal((await db.query('select * from provider_partnerships where provider_id=$1',[providerA])).rows.length,1);await assert.rejects(db.query('select decpro_set_partner($1,$1)',[providerA]),/check constraint/);});
 await asUser(ub,async()=>await assert.rejects(db.query('select decpro_set_partner($1,$2)',[providerA,providerPhoto]),/Provider access denied/));
 const image=`${providerA}/40000000-0000-4000-8000-000000000001.optimized.webp`,thumb=image.replace('.optimized.webp','.thumb.webp');
 await asUser(ua,async()=>{await db.query('select decpro_save_provider_image($1,$2,$3,$4)',[providerA,image,'portfolio','Fixture image']);await db.query("insert into storage.objects(bucket_id,name) values('decpro-providers',$1),('decpro-providers',$2)",[image,thumb]);});
 await asUser(consumer,async()=>{assert.equal((await db.query("select * from storage.objects where bucket_id='decpro-providers'")).rows.length,2);await assert.rejects(db.query("insert into storage.objects(bucket_id,name) values('decpro-providers',$1)",[image]),/row-level security/);});
 await asUser(ub,async()=>await assert.rejects(db.query('select decpro_save_provider_image($1,$2,$3)',[providerA,image,'cover']),/Provider access denied/));
});
test('internal conversations and messages are private even from a global administrator',async()=>{
 conversationA=await asUser(consumer,async()=>(await db.query('select decpro_start_conversation($1) as id',[providerA])).rows[0].id);
 conversationB=await asUser(otherConsumer,async()=>(await db.query('select decpro_start_conversation($1) as id',[providerB])).rows[0].id);
 await asUser(consumer,async()=>{await db.query('select decpro_send_message($1,$2)',[conversationA,'Client fixture message']);assert.equal((await db.query('select decpro_start_conversation($1) as id',[providerA])).rows[0].id,conversationA);});
 await asUser(ua,async()=>await db.query('select decpro_send_message($1,$2)',[conversationA,'Provider fixture reply']));
 await asUser(otherConsumer,async()=>await db.query('select decpro_send_message($1,$2)',[conversationB,'Other private conversation']));
 for(const user of [otherConsumer,ub,photographer,globalAdmin])await asUser(user,async()=>{assert.equal((await db.query('select * from messages where conversation_id=$1',[conversationA])).rows.length,0);await assert.rejects(db.query('select decpro_send_message($1,$2)',[conversationA,'Intrusion']),/Conversation access denied/);await assert.rejects(db.query('select decpro_conversation_detail($1)',[conversationA]),/Conversation access denied/);});
 await asUser(consumer,async()=>{const before=(await db.query('select decpro_conversation_list() as result')).rows[0].result;assert.equal(before.rows[0].unread,1);await db.query('select decpro_read_messages($1)',[conversationA]);assert.equal((await db.query('select decpro_conversation_list() as result')).rows[0].result.rows[0].unread,0);await assert.rejects(db.query('insert into messages(conversation_id,sender_user_id,content) values($1,$2,$3)',[conversationA,ua,'Forged sender']),/permission denied/);});
});
test('contracts calculate deposits in PostgreSQL and subtract only confirmed commitments from budget',async()=>{
 marketContract=await asUser(ua,async()=>(await db.query("select decpro_create_contract($1,'Fixture contract',750,'percent',10,null,null,15) as id",[conversationA])).rows[0].id);
 assert.equal((await db.query('select deposit_amount,final_due_date from client_contracts where id=$1',[marketContract])).rows[0].deposit_amount,'75.00');
 await asUser(consumer,async()=>{assert.equal((await db.query('select decpro_client_summary() as result')).rows[0].result.remaining,1000);await db.query('select decpro_accept_contract($1)',[marketContract]);assert.equal((await db.query('select decpro_client_summary() as result')).rows[0].result.remaining,250);assert.equal((await db.query('select decpro_discover_providers() as result')).rows[0].result.total,1);await assert.rejects(db.query('select decpro_accept_contract($1)',[marketContract]),/Invalid proposal/);});
 await asUser(ub,async()=>await assert.rejects(db.query("select decpro_create_contract($1,'Foreign contract',750,'fixed',75,'2027-10-02')",[conversationA]),/Provider access denied/));
 await asUser(ua,async()=>{await assert.rejects(db.query("select decpro_create_contract($1,'Invalid deposit',750,'percent',101,'2027-10-02')",[conversationA]),/Invalid deposit/);await assert.rejects(db.query("select decpro_create_contract($1,'Foreign event',750,'fixed',75,'2027-10-02',$2)",[conversationA,eventB]),/Foreign event/);});
 for(const user of [otherConsumer,ub,globalAdmin])await asUser(user,async()=>await assert.rejects(db.query('select decpro_contract_info($1)',[marketContract]),/Contract access denied/));
});
test('variable payments require professional confirmation and balances cannot be forged or overpaid',async()=>{
 let first,second;
 await asUser(consumer,async()=>{first=(await db.query('select decpro_report_payment($1,100,current_date) as id',[marketContract])).rows[0].id;await assert.rejects(db.query('select decpro_confirm_contract_payment($1)',[first]),/Provider confirmation required/);assert.equal((await db.query('select decpro_client_summary() as result')).rows[0].result.paid,0);await assert.rejects(db.query("update contract_payments set status='confirmed'"),/permission denied/);});
 await asUser(ub,async()=>await assert.rejects(db.query('select decpro_confirm_contract_payment($1)',[first]),/Provider confirmation required/));
 await asUser(ua,async()=>await db.query('select decpro_confirm_contract_payment($1)',[first]));
 await asUser(consumer,async()=>{second=(await db.query('select decpro_report_payment($1,200,current_date) as id',[marketContract])).rows[0].id;const balance=(await db.query('select decpro_contract_balance($1) as result',[marketContract])).rows[0].result;assert.equal(balance.paid,100);assert.equal(balance.reported,200);await assert.rejects(db.query('select decpro_report_payment($1,500,current_date)',[marketContract]),/Invalid payment amount/);await assert.rejects(db.query("select decpro_report_payment($1,1,current_date+1)",[marketContract]),/Invalid payment amount/);});
 await asUser(ua,async()=>await db.query('select decpro_confirm_contract_payment($1,false)',[second]));
 const final=await asUser(consumer,async()=>(await db.query('select decpro_report_payment($1,650,current_date) as id',[marketContract])).rows[0].id);
 await asUser(ua,async()=>await db.query('select decpro_confirm_contract_payment($1)',[final]));
 await asUser(consumer,async()=>{const summary=(await db.query('select decpro_client_summary() as result')).rows[0].result;assert.equal(summary.paid,750);assert.equal(summary.due,0);assert.equal(summary.remaining,250);await assert.rejects(db.query('select decpro_report_payment($1,1,current_date)',[marketContract]),/Invalid payment amount/);});
});
test('installments, provider uploads and anonymous permissions remain constrained',async()=>{
 await asUser(ua,async()=>{await db.query("select decpro_add_installment($1,375,'2027-09-01')",[marketContract]);await db.query("select decpro_add_installment($1,375,'2027-10-02')",[marketContract]);await assert.rejects(db.query("select decpro_add_installment($1,1,'2027-10-02')",[marketContract]),/Invalid installment/);});
 await asUser(consumer,async()=>await assert.rejects(db.query("select decpro_add_installment($1,1,'2027-10-02')",[marketContract]),/Provider access denied/));
 await asUser(photographer,async()=>assert.equal((await db.query('select decpro_take_provider_upload($1) as allowed',[providerPhoto])).rows[0].allowed,true));
 await asUser(consumer,async()=>assert.equal((await db.query('select decpro_take_provider_upload($1) as allowed',[providerPhoto])).rows[0].allowed,false));
 await db.exec('set role anon');try{await assert.rejects(db.query('select * from provider_profiles'),/permission denied/);await assert.rejects(db.query('select decpro_client_summary()'),/permission denied/);}finally{await db.exec('reset role');}
});

test('upcoming payments amortize oldest installments and omit fully paid contracts',async()=>{
 await asUser(consumer,async()=>assert.equal((await db.query('select decpro_upcoming_client_payments() as result')).rows[0].result.length,0));
 const id=await asUser(ua,async()=>(await db.query("select decpro_create_contract($1,'Installment fixture',500,'fixed',50,'2027-10-02') as id",[conversationA])).rows[0].id);
 await asUser(consumer,async()=>await db.query('select decpro_accept_contract($1)',[id]));
 await asUser(ua,async()=>{await db.query("select decpro_add_installment($1,200,'2027-08-01')",[id]);await db.query("select decpro_add_installment($1,300,'2027-09-01')",[id]);});
 await asUser(consumer,async()=>assert.equal((await db.query('select decpro_upcoming_client_payments() as result')).rows[0].result[0].next_due,'2027-08-01'));
 let payment=await asUser(consumer,async()=>(await db.query('select decpro_report_payment($1,200,current_date) as id',[id])).rows[0].id);
 await asUser(ua,async()=>await db.query('select decpro_confirm_contract_payment($1)',[payment]));
 await asUser(consumer,async()=>assert.equal((await db.query('select decpro_contract_balance($1) as result',[id])).rows[0].result.next_due,'2027-09-01'));
 payment=await asUser(consumer,async()=>(await db.query('select decpro_report_payment($1,300,current_date) as id',[id])).rows[0].id);
 await asUser(ua,async()=>await db.query('select decpro_confirm_contract_payment($1)',[payment]));
 await asUser(consumer,async()=>{assert.equal((await db.query('select decpro_contract_balance($1) as result',[id])).rows[0].result.next_due,null);assert.equal((await db.query('select decpro_upcoming_client_payments() as result')).rows[0].result.length,0);});
 await asUser(globalAdmin,async()=>await assert.rejects(db.query('select decpro_upcoming_client_payments()'),/Client required/));
});

test('marketplace pagination stays bounded and tenant-linked profiles cannot change unrelated account ownership',async()=>{
 await asUser(globalAdmin,async()=>{
  for(let i=0;i<15;i++)await db.query('select decpro_save_provider($1)',[{professional_name:`Paging fixture ${i}`,company_name:`Paging company ${i}`,category_id:'photographer',city:'Assis',state:'SP',owner_user_id:photographer,starting_price:10,active:true,areas:[]}]);
  await db.query('select decpro_save_provider($1,null,$2)',[{professional_name:'Professional fixture',company_name:'Studio fixture',category_id:'decorator',city:'Assis',state:'SP',owner_user_id:photographer,starting_price:100,active:true,areas:[]} ,providerA]);
 });
 assert.equal((await db.query('select owner_user_id from provider_profiles where id=$1',[providerA])).rows[0].owner_user_id,null);
 await asUser(consumer,async()=>{
  const first=(await db.query("select decpro_discover_providers(p_category=>'photographer',p_city=>'Assis',p_state=>'SP',p_budget=>false) as result")).rows[0].result;
  const second=(await db.query("select decpro_discover_providers(p_category=>'photographer',p_city=>'Assis',p_state=>'SP',p_budget=>false,p_page=>2) as result")).rows[0].result;
  assert.equal(first.total,16);assert.equal(first.rows.length,12);assert.equal(second.rows.length,4);assert.equal(new Set([...first.rows,...second.rows].map(p=>p.id)).size,16);
 });
});

test('admin marketplace exposes category names and aggregate metrics without private chat content',async()=>{
 await asUser(globalAdmin,async()=>{
  const result=(await db.query('select decpro_admin_marketplace() as result')).rows[0].result;
  assert.equal(result.total,18);assert.equal(result.metrics.clients,2);assert.equal(result.metrics.conversations,2);
  assert.ok(result.rows.every(p=>typeof p.category_name==='string'));
  assert.ok(!JSON.stringify(result).includes('Client fixture message'));
  const clients=(await db.query("select decpro_admin_marketplace(p_kind=>'clients') as result")).rows[0].result;assert.equal(clients.total,2);
  const options=(await db.query('select decpro_provider_owner_options() as result')).rows[0].result;
  assert.ok(!options.some(o=>[globalAdmin,consumer,otherConsumer].includes(o.id)));
 });
 await asUser(consumer,async()=>await assert.rejects(db.query('select decpro_admin_marketplace()'),/Administrative access denied/));
 await asUser(ub,async()=>await assert.rejects(db.query('select decpro_provider_owner_options()'),/Administrative access denied/));
});

test('security: every admin RPC rejects an unverified session, including the legacy contract',async()=>{
 const otherSession='90000000-0000-4000-8000-000000000001';
 await db.query(`insert into auth.sessions values('${otherSession}','${ua}')`);
 await asUser(ua,async()=>{
  for(const sql of ['select admin_list_organizations()','select decpro_admin_organizations_page()','select decpro_admin_metrics()','select decpro_admin_marketplace()','select decpro_admin_category(\'fixture\',\'Fixture\')','select decpro_provider_owner_options()']) await assert.rejects(db.query(sql),/Administrative access denied/);
  await assert.rejects(db.query(`select decpro_issue_admin_challenge('${ua}','${otherSession}',600)`),/permission denied/);
  await assert.rejects(db.query('select decpro_private.decpro_admin_metrics()'),/permission denied/);
  assert.equal((await db.query('select decpro_marketplace_admin() as allowed')).rows[0].allowed,false);
 },otherSession);
 await db.query(`delete from auth.sessions where id='${otherSession}'`);
});

test('security: admin grants expire, bind to credentials/session, and fail after admin removal or logout',async()=>{
 const allowed=()=>asUser(ua,async()=>(await db.query('select decpro_has_admin_challenge() as allowed')).rows[0].allowed);
 assert.equal(await allowed(),true);
 await db.query(`update platform_admins set is_admin=false where user_id='${ua}'`);assert.equal(await allowed(),false);
 await asUser(ua,async()=>assert.equal((await db.query('select decpro_take_admin_attempt() as accepted')).rows[0].accepted,false));
 await db.query(`update platform_admins set is_admin=true where user_id='${ua}'`);
 await db.query(`update auth.users set encrypted_password='changed-fixture' where id='${ua}'`);assert.equal(await allowed(),false);
 await db.query(`select decpro_issue_admin_challenge('${ua}','${ua}',600)`);assert.equal(await allowed(),true);
 await db.query(`update decpro_private.admin_challenges set expires_at=now()-interval '1 second' where user_id='${ua}'`);assert.equal(await allowed(),false);
 await db.query(`select decpro_issue_admin_challenge('${ua}','${ua}',600)`);
 await asUser(ua,async()=>await db.query('select decpro_revoke_admin_challenge()'));assert.equal(await allowed(),false);
 await db.query(`select decpro_issue_admin_challenge('${ua}','${ua}',600)`);
 await db.query(`delete from platform_admins where user_id='${ua}'`);assert.equal(await allowed(),false);
 await db.query(`insert into platform_admins(user_id) values('${ua}')`);
});

test('security: foundation tables deny role, membership, access and subscription mass assignment',async()=>{
 await asUser(ub,async()=>{
  for(const sql of [`update organizations set status='active' where id='${b}'`,`update subscriptions set payment_status='paid',approved_by='${ub}' where organization_id='${b}'`,`update subscriptions set plan='forged' where organization_id='${b}'`,`insert into platform_admins(user_id) values('${ub}')`,`update organization_members set user_id='${ua}' where user_id='${ub}'`,`delete from organizations where id='${b}'`]) await assert.rejects(db.query(sql),/permission denied/);
  assert.equal((await db.query(`select id from organizations where id='${a}'`)).rows.length,0);
  assert.equal((await db.query(`select * from subscriptions where organization_id='${a}'`)).rows.length,0);
 });
});

test('security: pending signup/plan RPC contracts survive hardening and payment never grants access automatically',async()=>{
 const decorator='70000000-0000-4000-8000-000000000001';await db.query(`insert into auth.users(id,email) values('${decorator}','signup-security@example.test')`);
 const id=await asUser(decorator,async()=>(await db.query("select create_organization('Signup fixture','12345678901','11999999999','Office fixture') as id")).rows[0].id);
 await asUser(decorator,async()=>{
  for(const plan of ['monthly','quarterly','annual'])await db.query('select select_subscription_plan($1)',[plan]);
  await assert.rejects(db.query("select select_subscription_plan('forged-plan')"),/Invalid subscription plan/);
  await assert.rejects(db.query(`select admin_confirm_payment('${id}')`),/Administrative access denied/);
  await assert.rejects(db.query(`select admin_set_organization_status('${id}','active')`),/Administrative access denied/);
  assert.equal((await db.query(`select status from organizations where id='${id}'`)).rows[0].status,'pending');
 });
 await asUser(ua,async()=>await db.query(`select admin_confirm_payment('${id}')`));
 assert.equal((await db.query(`select status from organizations where id='${id}'`)).rows[0].status,'pending');
 assert.equal((await db.query(`select payment_status from subscriptions where organization_id='${id}'`)).rows[0].payment_status,'paid');
 await asUser(decorator,async()=>await assert.rejects(db.query("select select_subscription_plan('monthly')"),/approved payment cannot change|Payment approval denied/));
 await asUser(ua,async()=>await db.query(`select admin_set_organization_status('${id}','active')`));
 await db.exec(`delete from decpro_admin_activity where organization_id='${id}';delete from subscriptions where organization_id='${id}';delete from organization_members where organization_id='${id}';delete from organizations where id='${id}';delete from auth.users where id='${decorator}'`);
});

test('security: direct REST-like financial writes reject NaN, negatives and generated-total forgery',async()=>{
 await asUser(ub,async()=>{
  for(const value of ["'NaN'","-1"]) await assert.rejects(db.query(`insert into transactions(organization_id,description,amount,due_date,status,kind,category) values('${b}','Finite fixture',${value},'2027-01-01','pendente','receita','Test')`),/check constraint/);
  await assert.rejects(db.query(`insert into inventory_items(organization_id,name,category,total_quantity,rental_price) values('${b}','Finite fixture','Test',1,'NaN')`),/check constraint/);
 });
});

test('security: forged tenant reservations are denied before capacity queries or advisory locks',async()=>{
 const foreignItem=(await db.query(`insert into inventory_items(organization_id,name,category,total_quantity,rental_price) values('${b}','Trigger fixture','Test',1,1) returning id`)).rows[0].id;
 try{await asUser(ua,async()=>{
  for(const quantity of [1,2,100])await assert.rejects(db.query(`insert into inventory_reservations(organization_id,event_id,inventory_item_id,quantity,start_date,end_date) values('${b}','${eventB}','${foreignItem}',${quantity},'2029-01-01','2029-01-01')`),/Tenant access denied/);
 });}finally{await db.query(`delete from inventory_items where id='${foreignItem}'`);}
});

test('security: broad existing Storage policies cannot bypass provider boundaries or overwrite assets',async()=>{
 await db.exec('create policy security_broad_fixture on storage.objects for all to authenticated using(true) with check(true)');
 try{
  const path=`${providerPhoto}/90000000-0000-4000-8000-000000000005.optimized.webp`;
  await db.query(`insert into storage.objects(bucket_id,name) values('decpro-providers','${path}')`);
  await asUser(ub,async()=>{
   assert.equal((await db.query(`select * from storage.objects where name='${path}'`)).rows.length,0);
   await assert.rejects(db.query(`insert into storage.objects(bucket_id,name) values('decpro-providers','${path}')`),/row-level security/);
   assert.equal((await db.query(`delete from storage.objects where name='${path}' returning id`)).rows.length,0);
  });
  await asUser(photographer,async()=>assert.equal((await db.query(`update storage.objects set name=name where name='${path}' returning id`)).rows.length,0));
  for(const suffix of ['../foreign.webp','%2e%2e/foreign.webp','..\\foreign.webp']) await asUser(ua,async()=>assert.equal((await db.query('select decpro_asset_access($1) as allowed',[`${a}/${suffix}`])).rows[0].allowed,false));
 }finally{await db.exec('drop policy security_broad_fixture on storage.objects');}
});

test('security: simultaneous reservation requests cannot overbook the serialized local PostgreSQL fixture',async t=>{
 // PGlite is a single backend. This tests simultaneous callers but does NOT
 // replace a multi-connection READ COMMITTED test on PostgreSQL staging.
 await db.query(`delete from inventory_reservations where inventory_item_id='${item}'`);
 await db.query(`update inventory_items set total_quantity=20 where id='${item}'`);
 await asUser(ua,async()=>{
  const results=await Promise.allSettled(Array.from({length:2},()=>db.query(`insert into inventory_reservations(organization_id,event_id,inventory_item_id,quantity,start_date,end_date) values('${a}','${eventA}','${item}',15,'2029-10-17','2029-10-17')`)));
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.match(results.find(r=>r.status==='rejected').reason.message,/Insufficient inventory/);
  assert.equal(Number((await db.query(`select sum(quantity) as used from inventory_reservations where inventory_item_id='${item}'`)).rows[0].used),15);
 });
 t.diagnostic('Two simultaneous promises; PGlite serializes statements. Multi-backend contention remains a staging requirement.');
 await db.query(`delete from inventory_reservations where inventory_item_id='${item}'`);
});

test('security: shared database quota limits writes without a per-instance in-memory fallback',async()=>{
 await db.query(`insert into decpro_private.write_attempts values('${ub}',300,now()) on conflict(user_id) do update set attempts=300,window_started_at=now()`);
 await asUser(ub,async()=>await assert.rejects(db.query(`update clients set full_name=full_name where id='${clientB}'`),/Write limit reached/));
 await db.query(`update decpro_private.write_attempts set window_started_at=now()-interval '11 minutes' where user_id='${ub}'`);
 await asUser(ub,async()=>await db.query(`update clients set full_name=full_name where id='${clientB}'`));
 assert.equal((await db.query(`select attempts from decpro_private.write_attempts where user_id='${ub}'`)).rows[0].attempts,1);
});

test('security: populated foreign resources reject every CRUD operation across all fifteen modules',async()=>{
 const fixtures=[];
 async function seed(table,values){
  const columns=Object.keys(values),params=[b,...Object.values(values)];
  const row=(await db.query(`insert into public.${table}(organization_id,${columns.join(',')}) values(${params.map((_,i)=>`$${i+1}`).join(',')}) returning id`,params)).rows[0];
  fixtures.push({table,values,id:row.id});return row.id;
 }
 try{
  await asUser(ub,async()=>{
   const client=await seed('clients',{full_name:'Isolated fixture',phone:'000'});
   const event=await seed('events',{client_id:client,name:'Fixture',principal_name:'Fixture',event_type:'casamento',event_date:'2031-10-17',venue:'Fixture'});
   const item=await seed('inventory_items',{name:'Fixture',category:'Fixture',total_quantity:5,rental_price:1});
   const supplier=await seed('suppliers',{name:'Fixture',category:'Fixture',city:'Fixture',state:'SP'});
   await seed('supplier_catalog_items',{supplier_id:supplier,name:'Fixture'});
   await seed('event_suppliers',{event_id:event,supplier_id:supplier,category:'Fixture'});
   await seed('supplier_requests',{event_id:event,supplier_id:supplier,message:'Fixture'});
   await seed('event_tasks',{event_id:event,description:'Fixture'});
   await seed('event_colors',{event_id:event,name:'Fixture',hex:'#FFFFFF'});
   await seed('event_references',{event_id:event,name:'Fixture',image_path:`${b}/fixture.jpg`});
   await seed('inventory_reservations',{event_id:event,inventory_item_id:item,quantity:1,start_date:'2031-10-17',end_date:'2031-10-17'});
   const quote=await seed('quotes',{event_id:event,title:'Fixture'});
   await seed('quote_items',{quote_id:quote,description:'Fixture',item_type:'servico',quantity:1,unit_price:1});
   await seed('transactions',{kind:'receita',description:'Fixture',amount:1,due_date:'2031-10-17',status:'pendente',category:'Fixture'});
   await seed('appointments',{event_id:event,title:'Fixture',appointment_date:'2031-10-17'});
  });
  assert.equal(fixtures.length,15);
  await asUser(ua,async()=>{
   for(const {table,values,id} of fixtures){
    assert.equal((await db.query(`select id from public.${table} where id=$1`,[id])).rows.length,0,table);
    assert.equal((await db.query(`update public.${table} set updated_at=now() where id=$1 returning id`,[id])).rows.length,0,table);
    assert.equal((await db.query(`delete from public.${table} where id=$1 returning id`,[id])).rows.length,0,table);
    const columns=Object.keys(values),params=[b,...Object.values(values)];
    await assert.rejects(db.query(`insert into public.${table}(organization_id,${columns.join(',')}) values(${params.map((_,i)=>`$${i+1}`).join(',')})`,params),/row-level security|Tenant access denied/,table);
   }
  });
  await asUser(ub,async()=>{for(const {table,id} of fixtures)assert.equal((await db.query(`select id from public.${table} where id=$1`,[id])).rows.length,1,table);});
 }finally{for(const {table,id} of fixtures.toReversed())await db.query(`delete from public.${table} where id=$1`,[id]);}
});

test('security: RLS/grants/search_path inventory is generated from the actual local PostgreSQL catalog',async()=>{
 const tables=(await db.query(`select n.nspname as schema,c.relname as table,c.relrowsecurity as rls,
 has_table_privilege('authenticated',c.oid,'SELECT') as select_grant,has_table_privilege('authenticated',c.oid,'INSERT') as insert_grant,
 has_table_privilege('authenticated',c.oid,'UPDATE') as update_grant,has_table_privilege('authenticated',c.oid,'DELETE') as delete_grant,
 (select coalesce(jsonb_agg(jsonb_build_object('name',pol.polname,'command',pol.polcmd,'permissive',pol.polpermissive,'using',pg_get_expr(pol.polqual,pol.polrelid),'check',pg_get_expr(pol.polwithcheck,pol.polrelid))),'[]') from pg_policy pol where pol.polrelid=c.oid) as policies
 from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind='r' and (n.nspname in ('public','decpro_private') or (n.nspname='storage' and c.relname='objects')) order by n.nspname,c.relname`)).rows;
 assert.ok(tables.every(t=>t.rls));
 const functions=(await db.query(`select n.nspname as schema,p.proname as name,pg_get_function_identity_arguments(p.oid) as arguments,p.proconfig as config,
 has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','decpro_private') and p.prosecdef order by n.nspname,p.proname`)).rows;
 assert.ok(functions.every(f=>f.config?.includes('search_path=""')));
 assert.ok(functions.every(f=>!f.anon_execute));
 writeFileSync(new URL('../docs/SECURITY-RLS.json',import.meta.url),JSON.stringify({source:'Isolated PostgreSQL fixture, migrations 001–009; NOT production catalog',tables,functions},null,2)+'\n');
});
